import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { RecordRecentSearchDto } from './saved.dto';
import {
  RecentSearchView,
  SavedDiscoveryOverview,
  SavedService,
} from './saved.service';

@Controller('api/saved')
@UseGuards(AuthGuard, RolesGuard)
@Roles('customer')
export class SavedController {
  constructor(private readonly savedService: SavedService) {}

  @Get()
  getOverview(@CurrentUser() user: AuthUser): Promise<SavedDiscoveryOverview> {
    return this.savedService.getOverview(user.sub);
  }

  @Get('recent-searches')
  async getSearches(@CurrentUser() user: AuthUser): Promise<RecentSearchView[]> {
    const overview = await this.savedService.getOverview(user.sub);
    return overview.recentSearches;
  }

  @Post('recent-searches')
  recordSearch(
    @CurrentUser() user: AuthUser,
    @Body() dto: RecordRecentSearchDto,
  ): Promise<RecentSearchView[]> {
    return this.savedService.recordSearch(user.sub, dto);
  }

  @Delete('recent-searches')
  clearSearches(@CurrentUser() user: AuthUser): Promise<{ cleared: true }> {
    return this.savedService.clearRecentSearches(user.sub);
  }

  @Post(':productId')
  saveProduct(
    @CurrentUser() user: AuthUser,
    @Param('productId') productId: string,
  ): Promise<SavedDiscoveryOverview> {
    return this.savedService.saveProduct(user.sub, productId);
  }

  @Delete(':productId')
  removeSaved(
    @CurrentUser() user: AuthUser,
    @Param('productId') productId: string,
  ): Promise<SavedDiscoveryOverview> {
    return this.savedService.removeSavedProduct(user.sub, productId);
  }
}
