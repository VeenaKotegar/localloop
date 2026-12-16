import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { CreatePromotionDto, UpdatePromotionDto } from './promotions.dto';
import { PromotionsService, PromotionView } from './promotions.service';

@Controller('api/promotions')
export class PromotionsController {
  constructor(private readonly promotionsService: PromotionsService) {}

  @Get('eligible')
  listEligible(
    @Query('region') region?: string,
    @Query('locality') locality?: string,
    @Query('pincode') pincode?: string,
  ): Promise<PromotionView[]> {
    return this.promotionsService.listEligible({ region, locality, pincode });
  }

  @Get('mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  listMine(@CurrentUser() user: AuthUser): Promise<PromotionView[]> {
    return this.promotionsService.listMine(user.storeId);
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreatePromotionDto,
  ): Promise<PromotionView> {
    return this.promotionsService.create(user, dto);
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdatePromotionDto,
  ): Promise<PromotionView> {
    return this.promotionsService.update(user, id, dto);
  }

  @Post(':id/submit')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  submit(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<PromotionView> {
    return this.promotionsService.submit(user, id);
  }

  @Post(':id/pause')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  pause(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<PromotionView> {
    return this.promotionsService.pause(user, id);
  }

  @Post(':id/click')
  click(@Param('id') id: string): Promise<{ clicks: number }> {
    return this.promotionsService.recordClick(id);
  }
}
