import { IsBoolean, IsIn, IsInt, IsNumber, IsObject, IsString, Max, Min, ValidateIf } from 'class-validator';
import { type Sort, SORTS } from './criteria.js';

/** Được bỏ trống, nhưng không nhận null như @IsOptional. */
const Optional = () => ValidateIf((_, value) => value !== undefined);

export class NeedsDto {
  /** Các tiêu chí khai báo trong criteria.ts, được kiểm tra bởi parseCriteria */
  @Optional() @IsObject() criteria?: Record<string, unknown>;
  @Optional() @IsString() checkIn?: string;
  @Optional() @IsString() checkOut?: string;
  @Optional() @IsNumber() @Min(-90) @Max(90) latitude?: number;
  @Optional() @IsNumber() @Min(-180) @Max(180) longitude?: number;
}
export class SearchDto extends NeedsDto {
  @Optional() @IsIn(Object.keys(SORTS)) sort?: Sort;
  @Optional() @IsInt() @Min(1) @Max(1000) page?: number;
  /** true: trả thêm pins, vị trí của mọi căn khớp chứ không chỉ căn ở trang này */
  @Optional() @IsBoolean() map?: boolean;
  /** false: bỏ căn tài trợ, dùng cho các danh sách tự nhận là xếp hạng khách quan */
  @Optional() @IsBoolean() ads?: boolean;
}
