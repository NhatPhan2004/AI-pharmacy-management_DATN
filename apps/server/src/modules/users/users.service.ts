import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
  ) {}

  private sanitizeUser(user: User) {
    const rest = Object.fromEntries(
      Object.entries(user).filter(([key]) => key !== 'password_hash'),
    ) as Omit<User, 'password_hash'>;
    return {
      ...rest,
      id: String(user.id),
      role_id: String(user.role_id),
      roleName: user.role?.name || '',
    };
  }

  async findAll(search?: string, roleFilter?: string, status?: string) {
    const qb = this.userRepo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.role', 'r')
      .orderBy('u.created_at', 'DESC');

    if (search?.trim()) {
      const kw = `%${search.trim()}%`;
      qb.andWhere(
        '(u.full_name ILIKE :kw OR u.username ILIKE :kw OR u.phone ILIKE :kw)',
        { kw },
      );
    }

    if (roleFilter && roleFilter !== 'ALL') {
      const trimmed = roleFilter.trim();
      if (/^\d+$/.test(trimmed)) {
        qb.andWhere('u.role_id = :roleId', { roleId: trimmed });
      } else {
        qb.andWhere('UPPER(r.name) = :roleName', {
          roleName: trimmed.toUpperCase(),
        });
      }
    }

    if (status === 'ACTIVE') {
      qb.andWhere('u.is_active = :active', { active: true });
    } else if (status === 'INACTIVE') {
      qb.andWhere('u.is_active = :active', { active: false });
    }

    const users = await qb.getMany();
    return users.map((u) => this.sanitizeUser(u));
  }

  async findRoles() {
    const roles = await this.roleRepo.find({ order: { id: 'ASC' } });
    return roles.map((r) => ({
      ...r,
      id: String(r.id),
    }));
  }

  async findOne(id: string) {
    const user = await this.userRepo.findOne({
      where: { id },
      relations: ['role'],
    });
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản nhân viên.');
    }
    return this.sanitizeUser(user);
  }

  async create(dto: CreateUserDto) {
    const username = dto.username.trim().toLowerCase();
    const existed = await this.userRepo.findOne({ where: { username } });
    if (existed) {
      throw new ConflictException(`Tên đăng nhập "${username}" đã tồn tại.`);
    }

    const roleIdStr = String(dto.role_id);
    const role = await this.roleRepo.findOne({ where: { id: roleIdStr } });
    if (!role) {
      throw new BadRequestException('Vai trò không hợp lệ.');
    }

    const password_hash = await bcrypt.hash(dto.password, 10);

    const entity = this.userRepo.create({
      username,
      password_hash,
      full_name: dto.full_name.trim(),
      phone: dto.phone?.trim() || undefined,
      role_id: role.id,
      is_active: dto.is_active ?? true,
    });

    const saved = await this.userRepo.save(entity);
    const full = await this.userRepo.findOne({
      where: { id: saved.id },
      relations: ['role'],
    });
    return this.sanitizeUser(full || saved);
  }

  async update(id: string, dto: UpdateUserDto) {
    const user = await this.userRepo
      .createQueryBuilder('u')
      .addSelect('u.password_hash')
      .leftJoinAndSelect('u.role', 'r')
      .where('u.id = :id', { id })
      .getOne();

    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản nhân viên.');
    }

    if (dto.username !== undefined) {
      const normalizedUsername = dto.username.trim().toLowerCase();
      if (!normalizedUsername) {
        throw new BadRequestException('Tên đăng nhập không được để trống.');
      }
      if (normalizedUsername !== user.username) {
        const dup = await this.userRepo.findOne({
          where: { username: normalizedUsername },
        });
        if (dup && String(dup.id) !== String(id)) {
          throw new ConflictException(
            `Tên đăng nhập "${normalizedUsername}" đã được sử dụng.`,
          );
        }
        user.username = normalizedUsername;
      }
    }

    if (dto.full_name !== undefined) {
      const trimmedName = dto.full_name.trim();
      if (!trimmedName) {
        throw new BadRequestException('Họ tên không được để trống.');
      }
      user.full_name = trimmedName;
    }

    if (dto.phone !== undefined) {
      user.phone = dto.phone ? dto.phone.trim() : '';
    }

    if (dto.role_id !== undefined) {
      const role = await this.roleRepo.findOne({
        where: { id: String(dto.role_id) },
      });
      if (!role) {
        throw new BadRequestException('Vai trò không hợp lệ.');
      }
      user.role_id = String(role.id);
    }

    if (dto.is_active !== undefined) {
      user.is_active = Boolean(dto.is_active);
    }

    if (dto.password && dto.password.trim().length > 0) {
      user.password_hash = await bcrypt.hash(dto.password.trim(), 10);
    }

    await this.userRepo.save(user);
    return this.findOne(String(user.id));
  }

  async toggleActive(id: string, is_active?: boolean) {
    const user = await this.userRepo.findOne({
      where: { id },
      relations: ['role'],
    });
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản nhân viên.');
    }
    user.is_active =
      typeof is_active === 'boolean' ? is_active : !user.is_active;
    await this.userRepo.save(user);
    return this.sanitizeUser(user);
  }

  async remove(id: string) {
    const user = await this.userRepo.findOne({
      where: { id },
      relations: ['role'],
    });
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản nhân viên.');
    }

    try {
      await this.userRepo.delete(id);
      return { success: true, mode: 'hard_delete' as const };
    } catch (err: unknown) {
      const dbErr = err as { code?: string };
      if (dbErr?.code === '23503') {
        user.is_active = false;
        await this.userRepo.save(user);
        return {
          success: true,
          mode: 'deactivated' as const,
          message:
            'Nhân viên đã có lịch sử giao dịch nên hệ thống đã khóa tài khoản (is_active = false) để bảo toàn dữ liệu.',
        };
      }
      throw err;
    }
  }
}
