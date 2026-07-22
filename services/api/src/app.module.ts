import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { CommonModule } from './common/common.module';
import { NotificationsModule } from './notifications/notifications.module';
import { AvailabilityModule } from './availability/availability.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { ReservationsModule } from './reservations/reservations.module';
import { OrdersModule } from './orders/orders.module';
import { RentalsModule } from './rentals/rentals.module';
import { PaymentsModule } from './payments/payments.module';
import { SettlementsModule } from './settlements/settlements.module';
import { CSModule } from './cs/cs.module';
import { LeadsModule } from './leads/leads.module';
import { AdminModule } from './admin/admin.module';
import { OwnerModule } from './owner/owner.module';
import { ExternalModule } from './external/external.module';
import { HealthModule } from './health/health.module';
import { JwtAuthGuard, RolesGuard } from './common/guards';

@Module({
  imports: [
    PrismaModule,
    CommonModule,
    NotificationsModule,
    AvailabilityModule,
    AuthModule,
    CatalogModule,
    ReservationsModule,
    OrdersModule,
    RentalsModule,
    PaymentsModule,
    SettlementsModule,
    CSModule,
    LeadsModule,
    AdminModule,
    OwnerModule,
    ExternalModule,
    HealthModule,
  ],
  providers: [
    // 전역 인증 + RBAC. @Public / @Roles 로 핸들러별 제어.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
