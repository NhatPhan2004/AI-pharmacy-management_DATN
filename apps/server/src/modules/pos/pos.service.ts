import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { PosOrderStatus } from '@pharmacy/shared';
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
      const productIds = [...new Set(dto.items.map((i) => i.productId))];
      const products = await queryRunner.manager.find(Product, {
        where: { id: In(productIds) },
        relations: ['units'],
      });
      const productMap = new Map(products.map((p) => [p.id, p]));

      const hasRxItem = dto.items.some((item) => {
        const prod = productMap.get(item.productId);
        return Boolean(prod?.isPrescription);
      });

      if (hasRxItem && !dto.prescriptionInfo?.verifiedByPharmacist) {
        throw new BadRequestException(
          'Đơn hàng có thuốc kê đơn (Rx), vui lòng nhập/xác nhận thông tin toa thuốc trước khi xuất hóa đơn.',
        );
      }

      let totalAmount = 0;
      const itemsDraft: Partial<PosOrderItem>[] = [];
      const batchesToSave: Batch[] = [];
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
        let remainingLineSubtotal = lineTotal;

        for (let i = 0; i < batches.length; i++) {
          if (leftToDeduct <= 0) break;

          const batch = batches[i];
          const deductQty = Math.min(
            Number(batch.quantityRemaining),
            leftToDeduct,
          );
          batch.quantityRemaining = Number(batch.quantityRemaining) - deductQty;
          leftToDeduct -= deductQty;
          batchesToSave.push(batch);

          const isLastAllocation = leftToDeduct === 0;
          const allocatedQuantityInUnit = Number(
            (deductQty / conversionFactor).toFixed(4),
          );
          const allocatedSubtotal = isLastAllocation
            ? remainingLineSubtotal
            : Math.round((deductQty / requiredBaseQty) * lineTotal);
          remainingLineSubtotal -= allocatedSubtotal;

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

      if (batchesToSave.length > 0) {
        await queryRunner.manager.save(Batch, batchesToSave);
      }

      const orderCode = this.buildOrderCode();
      const orderEntity = queryRunner.manager.create(PosOrder, {
        orderCode,
        cashierId,
        customerName: dto.customerName?.trim() || 'Khách lẻ',
        customerPhone: dto.customerPhone?.trim() || undefined,
        paymentMethod: dto.paymentMethod,
        status: PosOrderStatus.COMPLETED,
        totalAmount,
        amountPaid: totalAmount,
        changeAmount: 0,
        note: dto.note?.trim() || undefined,
        prescriptionInfo: hasRxItem
          ? {
              prescriptionCode:
                dto.prescriptionInfo?.prescriptionCode?.trim() || undefined,
              clinicOrDoctor:
                dto.prescriptionInfo?.clinicOrDoctor?.trim() || undefined,
              verifiedByPharmacist: true,
              verifiedNote:
                dto.prescriptionInfo?.verifiedNote?.trim() || undefined,
            }
          : null,
      });

      const savedOrder = await queryRunner.manager.save(PosOrder, orderEntity);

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
