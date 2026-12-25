import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayUnique, IsArray, IsIn, IsInt, IsNumber, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class MediaDto {
  @IsIn(['IMAGE', 'PANORAMA', 'VIDEO']) kind: 'IMAGE' | 'PANORAMA' | 'VIDEO';
  // Chỉ nhận https hoặc file demo đi kèm web, tránh các giao thức nguy hiểm như javascript:
  @IsString() @MaxLength(1000) @Matches(/^(https:\/\/[^\s"'<>]+|\/demo\/[\w.-]+)$/, { message: 'Đường dẫn ảnh hoặc video phải bắt đầu bằng https://' }) url: string;
  @IsOptional() @IsString() @MaxLength(200) caption?: string;
}

export class PropertyDto {
  @IsString() @Length(5, 120) title: string;
  @IsString() @Length(20, 5000) description: string;
  @IsIn(['HOMESTAY', 'VILLA']) type: 'HOMESTAY' | 'VILLA';
  @IsString() @Length(5, 200) address: string;
  @IsString() @Length(2, 60) city: string;
  @IsNumber() @Min(-90) @Max(90) latitude: number;
  @IsNumber() @Min(-180) @Max(180) longitude: number;
  @IsInt() @Min(1) @Max(30) bedrooms: number;
  @IsInt() @Min(1) @Max(60) beds: number;
  @IsInt() @Min(1) @Max(30) bathrooms: number;
  @IsInt() @Min(1) @Max(60) maxGuests: number;
  @IsInt() @Min(10) @Max(10000) areaM2: number;
  @IsInt() @Min(50_000) @Max(30_000_000) basePrice: number;
  @IsOptional() @IsInt() @Min(50_000) @Max(30_000_000) weekendPrice?: number | null;
  @IsInt() @Min(0) @Max(5_000_000) cleaningFee: number;
  @IsInt() @Min(10) @Max(100) depositPercent: number;
  @IsArray() @ArrayUnique() @ArrayMaxSize(50) @IsString({ each: true }) amenities: string[];
  @IsArray() @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => MediaDto) media: MediaDto[];
}
export class UpdatePropertyDto extends PartialType(PropertyDto, { skipNullProperties: false }) {}

export class StatusDto {
  @IsIn(['APPROVED', 'REJECTED', 'HIDDEN']) status: 'APPROVED' | 'REJECTED' | 'HIDDEN';
}
export class BlockDto {
  @IsString() startDate: string;
  @IsString() endDate: string;
  @IsOptional() @IsString() @MaxLength(200) note?: string;
}
