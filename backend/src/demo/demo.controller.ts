import { Controller, Get, Post } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { SeedService } from '../database/seed.service';

@Controller('api')
export class DemoController {
  constructor(
    private readonly db: DatabaseService,
    private readonly seedService: SeedService,
  ) {}

  @Get('health')
  async health(): Promise<{ status: string; engine: string }> {
    await this.db.query('SELECT 1');
    return { status: 'ok', engine: this.db.getEngine() };
  }

  @Post('demo/reset')
  async resetDemo(): Promise<{
    reset: true;
    stores: number;
    products: number;
    orders: number;
  }> {
    const counts = await this.seedService.resetDemoData();
    return { reset: true, ...counts };
  }
}
