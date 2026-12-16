import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, isAuthUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import {
  CheckoutGroupDealDto,
  CreateGroupDealDto,
  JoinGroupDealDto,
} from './group-deals.dto';
import { GroupDealsService, GroupDealView } from './group-deals.service';

@Controller('api/group-deals')
export class GroupDealsController {
  constructor(
    private readonly groupDealsService: GroupDealsService,
    private readonly jwtService: JwtService,
  ) {}

  private async resolveOptionalUser(authHeader?: string): Promise<AuthUser | null> {
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) return null;
    try {
      const payload: unknown = await this.jwtService.verifyAsync(token);
      return isAuthUser(payload) ? payload : null;
    } catch {
      return null;
    }
  }

  @Get()
  async listPublic(
    @Query('region') region?: string,
    @Query('locality') locality?: string,
    @Query('search') search?: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<GroupDealView[]> {
    const user = await this.resolveOptionalUser(authHeader);
    return this.groupDealsService.listDeals({ region, locality, search }, user);
  }

  @Get('mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  listMine(@CurrentUser() user: AuthUser): Promise<GroupDealView[]> {
    return this.groupDealsService.listMine(user.storeId);
  }

  @Get(':id')
  async getOne(
    @Param('id') id: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<GroupDealView> {
    const user = await this.resolveOptionalUser(authHeader);
    return this.groupDealsService.getDealById(
      id,
      user?.role === 'customer' ? user.sub : undefined,
    );
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateGroupDealDto,
  ): Promise<GroupDealView> {
    return this.groupDealsService.createDeal(user, dto);
  }

  @Post(':id/join')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('customer')
  join(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: JoinGroupDealDto,
  ): Promise<GroupDealView> {
    return this.groupDealsService.joinDeal(user, id, dto);
  }

  @Delete(':id/leave')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('customer')
  leave(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<GroupDealView> {
    return this.groupDealsService.leaveDeal(user, id);
  }

  @Post(':id/cancel')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<GroupDealView> {
    return this.groupDealsService.cancelDeal(user, id);
  }

  @Post(':id/checkout')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('customer')
  checkout(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CheckoutGroupDealDto,
  ): Promise<{ orderId: string; orderCode: string; total: number }> {
    return this.groupDealsService.checkoutSuccessfulDeal(user, id, dto);
  }
}
