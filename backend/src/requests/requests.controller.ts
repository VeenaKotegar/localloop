import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AuthGuard, RolesGuard } from '../auth/auth.guards';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { CreateReplyDto, CreateRequestDto } from './requests.dto';
import { FindRequestView, RequestsService } from './requests.service';

@Controller('api/requests')
@UseGuards(AuthGuard, RolesGuard)
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<FindRequestView[]> {
    return this.requestsService.listRequests(user);
  }

  @Post()
  @Roles('customer')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateRequestDto,
  ): Promise<FindRequestView[]> {
    return this.requestsService.createRequest(user, dto);
  }

  @Post(':id/replies')
  @Roles('retailer')
  reply(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: CreateReplyDto,
  ): Promise<FindRequestView[]> {
    return this.requestsService.addReply(user, id, dto);
  }

  @Post(':id/select-reply/:replyId')
  @Roles('customer')
  selectReply(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Param('replyId') replyId: string,
  ): Promise<FindRequestView[]> {
    return this.requestsService.selectReply(user, id, replyId);
  }
}
