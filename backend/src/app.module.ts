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
import { FeedbackModule } from './feedback/feedback.module';
import { ChatbotModule } from './chatbot/chatbot.module';
import { SavedModule } from './saved/saved.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { BrandsModule } from './brands/brands.module';
import { PromotionsModule } from './promotions/promotions.module';
import { GroupDealsModule } from './group-deals/group-deals.module';
import { BillingModule } from './billing/billing.module';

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
    FeedbackModule,
    ChatbotModule,
    SavedModule,
    SubscriptionsModule,
    BrandsModule,
    PromotionsModule,
    GroupDealsModule,
    BillingModule,
  ],
})
export class AppModule {}
