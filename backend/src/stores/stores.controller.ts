import { Body, Controller, Get, Patch, Query, UseGuards } from '@nestjs/common';
import {
  LocationsCatalogView,
  MarketplaceSummary,
  StoresService,
  StoreSummaryView,
} from './stores.service';
import { UpdateStoreDto } from './stores.dto';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';

@Controller('api/stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get()
  listStores(
    @Query('category') category?: string,
    @Query('region') region?: string,
    @Query('locality') locality?: string,
    @Query('pincode') pincode?: string,
    @Query('search') search?: string,
  ): Promise<StoreSummaryView[]> {
    return this.storesService.listStores(category, region, locality, pincode, search);
  }

  @Get('summary')
  getSummary(): Promise<MarketplaceSummary> {
    return this.storesService.getMarketplaceSummary();
  }

  @Patch('mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  updateMine(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateStoreDto,
  ): Promise<StoreSummaryView> {
    return this.storesService.updateMyStore(user.storeId, dto);
  }
}

@Controller('api/locations')
export class LocationsController {
  constructor(private readonly storesService: StoresService) {}

  @Get()
  getLocations(): Promise<LocationsCatalogView> {
    return this.storesService.getLocationsCatalog();
  }
}
