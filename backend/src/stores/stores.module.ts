import { Module } from '@nestjs/common';
import { LocationsController, StoresController } from './stores.controller';
import { StoresService } from './stores.service';

@Module({
  controllers: [StoresController, LocationsController],
  providers: [StoresService],
  exports: [StoresService],
})
export class StoresModule {}
