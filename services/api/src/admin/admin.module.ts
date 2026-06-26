import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminOpsController } from './admin-ops.controller';
import { UsersService } from './users.service';
import { ReservationsModule } from '../reservations/reservations.module';
import { RentalsModule } from '../rentals/rentals.module';
import { SettlementsModule } from '../settlements/settlements.module';
import { CSModule } from '../cs/cs.module';
import { LeadsModule } from '../leads/leads.module';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [ReservationsModule, RentalsModule, SettlementsModule, CSModule, LeadsModule, OrdersModule],
  controllers: [AdminController, AdminOpsController],
  providers: [UsersService],
})
export class AdminModule {}
