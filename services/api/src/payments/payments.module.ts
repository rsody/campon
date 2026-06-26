import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { ReservationsModule } from '../reservations/reservations.module';
import { RentalsModule } from '../rentals/rentals.module';

@Module({
  imports: [ReservationsModule, RentalsModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
