import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser, ReferralValidationView } from '../common/types';
import { RedeemRewardDto } from './loyalty.dto';
import { LoyaltyPassportView, LoyaltyService, RedeemResult } from './loyalty.service';

@Controller('api/loyalty')
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  @Get('referral/validate')
  validateReferral(@Query('code') code?: string): Promise<ReferralValidationView> {
    return this.loyaltyService.validateReferralCode(code ?? '');
  }

  @Get()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('customer')
  getPassport(@CurrentUser() user: AuthUser): Promise<LoyaltyPassportView> {
    return this.loyaltyService.getPassport(user.sub);
  }

  @Post('redeem')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('customer')
  redeem(
    @CurrentUser() user: AuthUser,
    @Body() dto: RedeemRewardDto,
  ): Promise<RedeemResult> {
    return this.loyaltyService.redeemReward(user.sub, dto.rewardId);
  }
}
