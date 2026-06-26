import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** 커머스 세트 구매 주문(목표 1: 3단 세트 구매). */
@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(memberId: string, setCode: string, qty = 1) {
    const set = await this.prisma.productSet.findUnique({ where: { code: setCode } });
    if (!set) throw new BadRequestException('존재하지 않는 세트');
    return this.prisma.order.create({
      data: { memberId, setCode, qty, amountKrw: set.priceKrw * qty, status: 'pending' },
    });
  }

  listForMember(memberId: string) {
    return this.prisma.order.findMany({
      where: { memberId },
      include: { set: true, payment: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  list() {
    return this.prisma.order.findMany({ include: { set: true, payment: true, member: true }, orderBy: { createdAt: 'desc' } });
  }
}
