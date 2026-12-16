import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import {
  BillingService,
  BillingSummaryView,
  PlatformLedgerEntryView,
  RetailerSettlementView,
} from './billing.service';

@Controller('api/retailer/billing')
@UseGuards(AuthGuard, RolesGuard)
@Roles('retailer')
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  @Get('summary')
  getSummary(@CurrentUser() user: AuthUser): Promise<BillingSummaryView> {
    return this.billingService.getSummary(user);
  }

  @Get('ledger')
  getLedger(@CurrentUser() user: AuthUser): Promise<PlatformLedgerEntryView[]> {
    return this.billingService.getLedger(user);
  }

  @Get('statements')
  getStatements(@CurrentUser() user: AuthUser): Promise<RetailerSettlementView[]> {
    return this.billingService.getStatements(user);
  }

  @Post('statements/generate')
  generateStatement(
    @CurrentUser() user: AuthUser,
  ): Promise<RetailerSettlementView> {
    return this.billingService.generateSimulatedStatement(user);
  }

  @Post('refund/:orderId')
  recordRefund(
    @CurrentUser() user: AuthUser,
    @Param('orderId') orderId: string,
  ): Promise<PlatformLedgerEntryView[]> {
    return this.billingService.recordRefundAdjustment(user, orderId);
  }
}
