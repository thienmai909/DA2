import { applyDecorators } from '@nestjs/common';
import { PartialType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min, ValidateNested, type ValidationArguments, ValidateBy } from 'class-validator';
import { readMapUrl } from './map-url.js';

/** Giới hạn của từng thông tin, dùng chung cho kiểm tra đầu vào, tệp mẫu và tài liệu. */
export const LIMITS = {
  title: { label: 'Tên căn', min: 5, max: 120 },
  description: { label: 'Mô tả', min: 20, max: 5000 },
  address: { label: 'Địa chỉ', min: 5, max: 200 },
  city: { label: 'Thành phố', min: 2, max: 60 },
  mapUrl: { label: 'Liên kết Google Maps', min: 0, max: 2000 },
  bedrooms: { label: 'Phòng ngủ', min: 1, max: 30 },
  beds: { label: 'Số giường', min: 1, max: 60 },
  bathrooms: { label: 'Phòng tắm', min: 1, max: 30 },
  maxGuests: { label: 'Số khách tối đa', min: 1, max: 60 },
  areaM2: { label: 'Diện tích (m²)', min: 10, max: 10_000 },
  basePrice: { label: 'Giá ngày thường', min: 50_000, max: 30_000_000 },
  weekendPrice: { label: 'Giá cuối tuần', min: 50_000, max: 30_000_000 },
  cleaningFee: { label: 'Phí dọn dẹp', min: 0, max: 5_000_000 },
  depositPercent: { label: 'Tiền cọc (%)', min: 10, max: 100 },
} as const;
const vn = (n: number) => n.toLocaleString('vi-VN');

const Text = (key: 'title' | 'description' | 'address' | 'city') => {
  const { label, min, max } = LIMITS[key];
  const message = `${label}: cần từ ${min} đến ${vn(max)} ký tự`;
  return applyDecorators(Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.normalize('NFC').trim() : value)), IsString({ message }), Length(min, max, { message }));
};
const Whole = (key: Exclude<keyof typeof LIMITS, 'title' | 'description' | 'address' | 'city' | 'mapUrl'>) => {
  const { label, min, max } = LIMITS[key];
  const message = `${label}: cần số nguyên từ ${vn(min)} đến ${vn(max)}`;
  return applyDecorators(IsInt({ message }), Min(min, { message }), Max(max, { message }));
};
const Degree = (label: string, max: number) => {
  const message = `${label}: cần số từ -${max} đến ${max}`;
  return applyDecorators(IsNumber({}, { message }), Min(-max, { message }), Max(max, { message }));
};

/** Để trống thì thành null, đúng thì đưa về một cách viết, sai thì giữ nguyên để báo lỗi */
const MapUrl = () => {
  const { label, max } = LIMITS.mapUrl;
  const wrong = (v: unknown) => { if (typeof v !== 'string' || v.length > max) return 'không hợp lệ'; const r = readMapUrl(v); return 'error' in r ? r.error : ''; };
  return applyDecorators(
    Transform(({ value }: { value: unknown }) => { if (typeof value !== 'string') return value; if (!value.trim()) return null; const r = readMapUrl(value); return 'url' in r ? r.url : value; }),
    ValidateBy({ name: 'mapUrl', validator: { validate: (v) => !wrong(v), defaultMessage: (a?: ValidationArguments) => `${label}: ${wrong(a?.value)}` } }),
  );
};

export class MediaDto {
  @IsIn(['IMAGE', 'PANORAMA', 'VIDEO']) kind: 'IMAGE' | 'PANORAMA' | 'VIDEO';
  // Chỉ nhận https, ảnh đã tải lên máy chủ này, hoặc file demo đi kèm web. Tránh các giao thức nguy hiểm như javascript:
  @IsString() @MaxLength(1000) @Matches(/^(https:\/\/[^\s"'<>]+|\/demo\/[\w.-]+|\/api\/uploads\/[\da-f-]{36}\.webp)$/, { message: 'Đường dẫn ảnh hoặc video phải bắt đầu bằng https://' }) url: string;
  @IsOptional() @IsString() @MaxLength(200, { message: 'Chú thích ảnh tối đa 200 ký tự' }) caption?: string;
}

export class PropertyDto {
  @Text('title') title: string;
  @Text('description') description: string;
  @IsIn(['HOMESTAY', 'VILLA'], { message: 'Loại nhà: chọn Homestay hoặc Villa' }) type: 'HOMESTAY' | 'VILLA';
  @Text('address') address: string;
  @Text('city') city: string;
  @Degree('Vĩ độ', 90) latitude: number;
  @Degree('Kinh độ', 180) longitude: number;
  @IsOptional() @MapUrl() mapUrl?: string | null;
  @Whole('bedrooms') bedrooms: number;
  @Whole('beds') beds: number;
  @Whole('bathrooms') bathrooms: number;
  @Whole('maxGuests') maxGuests: number;
  @IsOptional() @Whole('areaM2') areaM2?: number | null;
  @Whole('basePrice') basePrice: number;
  @IsOptional() @Whole('weekendPrice') weekendPrice?: number | null;
  @Whole('cleaningFee') cleaningFee: number;
  @Whole('depositPercent') depositPercent: number;
  @IsArray() @ArrayUnique({ message: 'Tiện ích bị lặp' }) @ArrayMaxSize(50) @IsString({ each: true }) amenities: string[];
  @IsArray() @ArrayMaxSize(40, { message: 'Tối đa 40 ảnh và video mỗi căn' }) @ValidateNested({ each: true }) @Type(() => MediaDto) media: MediaDto[];
}
export class UpdatePropertyDto extends PartialType(PropertyDto, { skipNullProperties: false }) {}

export class StatusDto {
  @IsIn(['APPROVED', 'REJECTED', 'HIDDEN']) status: 'APPROVED' | 'REJECTED' | 'HIDDEN';
}
export class BulkDto {
  @IsArray() @ArrayMinSize(1, { message: 'Chưa chọn căn nào' }) @ArrayMaxSize(200, { message: 'Mỗi lần tối đa 200 căn' }) @ArrayUnique() @IsUUID(undefined, { each: true }) ids: string[];
  @IsIn(['APPROVED', 'REJECTED', 'HIDDEN', 'DELETE']) action: 'APPROVED' | 'REJECTED' | 'HIDDEN' | 'DELETE';
}
export class BlockDto {
  @IsString() startDate: string;
  @IsString() endDate: string;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}
export class PointDto { @IsString() @MaxLength(2000) text: string; }
