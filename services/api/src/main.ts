import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false }),
  );

  const config = new DocumentBuilder()
    .setTitle('campon Core API')
    .setDescription('campon 캠핑 커머스+예약 플랫폼 — 계약 우선(OpenAPI). SSOT: docs/하네스/ARCH_백엔드_시스템.md')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/v1/docs', app, doc);

  const port = Number(process.env.API_PORT || 8100);
  await app.listen(port, '0.0.0.0');
  new Logger('bootstrap').log(`campon API on :${port} (docs: /api/v1/docs)`);
}
bootstrap();
