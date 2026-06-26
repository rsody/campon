import { Controller, Get, Param, Query, NotFoundException } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import { Public } from '../common/decorators';
import { addDays } from '../common/dates';

/** 소비자 읽기 전용 카탈로그: 세트·캠핑장·가용성. 외부 API는 캐시/DB만(ARCH §4.3). */
@ApiTags('catalog')
@Controller()
export class CatalogController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
  ) {}

  @Public()
  @Get('sets')
  sets() {
    return this.prisma.productSet.findMany({ orderBy: { priceKrw: 'asc' } });
  }

  @Public()
  @Get('campgrounds')
  campgrounds(@Query('region') region?: string) {
    return this.prisma.campground.findMany({
      where: { active: true, ...(region ? { region } : {}) },
      include: { sites: true },
      orderBy: { name: 'asc' },
    });
  }

  @Public()
  @Get('campgrounds/:id')
  async campground(@Param('id') id: string) {
    const cg = await this.prisma.campground.findUnique({
      where: { id },
      include: { sites: true },
    });
    if (!cg) throw new NotFoundException('캠핑장을 찾을 수 없습니다');
    return cg;
  }

  @Public()
  @Get('availability')
  async avail(
    @Query('siteId') siteId: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const start = from ? new Date(from) : new Date();
    const end = to ? new Date(to) : addDays(start, 30);
    return this.availability.calendar(siteId, start, end);
  }
}
