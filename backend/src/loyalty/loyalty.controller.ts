import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { RedeemRewardDto } from './loyalty.dto';
import { LoyaltyPassportView, LoyaltyService, RedeemResult } from './loyalty.service';

@Controller('api/loyalty')
@UseGuards(AuthGuard, RolesGuard)
@Roles('customer')
export class LoyaltyController {
  constructor(private readonly loyaltyService: LoyaltyService) {}

  @Get()
  getPassport(@CurrentUser() user: AuthUser): Promise<LoyaltyPassportView> {
    return this.loyaltyService.getPassport(user.sub);
  }

  @Post('redeem')
  redeem(
    @CurrentUser() user: AuthUser,
    @Body() dto: RedeemRewardDto,
  ): Promise<RedeemResult> {
    return this.loyaltyService.redeemReward(user.sub, dto.rewardId);
  }
}
