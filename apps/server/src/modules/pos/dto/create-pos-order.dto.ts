import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaymentMethod } from '@pharmacy/shared';

export class PosCartItemDto {
  @IsUUID()
  @IsNotEmpty()
  productId: string;

  @IsUUID()
  @IsNotEmpty()
  unitId: string;

  @IsNumber()
  @Min(1)
  quantity: number;
}

export class PrescriptionInfoDto {
  @IsOptional()
  @IsString()
  prescriptionCode?: string;

  @IsOptional()
  @IsString()
  clinicOrDoctor?: string;

  @IsBoolean()
  verifiedByPharmacist: boolean;

  @IsOptional()
  @IsString()
  verifiedNote?: string;
}

export class CreatePosOrderDto {
  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsString()
  customerPhone?: string;

  @IsEnum(PaymentMethod)
  paymentMethod: PaymentMethod;

  @IsNumber()
  @Min(0)
  amountPaid: number;

  @IsOptional()
  @IsString()
  note?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PosCartItemDto)
  items: PosCartItemDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => PrescriptionInfoDto)
  prescriptionInfo?: PrescriptionInfoDto;
}
