import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PosController } from './pos.controller';
import { PosService } from './pos.service';
import { PosOrder } from './entities/pos-order.entity';
import { PosOrderItem } from './entities/pos-order-item.entity';
import { Product } from '../products/entities/product.entity';
import { ProductUnit } from '../products/entities/product-unit.entity';
import { Batch } from '../inventory/entities/batch.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PosOrder,
      PosOrderItem,
      Product,
      ProductUnit,
      Batch,
    ]),
  ],
  controllers: [PosController],
  providers: [PosService],
  exports: [PosService],
})
export class PosModule {}
