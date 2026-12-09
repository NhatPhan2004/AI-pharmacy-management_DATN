import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RoleType } from '@pharmacy/shared';

interface AuthRequest {
  user?: {
    role?: string;
    roleName?: string;
  };
}

@Controller('customers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  private isAdmin(req: AuthRequest): boolean {
    const r = String(req.user?.role ?? req.user?.roleName ?? '').toUpperCase();
    return r.includes('ADMIN') || r.includes('QUẢN TRỊ');
  }

  // ADMIN & STAFF đều được tra cứu khách hàng
  @Get()
  @Roles(RoleType.ADMIN, RoleType.MANAGER, RoleType.STAFF)
  async findAll(
    @Req() req: AuthRequest,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    const admin = this.isAdmin(req);
    return this.customersService.findAll({
      search,
      status: admin ? status : 'ACTIVE',
      includeInactive: admin,
    });
  }

  // ADMIN & STAFF xem chi tiết + lịch sử mua hàng để đối soát / tư vấn
  @Get(':id')
  @Roles(RoleType.ADMIN, RoleType.MANAGER, RoleType.STAFF)
  async findOne(@Param('id') id: string) {
    return this.customersService.findOneWithHistory(id);
  }

  // ADMIN & STAFF đều được thêm khách hàng (phục vụ lên đơn nhanh tại quầy)
  @Post()
  @Roles(RoleType.ADMIN, RoleType.MANAGER, RoleType.STAFF)
  async create(@Body() dto: CreateCustomerDto) {
    return this.customersService.create(dto);
  }

  // Chỉ ADMIN / MANAGER cập nhật hồ sơ đầy đủ
  @Put(':id')
  @Roles(RoleType.ADMIN, RoleType.MANAGER)
  async update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    return this.customersService.update(id, dto);
  }

  // Chỉ ADMIN đổi trạng thái hoạt động
  @Patch(':id/status')
  @Roles(RoleType.ADMIN)
  async toggleStatus(
    @Param('id') id: string,
    @Body('is_active') isActive?: boolean,
  ) {
    return this.customersService.toggleStatus(id, isActive);
  }

  // Chỉ ADMIN xóa / ẩn khách hàng
  @Delete(':id')
  @Roles(RoleType.ADMIN)
  async remove(@Param('id') id: string) {
    return this.customersService.remove(id);
  }
}
