import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { AddCartItemDto, UpdateCartItemDto } from './cart.dto';
import { CartService, CartSummaryView } from './cart.service';

@Controller('api/cart')
@UseGuards(AuthGuard, RolesGuard)
@Roles('customer')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart(@CurrentUser() user: AuthUser): Promise<CartSummaryView> {
    return this.cartService.getCart(user.sub);
  }

  @Post('items')
  addItem(
    @CurrentUser() user: AuthUser,
    @Body() dto: AddCartItemDto,
  ): Promise<CartSummaryView> {
    return this.cartService.addItem(user.sub, dto);
  }

  @Patch('items/:productId')
  updateQty(
    @CurrentUser() user: AuthUser,
    @Param('productId') productId: string,
    @Body() dto: UpdateCartItemDto,
  ): Promise<CartSummaryView> {
    return this.cartService.updateItemQty(user.sub, productId, dto);
  }

  @Delete('items/:productId')
  removeItem(
    @CurrentUser() user: AuthUser,
    @Param('productId') productId: string,
  ): Promise<CartSummaryView> {
    return this.cartService.removeItem(user.sub, productId);
  }

  @Delete()
  clear(@CurrentUser() user: AuthUser): Promise<CartSummaryView> {
    return this.cartService.clearCart(user.sub);
  }
}
