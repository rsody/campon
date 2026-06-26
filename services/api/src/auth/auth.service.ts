import {
  Injectable,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { Role } from '@campon/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuthPrincipal } from '../common/decorators';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private sign(principal: AuthPrincipal) {
    const payload = {
      sub: principal.sub,
      kind: principal.kind,
      role: principal.role,
      tenantId: principal.tenantId ?? null,
      email: principal.email,
    };
    const access = this.jwt.sign(payload, {
      secret: process.env.JWT_ACCESS_SECRET,
      expiresIn: Number(process.env.JWT_ACCESS_TTL || 900),
    });
    const refresh = this.jwt.sign(
      { sub: principal.sub, kind: principal.kind },
      {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: Number(process.env.JWT_REFRESH_TTL || 1209600),
      },
    );
    return { accessToken: access, refreshToken: refresh, role: principal.role };
  }

  async register(email: string, password: string, phone?: string) {
    const exists = await this.prisma.member.findUnique({ where: { email } });
    if (exists) throw new ConflictException('이미 가입된 이메일입니다');
    const passwordHash = await bcrypt.hash(password, 10);
    const member = await this.prisma.member.create({
      data: { email, phone, passwordHash, profile: { create: {} } },
    });
    return this.sign({
      sub: member.id,
      kind: 'member',
      role: Role.CUSTOMER,
      email,
    });
  }

  async login(email: string, password: string) {
    // 회원 우선, 없으면 스태프/오너 계정
    const member = await this.prisma.member.findUnique({ where: { email } });
    if (member && (await bcrypt.compare(password, member.passwordHash))) {
      return this.sign({
        sub: member.id,
        kind: 'member',
        role: Role.CUSTOMER,
        email,
      });
    }
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user && user.active && (await bcrypt.compare(password, user.passwordHash))) {
      return this.sign({
        sub: user.id,
        kind: 'user',
        role: user.role as Role,
        tenantId: user.tenantId,
        email,
      });
    }
    throw new UnauthorizedException('이메일 또는 비밀번호가 올바르지 않습니다');
  }

  async refresh(refreshToken: string) {
    let decoded: any;
    try {
      decoded = this.jwt.verify(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET,
      });
    } catch {
      throw new UnauthorizedException('유효하지 않은 refresh 토큰');
    }
    if (decoded.kind === 'member') {
      const m = await this.prisma.member.findUnique({ where: { id: decoded.sub } });
      if (!m) throw new UnauthorizedException();
      return this.sign({ sub: m.id, kind: 'member', role: Role.CUSTOMER, email: m.email });
    }
    const u = await this.prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!u || !u.active) throw new UnauthorizedException();
    return this.sign({
      sub: u.id,
      kind: 'user',
      role: u.role as Role,
      tenantId: u.tenantId,
      email: u.email,
    });
  }

  async me(principal: AuthPrincipal) {
    if (principal.kind === 'member') {
      const m = await this.prisma.member.findUnique({
        where: { id: principal.sub },
        include: { profile: true },
      });
      return { kind: 'member', role: principal.role, ...m, passwordHash: undefined };
    }
    const u = await this.prisma.user.findUnique({ where: { id: principal.sub } });
    return { kind: 'user', ...u, passwordHash: undefined };
  }
}
