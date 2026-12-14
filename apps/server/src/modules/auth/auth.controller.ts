import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { Public } from '../../common/decorators/public.decorator';
import { LoginDto, RefreshTokenDto } from '@pharmacy/shared';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login to the system (Get Access Token & Refresh Token)',
  })
  @ApiResponse({ status: 200, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid username or password' })
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh Access Token when it expires' })
  @ApiResponse({ status: 200, description: 'New token issued successfully' })
  @ApiResponse({
    status: 401,
    description:
      'Invalid or expired refresh token. Please log in again to obtain a new token.',
  })
  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset / temporary password' })
  forgotPassword(@Body() body: { username?: string; email?: string }) {
    return this.authService.forgotPassword(
      String(body?.username ?? ''),
      String(body?.email ?? ''),
    );
  }

  refreshToken(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshToken(refreshTokenDto);
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Change password of the currently authenticated user',
  })
  changePassword(
    @Req() req: { user?: { sub?: string; id?: string } },
    @Body() body: { currentPassword?: string; newPassword?: string },
  ) {
    const userId = String(req.user?.sub || req.user?.id || '');
    return this.authService.changePassword(
      userId,
      String(body?.currentPassword || ''),
      String(body?.newPassword || ''),
    );
  }
}
