import { type INestApplication, ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { env } from './common/env.js';

/** Cấu hình dùng chung cho máy chủ thật và kiểm thử. */
export function configure(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: env.webOrigin, credentials: true });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  // Web chuyển tiếp /api qua localhost, chỉ tin địa chỉ IP do proxy nội bộ gửi
  (app as NestExpressApplication).set('trust proxy', 'loopback');
  app.enableShutdownHooks();
  return app;
}
