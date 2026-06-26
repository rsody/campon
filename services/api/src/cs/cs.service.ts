import { Injectable, NotFoundException } from '@nestjs/common';
import { CSStatus, CS_TRANSITIONS } from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { assertTransition } from '../common/transition';

/** CS 티켓(운영어드민 §5.7). AI 분류/요약은 TODO([[CS_AI음성봇]]). */
@Injectable()
export class CSService {
  constructor(private readonly prisma: PrismaService) {}

  create(data: { memberId?: string; reservationId?: string; channel?: string; category?: string; priority?: string; summary?: string }) {
    return this.prisma.cSTicket.create({
      data: {
        memberId: data.memberId,
        reservationId: data.reservationId,
        channel: data.channel ?? 'system',
        category: data.category,
        priority: data.priority ?? 'normal',
        summary: data.summary,
        status: CSStatus.NEW,
      },
    });
  }

  async setStatus(id: string, to: CSStatus) {
    const t = await this.prisma.cSTicket.findUnique({ where: { id } });
    if (!t) throw new NotFoundException('티켓 없음');
    assertTransition(CS_TRANSITIONS, t.status as CSStatus, to, 'CS');
    return this.prisma.cSTicket.update({
      where: { id },
      data: { status: to, resolvedAt: to === CSStatus.RESOLVED ? new Date() : t.resolvedAt },
    });
  }

  list(status?: string) {
    return this.prisma.cSTicket.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }
}
