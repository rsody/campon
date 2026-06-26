import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { OrdersService } from './orders.service';
import { CurrentUser, AuthPrincipal } from '../common/decorators';

class CreateOrderDto {
  @IsString() setCode: string;
  @IsOptional() @IsInt() @Min(1) qty?: number;
}

@ApiTags('orders')
@ApiBearerAuth()
@Controller()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post('orders')
  create(@CurrentUser() user: AuthPrincipal, @Body() dto: CreateOrderDto) {
    return this.orders.create(user.sub, dto.setCode, dto.qty ?? 1);
  }

  @Get('me/orders')
  mine(@CurrentUser() user: AuthPrincipal) {
    return this.orders.listForMember(user.sub);
  }
}
