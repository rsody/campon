import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * 알림 발송(mock). 실제 채널(push→SMS→email 폴백, ARCH §4.5)은 TODO.
 * 본 세션에서는 DB에 기록하고 즉시 sent 처리한다.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async send(params: {
    recipientType: 'MEMBER' | 'OWNER';
    recipientId: string;
    type: string;
    channel?: string;
    payload?: any;
  }) {
    // TODO(GROWTH/CS): 실제 알리고/Twilio/Kakao 연동. 현재는 mock 기록.
    return this.prisma.notification.create({
      data: {
        recipientType: params.recipientType,
        recipientId: params.recipientId,
        type: params.type,
        channel: params.channel ?? 'mock',
        status: 'sent',
        payload: params.payload ?? undefined,
        sentAt: new Date(),
      },
    });
  }

  list(recipientId?: string) {
    return this.prisma.notification.findMany({
      where: recipientId ? { recipientId } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
}
