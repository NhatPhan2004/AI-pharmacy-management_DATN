import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from '../users/entities/user.entity';
import { LoginDto, RefreshTokenDto } from '@pharmacy/shared';

interface JwtPayload {
  sub: string;
  username: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  // get password
  async login(dto: LoginDto) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role')
      .addSelect('user.password_hash')
      .where('user.username = :username', { username: dto.username })
      .getOne();

    // check password and status
    if (!user || !(await bcrypt.compare(dto.password, user.password_hash))) {
      throw new UnauthorizedException('Invalid username or password');
    }
    if (!user.is_active) {
      throw new UnauthorizedException('Account has been temporarily locked');
    }

    return this.generateTokens(user);
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password_hash')
      .where('user.id = :id', { id: userId })
      .getOne();

    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      throw new UnauthorizedException('Mật khẩu hiện tại không chính xác.');
    }

    user.password_hash = await bcrypt.hash(newPassword, 10);
    await this.userRepository.save(user);

    return { success: true, message: 'Đổi mật khẩu thành công.' };
  }

  async forgotPassword(username: string, email?: string) {
    const normalizedUsername = username.trim().toLowerCase();
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password_hash')
      .where('LOWER(user.username) = :username', {
        username: normalizedUsername,
      })
      .getOne();

    if (!user || !user.is_active) {
      throw new NotFoundException(
        'Không tìm thấy tài khoản hoạt động khớp với thông tin đã nhập.',
      );
    }

    const userWithEmail = user as User & { email?: string | null };
    if (
      email &&
      userWithEmail.email &&
      userWithEmail.email.trim().toLowerCase() !== email.trim().toLowerCase()
    ) {
      throw new NotFoundException('Email không khớp với tài khoản đã đăng ký.');
    }

    const tempPassword = `${normalizedUsername.slice(0, 4)}@123456`;
    user.password_hash = await bcrypt.hash(tempPassword, 10);
    await this.userRepository.save(user);

    return {
      success: true,
      message: `Đã cấp lại mật khẩu tạm thời: ${tempPassword} — vui lòng đăng nhập và đổi lại mật khẩu ngay.`,
    };
  }

  async refreshToken(dto: RefreshTokenDto) {
    try {
      const payload = this.jwtService.verify<JwtPayload>(dto.refreshToken, {
        secret:
          this.configService.get<string>('JWT_REFRESH_SECRET') ||
          'pharm_ai_refresh_secret',
      });
      const user = await this.userRepository.findOne({
        where: { id: payload.sub },
        relations: ['role'],
      });
      if (!user || !user.is_active) throw new UnauthorizedException();
      return this.generateTokens(user);
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired refresh token. Please log in again to obtain a new token.',
      );
    }
  }

  private generateTokens(user: User) {
    const payload = {
      sub: user.id,
      username: user.username,
      role: user.role.code,
    };
    const accessToken = this.jwtService.sign(payload, {
      secret:
        this.configService.get<string>('JWT_SECRET') ||
        'pharm_ai_access_secret',
      expiresIn: '5h',
    });
    const refreshToken = this.jwtService.sign(payload, {
      secret:
        this.configService.get<string>('JWT_REFRESH_SECRET') ||
        'pharm_ai_refresh_secret',
      expiresIn: '7d',
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        phone: user.phone || '',
        role: user.role.code,
      },
    };
  }
}
