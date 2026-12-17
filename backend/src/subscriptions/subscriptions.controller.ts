import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type {
  AuthUser,
  DeveloperSubscriptionOverviewView,
} from '../common/types';
import {
  CheckoutSubscriptionDto,
  DeveloperAssignPlanDto,
  DeveloperUpdateStatusDto,
} from './subscriptions.dto';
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

  @Get('developer/overview')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('developer')
  getDeveloperOverview(): Promise<DeveloperSubscriptionOverviewView> {
    return this.subscriptionsService.getDeveloperOverview();
  }

  @Post('developer/stores/:storeId/assign')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('developer')
  assignStorePlan(
    @CurrentUser() user: AuthUser,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() dto: DeveloperAssignPlanDto,
  ): Promise<DeveloperSubscriptionOverviewView> {
    return this.subscriptionsService.developerAssignStorePlan(user, storeId, dto);
  }

  @Patch('developer/stores/:storeId/status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('developer')
  updateStoreStatus(
    @CurrentUser() user: AuthUser,
    @Param('storeId', ParseUUIDPipe) storeId: string,
    @Body() dto: DeveloperUpdateStatusDto,
  ): Promise<DeveloperSubscriptionOverviewView> {
    return this.subscriptionsService.developerUpdateStoreStatus(user, storeId, dto);
  }
}
