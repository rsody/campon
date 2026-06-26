import { Body, Controller, Post, UseInterceptors, Headers } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { PaymentsService } from './payments.service';
import { Public } from '../common/decorators';
import { IdempotencyInterceptor } from '../common/idempotency.interceptor';

class IntentDto {
  @IsIn(['RESERVATION', 'ORDER']) kind: 'RESERVATION' | 'ORDER';
  @IsString() refId: string; // reservationId or orderId
}
class WebhookDto {
  @IsString() pgTxnId: string;
  @IsString() status: string;
  @IsString() signature: string;
}

@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  /** 결제 인텐트 생성(멱등키 헤더 권장). */
  @ApiBearerAuth()
  @Post('payments/intent')
  @UseInterceptors(IdempotencyInterceptor)
  intent(@Body() dto: IntentDto, @Headers('idempotency-key') idem?: string) {
    return dto.kind === 'RESERVATION'
      ? this.payments.intentForReservation(dto.refId, idem)
      : this.payments.intentForOrder(dto.refId, idem);
  }

  /** mock PG 웹훅(서명검증·멱등). 실제 PG가 호출하는 엔드포인트. */
  @Public()
  @Post('webhooks/pg')
  webhook(@Body() dto: WebhookDto) {
    return this.payments.handleWebhook(dto);
  }

  /** 웹훅 미수신 대비 reconcile 트리거(운영). */
  @Public()
  @Post('payments/reconcile')
  reconcile() {
    return this.payments.reconcile();
  }
}
