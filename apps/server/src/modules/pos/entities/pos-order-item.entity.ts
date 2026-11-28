import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { PosOrder } from './pos-order.entity';
import { Product } from '../../products/entities/product.entity';
import { ProductUnit } from '../../products/entities/product-unit.entity';
import { Batch } from '../../inventory/entities/batch.entity';

@Entity('pos_order_items')
export class PosOrderItem {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'pos_order_id', type: 'uuid' })
  posOrderId: string;

  @ManyToOne(
    (): typeof PosOrder => PosOrder,
    (order: PosOrder): PosOrderItem[] => order.items,
    { onDelete: 'CASCADE' },
  )
  @JoinColumn({ name: 'pos_order_id' })
  order: PosOrder;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product)
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ name: 'unit_id', type: 'uuid' })
  unitId: string;

  @ManyToOne(() => ProductUnit)
  @JoinColumn({ name: 'unit_id' })
  unit: ProductUnit;

  @Column({ name: 'batch_id', type: 'uuid' })
  batchId: string;

  @ManyToOne(() => Batch)
  @JoinColumn({ name: 'batch_id' })
  batch: Batch;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ name: 'base_quantity_deducted', type: 'int' })
  baseQuantityDeducted: number;

  @Column({ name: 'unit_price', type: 'decimal', precision: 12, scale: 2 })
  unitPrice: number;

  @Column({ type: 'decimal', precision: 14, scale: 2 })
  subtotal: number;
}
