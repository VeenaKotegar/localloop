import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService, AuthResponse } from './auth.service';
import { LoginDto, RegisterCustomerDto, RegisterRetailerDto } from './auth.dto';
import { AuthGuard } from './auth.guards';
import { CurrentUser } from './auth.decorators';
import type { AuthUser } from '../common/types';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register/customer')
  registerCustomer(@Body() dto: RegisterCustomerDto): Promise<AuthResponse> {
    return this.authService.registerCustomer(dto);
  }

  @Post('register/retailer')
  registerRetailer(@Body() dto: RegisterRetailerDto): Promise<AuthResponse> {
    return this.authService.registerRetailer(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto): Promise<AuthResponse> {
    return this.authService.login(dto);
  }

  @Post('demo/:role')
  demoLogin(@Param('role') role: string): Promise<AuthResponse> {
    if (role !== 'retailer' && role !== 'customer' && role !== 'developer') {
      throw new BadRequestException('Role must be retailer, customer, or developer');
    }
    return this.authService.demoLogin(role);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() user: AuthUser): Promise<AuthUser> {
    return this.authService.getProfile(user.sub);
  }
}
