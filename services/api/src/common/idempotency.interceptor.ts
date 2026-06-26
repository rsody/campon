import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, of } from 'rxjs';
import { tap, mergeMap } from 'rxjs/operators';
import { PrismaService } from '../prisma/prisma.service';

/**
 * 멱등성(ARCH §3-2): `Idempotency-Key` 헤더가 있으면 첫 응답을 DB에 저장하고
 * 재시도 시 동일 응답을 반환한다. 부수효과 쓰기(POST 결제·예약)에 적용.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const req = ctx.switchToHttp().getRequest();
    const key: string | undefined = req.headers['idempotency-key'];
    if (!key) return next.handle();

    const scope = `${req.method}:${req.route?.path ?? req.url}`;

    return of(null).pipe(
      mergeMap(async () => {
        const existing = await this.prisma.idempotencyKey.findUnique({
          where: { key },
        });
        return existing;
      }),
      mergeMap((existing) => {
        if (existing) {
          // 저장된 응답 그대로 반환
          return of(existing.response);
        }
        return next.handle().pipe(
          tap(async (body) => {
            await this.prisma.idempotencyKey
              .create({
                data: { key, scope, status: 200, response: body ?? {} },
              })
              .catch(() => undefined); // 동시 중복은 무시(유니크 충돌)
          }),
        );
      }),
    );
  }
}
