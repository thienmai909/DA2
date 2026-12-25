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
  // Tên tệp là mã ngẫu nhiên và nội dung không đổi, nên trình duyệt được giữ bản đã tải
  (app as NestExpressApplication).useStaticAssets(env.uploadDir, { prefix: '/api/uploads/', index: false, immutable: true, maxAge: '365d', dotfiles: 'ignore' });
  app.enableShutdownHooks();
  return app;
}
