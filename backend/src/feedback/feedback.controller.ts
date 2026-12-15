import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { CreateFeedbackDto } from './feedback.dto';
import { FeedbackOverview, FeedbackService } from './feedback.service';

@Controller('api/feedback')
@UseGuards(AuthGuard, RolesGuard)
@Roles('customer', 'retailer')
export class FeedbackController {
  constructor(private readonly feedbackService: FeedbackService) {}

  @Get()
  getOverview(@CurrentUser() user: AuthUser): Promise<FeedbackOverview> {
    return this.feedbackService.getOverview(user);
  }

  @Post()
  submit(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateFeedbackDto,
  ): Promise<FeedbackOverview> {
    return this.feedbackService.submitFeedback(user, dto);
  }
}
