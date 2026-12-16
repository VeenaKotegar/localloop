import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { CheckoutSubscriptionDto } from './subscriptions.dto';
import {
  SubscriptionOverview,
  SubscriptionPlanView,
  SubscriptionsService,
} from './subscriptions.service';

@Controller('api/subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Get('plans')
  listPlans(): Promise<SubscriptionPlanView[]> {
    return this.subscriptionsService.listPlans();
  }

  @Get('mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  getMine(@CurrentUser() user: AuthUser): Promise<SubscriptionOverview> {
    return this.subscriptionsService.getMyOverview(user);
  }

  @Post('checkout')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  checkout(
    @CurrentUser() user: AuthUser,
    @Body() dto: CheckoutSubscriptionDto,
  ): Promise<SubscriptionOverview> {
    return this.subscriptionsService.checkoutPlan(user, dto);
  }

  @Post('cancel-renewal')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  cancelRenewal(@CurrentUser() user: AuthUser): Promise<SubscriptionOverview> {
    return this.subscriptionsService.cancelRenewal(user);
  }

  @Post('renew')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  renew(@CurrentUser() user: AuthUser): Promise<SubscriptionOverview> {
    return this.subscriptionsService.renewPlan(user);
  }
}
