import { Module } from '@nestjs/common';
import { ExternalController } from './external.controller';
import { ExternalService } from './external.service';
import { ForestTripProvider } from './providers/foresttrip.provider';

/**
 * 외부 예약처 연동 모듈(숲나들e = ForestTripProvider).
 * 새 제공자는 providers/에 어댑터 추가 후 ExternalService.providers에 등록한다.
 */
@Module({
  controllers: [ExternalController],
  providers: [ExternalService, ForestTripProvider],
  exports: [ExternalService],
})
export class ExternalModule {}
