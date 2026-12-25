import { type ArgumentsHost, BadRequestException, Body, Catch, Controller, type ExceptionFilter, PayloadTooLargeException, Post, UploadedFile, UseFilters, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { Roles } from '../auth/auth.guard.js';
import { env } from '../common/env.js';

/** Tệp multer giữ trong bộ nhớ */
export interface Upload { buffer: Buffer; originalname: string; size: number }

const MB = 1024 * 1024;
export const IMAGE_LIMIT = 20 * MB;

@Catch(PayloadTooLargeException)
export class TooLargeFilter implements ExceptionFilter {
  catch(_: unknown, host: ArgumentsHost) { host.switchToHttp().getResponse<Response>().status(413).json({ statusCode: 413, message: 'Tệp quá lớn. Ảnh tối đa 20 MB, tệp Excel tối đa 5 MB.' }); }
}
/** Nhận đúng một tệp trong trường "file", giữ trong bộ nhớ, không ghi ra đĩa trước khi kiểm tra. */
export const OneFile = (limit: number) => FileInterceptor('file', { limits: { fileSize: limit, files: 1, fields: 10 } });

/** Nhận biết theo nội dung tệp, không tin phần mở rộng hay loại tệp do trình duyệt khai. */
function kindOf(b: Buffer) {
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
  if (b.subarray(0, 4).toString('latin1') === '\x89PNG') return 'png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (b.subarray(4, 8).toString('latin1') !== 'ftyp') return null;
  return /^avi[fs]/.test(b.subarray(8, 12).toString('latin1')) ? 'avif' : 'heic';
}

@Controller('uploads')
export class UploadsController {
  /** Ảnh được mã hóa lại thành WebP: thu nhỏ, xoay đúng chiều, bỏ thông tin ẩn như vị trí chụp, và loại mọi thứ không phải ảnh. */
  @Roles('HOST', 'ADMIN') @Throttle({ default: { limit: 120, ttl: 60_000 } }) @Post() @UseInterceptors(OneFile(IMAGE_LIMIT)) @UseFilters(TooLargeFilter)
  async upload(@UploadedFile() file: Upload | undefined, @Body('kind') kind?: string) {
    if (!file?.size) throw new BadRequestException('Chưa chọn ảnh');
    const type = kindOf(file.buffer);
    if (type === 'heic') throw new BadRequestException('Ảnh HEIC của iPhone chưa đọc được. Trên iPhone, vào Cài đặt, Camera, Định dạng, chọn Tương thích nhất; hoặc gửi ảnh qua Zalo hay email để máy đổi sang JPG.');
    if (!type) throw new BadRequestException('Tệp này không phải ảnh JPG, PNG, WebP hoặc AVIF');
    const wide = kind === 'PANORAMA';
    const name = `${randomUUID()}.webp`;
    await mkdir(env.uploadDir, { recursive: true });
    try {
      const { width, height } = await sharp(file.buffer, { limitInputPixels: 200_000_000 }).rotate()
        .resize({ width: wide ? 6000 : 2000, height: wide ? 3000 : 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(join(env.uploadDir, name));
      const ratio = width / height;
      const note = wide && (ratio < 1.9 || ratio > 2.1) ? 'Ảnh 360 phải rộng gấp đôi chiều cao. Ảnh này không đúng tỷ lệ nên sẽ bị méo.' : !wide && width < 900 && height < 900 ? `Ảnh nhỏ (${width} x ${height}), xem trên màn hình lớn sẽ mờ` : '';
      return { url: `/api/uploads/${name}`, width, height, note };
    } catch {
      throw new BadRequestException('Không đọc được ảnh này, có thể tệp bị hỏng. Hãy mở ảnh, lưu lại dưới dạng JPG rồi thử lại.');
    }
  }
}
