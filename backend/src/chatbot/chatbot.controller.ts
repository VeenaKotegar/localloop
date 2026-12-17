import { Body, Controller, Headers, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { isAuthUser } from '../auth/auth.decorators';
import type { AuthUser } from '../common/types';
import { ChatbotMessageDto } from './chatbot.dto';
import { ChatbotResponseView, ChatbotService } from './chatbot.service';

@Controller('api/chatbot')
export class ChatbotController {
  constructor(
    private readonly chatbotService: ChatbotService,
    private readonly jwtService: JwtService,
  ) {}

  private async resolveOptionalUser(authHeader?: string): Promise<AuthUser | null> {
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      return null;
    }
    try {
      const payload: unknown = await this.jwtService.verifyAsync(token);
      return isAuthUser(payload) ? payload : null;
    } catch {
      return null;
    }
  }

  @Post('message')
  async message(
    @Body() dto: ChatbotMessageDto,
    @Headers('authorization') authHeader?: string,
  ): Promise<ChatbotResponseView> {
    const user = await this.resolveOptionalUser(authHeader);
    return this.chatbotService.respond(dto.message, user, dto.region, dto.language);
  }
}
