import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RoleType } from '@pharmacy/shared';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { PosService } from './pos.service';
import { CreatePosOrderDto } from './dto/create-pos-order.dto';

@Controller('pos')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PosController {
  constructor(private readonly posService: PosService) {}

  @Post('orders')
  @Roles(RoleType.ADMIN, RoleType.MANAGER, RoleType.STAFF)
  createOrder(
    @Body() dto: CreatePosOrderDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.posService.checkout(dto, req.user.id);
  }

  @Get('orders')
  @Roles(RoleType.ADMIN, RoleType.MANAGER, RoleType.STAFF)
  listOrders(@Query('limit') limit?: string) {
    return this.posService.findRecentOrders(limit ? Number(limit) : 20);
  }

  @Get('orders/:id')
  @Roles(RoleType.ADMIN, RoleType.MANAGER, RoleType.STAFF)
  getOrder(@Param('id') id: string) {
    return this.posService.findOrderById(id);
  }
}
