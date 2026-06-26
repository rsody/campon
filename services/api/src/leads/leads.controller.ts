import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString } from 'class-validator';
import { LeadsService } from './leads.service';
import { Public } from '../common/decorators';

class ApplicationDto {
  @IsString() name: string;
  @IsString() phone: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsString() region?: string;
  @IsOptional() @IsString() preferredDow?: string;
  @IsOptional() @IsString() equipmentStatus?: string;
  @IsOptional() @IsString() experience?: string;
  @IsOptional() @IsInt() familySize?: number;
  @IsOptional() @IsString() budget?: string;
  @IsOptional() @IsString() influencerCode?: string;
}

@ApiTags('applications')
@Controller()
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  /** 사전신청(공개). 폼 제출 → 리드 생성 + 자동응답. */
  @Public()
  @Post('applications')
  apply(@Body() dto: ApplicationDto) {
    return this.leads.create(dto);
  }
}
