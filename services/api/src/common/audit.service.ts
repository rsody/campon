import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** 감사 로그(ARCH §9, 운영어드민 §9): 누가/언제/무엇을 변경했는지 기록. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    actorType: string;
    actorId?: string | null;
    action: string;
    entity?: string;
    entityId?: string;
    before?: any;
    after?: any;
  }) {
    await this.prisma.auditLog.create({
      data: {
        actorType: params.actorType,
        actorId: params.actorId ?? null,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        before: params.before ?? undefined,
        after: params.after ?? undefined,
      },
    });
  }
}
