import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { PaymentMethod, PosOrderStatus } from '@pharmacy/shared';
import { User } from '../../users/entities/user.entity';
import { PosOrderItem } from './pos-order-item.entity';

export interface IPrescriptionInfo {
  prescriptionCode?: string;
  clinicOrDoctor?: string;
  verifiedByPharmacist: boolean;
  verifiedNote?: string;
}

@Entity('pos_orders')
export class PosOrder {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_code', type: 'varchar', length: 50, unique: true })
  orderCode: string;

  @Column({ name: 'cashier_id', type: 'uuid' })
  cashierId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'cashier_id' })
  cashier: User;

  @Column({
    name: 'customer_name',
    type: 'varchar',
    length: 120,
    default: 'Khách lẻ',
  })
  customerName: string;

  @Column({
    name: 'customer_phone',
    type: 'varchar',
    length: 20,
    nullable: true,
  })
  customerPhone?: string;

  @Column({
    name: 'payment_method',
    type: 'enum',
    enum: PaymentMethod,
    default: PaymentMethod.CASH,
  })
  paymentMethod: PaymentMethod;

  @Column({
    type: 'enum',
    enum: PosOrderStatus,
    default: PosOrderStatus.COMPLETED,
  })
  status: PosOrderStatus;

  @Column({ name: 'total_amount', type: 'decimal', precision: 14, scale: 2 })
  totalAmount: number;

  @Column({ name: 'amount_paid', type: 'decimal', precision: 14, scale: 2 })
  amountPaid: number;

  @Column({
    name: 'change_amount',
    type: 'decimal',
    precision: 14,
    scale: 2,
    default: 0,
  })
  changeAmount: number;

  @Column({ type: 'text', nullable: true })
  note?: string;

  @Column({ name: 'prescription_info', type: 'jsonb', nullable: true })
  prescriptionInfo?: IPrescriptionInfo | null;

  @OneToMany(() => PosOrderItem, (item) => item.order, { cascade: true })
  items: PosOrderItem[];

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
