import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Customer } from './entities/customer.entity';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

interface OrderSummaryRow {
  id: string;
  orderCode?: string;
  order_code?: string;
  customerName?: string | null;
  customer_name?: string | null;
  customerPhone?: string | null;
  customer_phone?: string | null;
  totalAmount?: number | string;
  total_amount?: number | string;
  paymentMethod?: string;
  payment_method?: string;
  createdAt?: Date | string;
  created_at?: Date | string;
}

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private readonly customerRepo: Repository<Customer>,
    private readonly dataSource: DataSource,
  ) {}

  private normalizePhone(phone?: string | null): string | null {
    if (!phone) return null;
    const cleaned = phone.replace(/[^\d+]/g, '').trim();
    return cleaned || null;
  }

  private async loadOrdersForMatching(): Promise<OrderSummaryRow[]> {
    try {
      const rows = await this.dataSource.query<OrderSummaryRow[]>(
        `SELECT * FROM pos_orders ORDER BY created_at DESC LIMIT 500`,
      );
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  }

  private matchCustomerOrders(
    customer: Customer,
    allOrders: OrderSummaryRow[],
  ) {
    const custPhone = this.normalizePhone(customer.phone);
    const custName = customer.full_name.trim().toLowerCase();

    return allOrders.filter((ord) => {
      const ordPhone = this.normalizePhone(
        ord.customerPhone ?? ord.customer_phone ?? null,
      );
      const ordName = String(ord.customerName ?? ord.customer_name ?? '')
        .trim()
        .toLowerCase();

      if (custPhone && ordPhone && custPhone === ordPhone) return true;
      if (!custPhone && custName && ordName && custName === ordName)
        return true;
      return false;
    });
  }

  async findAll(params?: {
    search?: string;
    status?: string;
    includeInactive?: boolean;
  }) {
    const qb = this.customerRepo
      .createQueryBuilder('c')
      .orderBy('c.updated_at', 'DESC')
      .addOrderBy('c.id', 'DESC');

    if (params?.search?.trim()) {
      const kw = `%${params.search.trim()}%`;
      qb.andWhere(
        '(c.full_name ILIKE :kw OR c.phone ILIKE :kw OR c.address ILIKE :kw OR c.note ILIKE :kw)',
        { kw },
      );
    }

    if (params?.status === 'ACTIVE') {
      qb.andWhere('c.is_active = :active', { active: true });
    } else if (params?.status === 'INACTIVE') {
      qb.andWhere('c.is_active = :active', { active: false });
    } else if (!params?.includeInactive) {
      qb.andWhere('c.is_active = :active', { active: true });
    }

    const [customers, allOrders] = await Promise.all([
      qb.getMany(),
      this.loadOrdersForMatching(),
    ]);

    return customers.map((c) => {
      const matched = this.matchCustomerOrders(c, allOrders);
      const totalSpent = matched.reduce((sum, o) => {
        const amt = Number(o.totalAmount ?? o.total_amount ?? 0);
        return sum + (Number.isFinite(amt) ? amt : 0);
      }, 0);

      const firstOrder = matched[0];
      const lastOrderAt = firstOrder
        ? new Date(
            firstOrder.createdAt ?? firstOrder.created_at ?? '',
          ).toISOString()
        : null;

      return {
        ...c,
        id: String(c.id),
        orderCount: matched.length,
        totalSpent,
        lastOrderAt,
      };
    });
  }

  async findOneWithHistory(id: string) {
    const customer = await this.customerRepo.findOne({ where: { id } });
    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin khách hàng.');
    }

    const allOrders = await this.loadOrdersForMatching();
    const matched = this.matchCustomerOrders(customer, allOrders).map((o) => ({
      id: String(o.id),
      orderCode: o.orderCode ?? o.order_code ?? `ORD-${o.id}`,
      totalAmount: Number(o.totalAmount ?? o.total_amount ?? 0),
      paymentMethod: o.paymentMethod ?? o.payment_method ?? 'CASH',
      createdAt: new Date(
        o.createdAt ?? o.created_at ?? new Date(),
      ).toISOString(),
    }));

    const totalSpent = matched.reduce((s, item) => s + item.totalAmount, 0);

    return {
      ...customer,
      id: String(customer.id),
      orderCount: matched.length,
      totalSpent,
      lastOrderAt: matched[0]?.createdAt ?? null,
      orders: matched,
    };
  }

  async create(dto: CreateCustomerDto) {
    const fullName = dto.full_name.trim();
    if (!fullName) {
      throw new BadRequestException('Họ tên khách hàng không được để trống.');
    }

    const phone = this.normalizePhone(dto.phone);
    if (phone) {
      const existing = await this.customerRepo.findOne({ where: { phone } });
      if (existing) {
        existing.full_name = fullName;
        if (dto.address !== undefined)
          existing.address = dto.address?.trim() || null;
        if (dto.note !== undefined) existing.note = dto.note?.trim() || null;
        if (dto.is_active !== undefined)
          existing.is_active = Boolean(dto.is_active);
        const updated = await this.customerRepo.save(existing);
        return {
          ...updated,
          id: String(updated.id),
          orderCount: 0,
          totalSpent: 0,
        };
      }
    }

    const entity = this.customerRepo.create({
      full_name: fullName,
      phone,
      address: dto.address?.trim() || null,
      note: dto.note?.trim() || null,
      is_active: dto.is_active ?? true,
    });

    const saved = await this.customerRepo.save(entity);
    return { ...saved, id: String(saved.id), orderCount: 0, totalSpent: 0 };
  }

  async update(id: string, dto: UpdateCustomerDto) {
    const customer = await this.customerRepo.findOne({ where: { id } });
    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin khách hàng.');
    }

    if (dto.full_name !== undefined) {
      const trimmed = dto.full_name.trim();
      if (!trimmed) {
        throw new BadRequestException('Họ tên khách hàng không được để trống.');
      }
      customer.full_name = trimmed;
    }

    if (dto.phone !== undefined) {
      customer.phone = this.normalizePhone(dto.phone);
    }

    if (dto.address !== undefined) {
      customer.address = dto.address ? dto.address.trim() : null;
    }

    if (dto.note !== undefined) {
      customer.note = dto.note ? dto.note.trim() : null;
    }

    if (dto.is_active !== undefined) {
      customer.is_active = Boolean(dto.is_active);
    }

    const saved = await this.customerRepo.save(customer);
    return this.findOneWithHistory(String(saved.id));
  }

  async toggleStatus(id: string, isActive?: boolean) {
    const customer = await this.customerRepo.findOne({ where: { id } });
    if (!customer) {
      throw new NotFoundException('Không tìm thấy thông tin khách hàng.');
    }

    customer.is_active =
      typeof isActive === 'boolean' ? isActive : !customer.is_active;
    await this.customerRepo.save(customer);
    return this.findOneWithHistory(String(customer.id));
  }

  async remove(id: string) {
    const detail = await this.findOneWithHistory(id);

    // Nếu đã có lịch sử mua hàng -> chuyển sang ngừng hoạt động để bảo toàn đối soát
    if (detail.orderCount > 0) {
      await this.customerRepo.update(id, { is_active: false });
      return {
        success: true,
        mode: 'deactivated' as const,
        message:
          'Khách hàng đã có lịch sử mua hàng nên hệ thống đã chuyển sang ngừng hoạt động để giữ toàn vẹn dữ liệu đơn hàng.',
      };
    }

    await this.customerRepo.delete(id);
    return {
      success: true,
      mode: 'deleted' as const,
      message: 'Đã xóa hồ sơ khách hàng.',
    };
  }
}
