import { Module } from '@nestjs/common';
import { CSService } from './cs.service';

@Module({
  providers: [CSService],
  exports: [CSService],
})
export class CSModule {}
