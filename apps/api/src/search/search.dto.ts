import { ArrayMaxSize, ArrayUnique, IsArray, IsIn, IsInt, IsNumber, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

/** Được bỏ trống, nhưng không nhận null như @IsOptional. */
const Optional = () => ValidateIf((_, value) => value !== undefined);

export const GROUP_TYPES = ['family', 'friends', 'couple', 'company'] as const;
export const PURPOSES = ['relax', 'party', 'work', 'explore'] as const;
export const SORTS = ['match', 'price', 'distance', 'rating'] as const;

/** Nhu cầu của khách: đầu vào cho hệ cơ sở tri thức. */
export class NeedsDto {
  @Optional() @IsIn(GROUP_TYPES) groupType?: (typeof GROUP_TYPES)[number];
  @Optional() @IsIn(PURPOSES) purpose?: (typeof PURPOSES)[number];
  @Optional() @IsInt() @Min(1) @Max(60) guests?: number;
  @Optional() @IsInt() @Min(0) @Max(60) children?: number;
  @Optional() @IsInt() @Min(0) @Max(60) elderly?: number;
  @Optional() @IsString() checkIn?: string;
  @Optional() @IsString() checkOut?: string;
  @Optional() @IsString() @MaxLength(60) city?: string;
  @Optional() @IsNumber() @Min(-90) @Max(90) latitude?: number;
  @Optional() @IsNumber() @Min(-180) @Max(180) longitude?: number;
  @Optional() @IsNumber() @Min(0.5) @Max(500) radiusKm?: number;
  @Optional() @IsInt() @Min(0) minPrice?: number;
  @Optional() @IsInt() @Min(0) maxPrice?: number;
  @Optional() @IsInt() @Min(1) @Max(30) minBedrooms?: number;
  @Optional() @IsIn(['HOMESTAY', 'VILLA']) propertyType?: 'HOMESTAY' | 'VILLA';
  @Optional() @IsArray() @ArrayUnique() @ArrayMaxSize(30) @IsString({ each: true }) amenities?: string[];
}
export class SearchDto extends NeedsDto {
  @Optional() @IsIn(SORTS) sort?: (typeof SORTS)[number];
  @Optional() @IsInt() @Min(1) @Max(1000) page?: number;
}
