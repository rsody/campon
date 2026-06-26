import { Injectable, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Role } from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';

/** 스태프/오너 계정 관리(운영어드민 §5.9 설정·RBAC). */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: { email: string; password: string; role: Role; name?: string; tenantId?: string }) {
    const exists = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (exists) throw new ConflictException('이미 존재하는 계정');
    const passwordHash = await bcrypt.hash(data.password, 10);
    const u = await this.prisma.user.create({
      data: { email: data.email, passwordHash, role: data.role, name: data.name, tenantId: data.tenantId },
    });
    return { ...u, passwordHash: undefined };
  }

  async list() {
    const users = await this.prisma.user.findMany({ orderBy: { createdAt: 'asc' } });
    return users.map((u) => ({ ...u, passwordHash: undefined }));
  }
}
