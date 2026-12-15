import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { StoresModule } from './stores/stores.module';
import { ProductsModule } from './products/products.module';
import { CartModule } from './cart/cart.module';
import { OrdersModule } from './orders/orders.module';
import { RequestsModule } from './requests/requests.module';
import { LoyaltyModule } from './loyalty/loyalty.module';
import { DemoModule } from './demo/demo.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    StoresModule,
    ProductsModule,
    CartModule,
    OrdersModule,
    RequestsModule,
    LoyaltyModule,
    DemoModule,
  ],
})
export class AppModule {}
