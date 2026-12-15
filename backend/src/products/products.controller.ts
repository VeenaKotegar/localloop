import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { computePricingMetrics, PricingMetrics } from './pricing.util';
import { CreateProductDto, PricingPreviewDto, UpdateProductDto } from './products.dto';
import {
  ProductsService,
  ProductView,
  RetailerInventoryOverview,
  RetailerProductView,
} from './products.service';

@Controller('api/products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  listPublic(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('region') region?: string,
    @Query('storeId') storeId?: string,
    @Query('inStockOnly') inStockOnly?: string,
  ): Promise<ProductView[]> {
    return this.productsService.listPublicProducts({
      search,
      category,
      region,
      storeId,
      inStockOnly: inStockOnly === 'true',
    });
  }

  @Get('radar')
  radar(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('region') region?: string,
  ): Promise<ProductView[]> {
    return this.productsService.nearbyRadar(search, category, region);
  }

  @Get('mine')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  getMine(@CurrentUser() user: AuthUser): Promise<RetailerInventoryOverview> {
    return this.productsService.getRetailerInventory(user.storeId);
  }

  @Post('pricing-preview')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  pricingPreview(@Body() dto: PricingPreviewDto): PricingMetrics {
    return computePricingMetrics(dto.costPrice, dto.price, dto.mrp, dto.stock ?? 1);
  }

  @Post('upload')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadImage(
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
      throw new BadRequestException('Image file is required');
    }
    return this.productsService.uploadImage(file);
  }

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProductDto,
  ): Promise<RetailerProductView> {
    return this.productsService.createProduct(user.storeId, dto);
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ): Promise<RetailerProductView> {
    return this.productsService.updateProduct(user.storeId, id, dto);
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('retailer')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<{ deleted: true }> {
    return this.productsService.deleteProduct(user.storeId, id);
  }
}
