import { Module } from '@nestjs/common';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { GroupDealsController } from './group-deals.controller';
import { GroupDealsService } from './group-deals.service';

@Module({
  imports: [SubscriptionsModule],
  controllers: [GroupDealsController],
  providers: [GroupDealsService],
  exports: [GroupDealsService],
})
export class GroupDealsModule {}
