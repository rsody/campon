import { Injectable } from '@nestjs/common';
import { LeadStatus } from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

/** 리드/사전신청(운영어드민 §5.2). 폼 제출 → 리드 생성 + 자동응답(mock). */
@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async create(data: {
    name: string;
    phone: string;
    email?: string;
    region?: string;
    preferredDow?: string;
    equipmentStatus?: string;
    experience?: string;
    familySize?: number;
    budget?: string;
    influencerCode?: string;
  }) {
    const lead = await this.prisma.lead.create({ data: { ...data, status: LeadStatus.NEW } });
    // 자동응답(Auto #1, 더미데이터 리허설)
    await this.notifications.send({ recipientType: 'MEMBER', recipientId: lead.id, type: 'lead.autoreply' });
    return lead;
  }

  list(status?: string) {
    return this.prisma.lead.findMany({
      where: status ? { status } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  setStatus(id: string, status: LeadStatus) {
    return this.prisma.lead.update({ where: { id }, data: { status } });
  }
}
