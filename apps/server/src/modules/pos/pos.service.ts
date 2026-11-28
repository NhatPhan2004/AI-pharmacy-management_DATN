import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { PosOrder } from './entities/pos-order.entity';
import { PosOrderItem } from './entities/pos-order-item.entity';
import { CreatePosOrderDto } from './dto/create-pos-order.dto';
import { Product } from '../products/entities/product.entity';
import { ProductUnit } from '../products/entities/product-unit.entity';
import { Batch } from '../inventory/entities/batch.entity';

@Injectable()
export class PosService {
  constructor(private readonly dataSource: DataSource) {}

  private buildOrderCode(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const yymmdd = `${String(now.getFullYear()).slice(-2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
    const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `HD-${yymmdd}-${suffix}`;
  }

  private mapOrderToRecord(order: PosOrder) {
    const cashierObj = order.cashier as
      | { fullName?: string; name?: string; username?: string; email?: string }
      | undefined;
    const staffName =
      cashierObj?.fullName ||
      cashierObj?.name ||
      cashierObj?.username ||
      cashierObj?.email ||
      'Nhân viên quầy';

    const groupedMap = new Map<
      string,
      {
        id: string;
        productId: string;
        productName: string;
        sku: string;
        unitName: string;
        quantity: number;
        baseUnitName: string;
        baseQuantity: number;
        unitPrice: number;
        subtotal: number;
        batchAllocations: {
          batchId: string;
          batchNumber: string;
          expiryDate: string;
          deductedBaseQty: number;
        }[];
      }
    >();

    for (const item of order.items || []) {
      const key = `${item.productId}_${item.unitId}`;
      const baseQty = Number(item.baseQuantityDeducted ?? item.quantity ?? 0);
      const qtyInUnit = Number(item.quantity ?? 0);
      const subtotal = Number(item.subtotal ?? 0);

      const existing = groupedMap.get(key);
      const allocation = item.batch
        ? {
            batchId: item.batch.id,
            batchNumber: item.batch.batchNumber,
            expiryDate: item.batch.expiryDate
              ? new Date(item.batch.expiryDate).toISOString()
              : '',
            deductedBaseQty: baseQty,
          }
        : undefined;

      if (!existing) {
        groupedMap.set(key, {
          id: item.id,
          productId: item.productId,
          productName: item.product?.name || 'Sản phẩm',
          sku: item.product?.sku || '',
          unitName: item.unit?.unitName || 'Đơn vị',
          quantity: Number(qtyInUnit.toFixed(2)),
          baseUnitName: item.unit?.unitName || 'ĐV gốc',
          baseQuantity: baseQty,
          unitPrice: Number(item.unitPrice ?? 0),
          subtotal,
          batchAllocations: allocation ? [allocation] : [],
        });
      } else {
        existing.quantity = Number((existing.quantity + qtyInUnit).toFixed(2));
        existing.baseQuantity += baseQty;
        existing.subtotal += subtotal;
        if (allocation) {
          existing.batchAllocations.push(allocation);
        }
      }
    }

    const items = Array.from(groupedMap.values());

    return {
      id: order.id,
      orderCode: order.orderCode,
      createdAt: order.createdAt
        ? new Date(order.createdAt).toISOString()
        : new Date().toISOString(),
      customerName: order.customerName || 'Khách lẻ',
      customerPhone: order.customerPhone,
      staffName,
      paymentMethod: order.paymentMethod,
      totalAmount: Number(order.totalAmount ?? 0),
      itemsCount: items.length,
      items,
    };
  }

  async checkout(dto: CreatePosOrderDto, cashierId: string) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Giỏ hàng trống, không thể tạo hóa đơn.');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      let totalAmount = 0;
      const itemsDraft: Partial<PosOrderItem>[] = [];
      const todayIso = new Date().toISOString().split('T')[0];

      for (const line of dto.items) {
        const product = await queryRunner.manager.findOne(Product, {
          where: { id: line.productId, isActive: true },
        });
        if (!product) {
          throw new NotFoundException(
            `Không tìm thấy sản phẩm (${line.productId}).`,
          );
        }

        const unit = await queryRunner.manager.findOne(ProductUnit, {
          where: { id: line.unitId, productId: product.id },
        });
        if (!unit) {
          throw new BadRequestException(
            `Đơn vị tính không thuộc sản phẩm "${product.name}".`,
          );
        }

        const conversionFactor = Math.max(1, Number(unit.conversionToBase));
        const unitPrice = Number(unit.sellingPrice);
        const requiredBaseQty = line.quantity * conversionFactor;
        const lineTotal = unitPrice * line.quantity;
        totalAmount += lineTotal;

        const batches = await queryRunner.manager
          .createQueryBuilder(Batch, 'batch')
          .setLock('pessimistic_write')
          .where('batch.productId = :productId', { productId: product.id })
          .andWhere('batch.quantityRemaining > 0')
          .andWhere('batch.expiryDate > :today', { today: todayIso })
          .orderBy('batch.expiryDate', 'ASC')
          .addOrderBy('batch.id', 'ASC')
          .getMany();

        const availableBaseQty = batches.reduce(
          (acc, b) => acc + Number(b.quantityRemaining),
          0,
        );

        if (availableBaseQty < requiredBaseQty) {
          throw new BadRequestException(
            `Không đủ tồn kho khả dụng cho "${product.name}" (cần ${requiredBaseQty}, còn ${availableBaseQty} đơn vị gốc).`,
          );
        }

        let leftToDeduct = requiredBaseQty;
        for (const batch of batches) {
          if (leftToDeduct <= 0) break;

          const deductQty = Math.min(
            Number(batch.quantityRemaining),
            leftToDeduct,
          );
          batch.quantityRemaining = Number(batch.quantityRemaining) - deductQty;
          leftToDeduct -= deductQty;
          await queryRunner.manager.save(Batch, batch);

          const allocatedQuantityInUnit = Math.max(
            1,
            Math.round(deductQty / conversionFactor),
          );
          const allocatedSubtotal = Math.round(
            (deductQty / requiredBaseQty) * lineTotal,
          );

          itemsDraft.push({
            productId: product.id,
            unitId: unit.id,
            batchId: batch.id,
            quantity: allocatedQuantityInUnit,
            baseQuantityDeducted: deductQty,
            unitPrice,
            subtotal: allocatedSubtotal,
          });
        }
      }

      const amountPaid = Number(dto.amountPaid);
      if (amountPaid < totalAmount) {
        throw new BadRequestException(
          `Tiền khách thanh toán (${amountPaid.toLocaleString('vi-VN')}đ) thấp hơn tổng hóa đơn (${totalAmount.toLocaleString('vi-VN')}đ).`,
        );
      }

      const order = queryRunner.manager.create(PosOrder, {
        orderCode: this.buildOrderCode(),
        cashierId,
        customerName: dto.customerName?.trim() || 'Khách lẻ',
        customerPhone: dto.customerPhone?.trim() || undefined,
        paymentMethod: dto.paymentMethod,
        totalAmount,
        amountPaid,
        changeAmount: amountPaid - totalAmount,
        note: dto.note?.trim() || undefined,
      });

      const savedOrder = await queryRunner.manager.save(PosOrder, order);

      const orderItems = itemsDraft.map((d) =>
        queryRunner.manager.create(PosOrderItem, {
          ...d,
          posOrderId: savedOrder.id,
        }),
      );
      await queryRunner.manager.save(PosOrderItem, orderItems);

      await queryRunner.commitTransaction();
      return this.findOrderById(savedOrder.id);
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async findOrderById(id: string) {
    const order = await this.dataSource.getRepository(PosOrder).findOne({
      where: { id },
      relations: [
        'cashier',
        'items',
        'items.product',
        'items.unit',
        'items.batch',
      ],
    });
    if (!order) return null;
    return this.mapOrderToRecord(order);
  }

  async findRecentOrders(limit = 50) {
    const orders = await this.dataSource.getRepository(PosOrder).find({
      relations: [
        'cashier',
        'items',
        'items.product',
        'items.unit',
        'items.batch',
      ],
      order: { createdAt: 'DESC' },
      take: limit,
    });
    return orders.map((o) => this.mapOrderToRecord(o));
  }
}
