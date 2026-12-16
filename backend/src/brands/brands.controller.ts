import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { ProductsService } from '../products/products.service';
import { AddBrandLocationDto, UpsertBrandDto } from './brands.dto';
import { BrandProfileView, BrandsService } from './brands.service';

@Controller('api/brands')
export class BrandsController {
  constructor(
    private readonly brandsService: BrandsService,
    private readonly productsService: ProductsService,
  ) {}

  @Get()
  listPublic(): Promise<BrandProfileView[]> {
    return this.brandsService.listPublicBrands();
  }

  @Get('mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  getMine(@CurrentUser() user: AuthUser): Promise<BrandProfileView | null> {
    return this.brandsService.getMyBrand(user.sub);
  }

  @Put('mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  upsertMine(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpsertBrandDto,
  ): Promise<BrandProfileView> {
    return this.brandsService.upsertMyBrand(user, dto);
  }

  @Post('mine/upload-logo')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadLogo(
    @UploadedFile()
    file:
      | {
          originalname: string;
          mimetype: string;
          buffer: Buffer;
          size: number;
        }
      | undefined,
  ): Promise<{ imageUrl: string; storage: 'supabase' | 'local' }> {
    if (!file) {
      throw new BadRequestException('Brand logo image is required');
    }
    return this.productsService.uploadImage(file);
  }

  @Post('mine/locations')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  addLocation(
    @CurrentUser() user: AuthUser,
    @Body() dto: AddBrandLocationDto,
  ): Promise<BrandProfileView> {
    return this.brandsService.addBranchLocation(user, dto);
  }

  @Delete('mine/locations/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  removeLocation(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<BrandProfileView> {
    return this.brandsService.removeBranchLocation(user, id);
  }
}
