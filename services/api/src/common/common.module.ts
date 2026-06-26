import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuditService } from './audit.service';
import { IdempotencyInterceptor } from './idempotency.interceptor';
import { JwtAuthGuard, RolesGuard } from './guards';

@Global()
@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_ACCESS_SECRET || 'dev-access',
    }),
  ],
  providers: [AuditService, IdempotencyInterceptor, JwtAuthGuard, RolesGuard],
  exports: [AuditService, IdempotencyInterceptor, JwtAuthGuard, RolesGuard, JwtModule],
})
export class CommonModule {}
