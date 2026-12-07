export interface IPosUnitOption {
  id: string;
  unitName: string;
  conversionToBase: number;
  sellingPrice: number;
  isBaseUnit: boolean;
}

export interface IPosProductOption {
  id: string;
  sku: string;
  name: string;
  activeIngredient?: string | null;
  usageInstructions?: string | null;
  isPrescription?: boolean;
  totalBaseStock: number;
  nearestBatchNumber?: string | null;
  nearestExpiryDate?: string | Date | null;
  units: IPosUnitOption[];
}

export interface IPosCartLine {
  lineKey: string;
  product: IPosProductOption;
  unitId: string;
  quantity: number;
}

export interface IPrescriptionForm {
  prescriptionCode: string;
  clinicOrDoctor: string;
  verifiedByPharmacist: boolean;
}

export interface RawUnit {
  id?: string;
  unitId?: string;
  unitName?: string;
  name?: string;
  conversionToBase?: number | string;
  conversionRate?: number | string;
  sellingPrice?: number | string;
  price?: number | string;
  isBaseUnit?: boolean;
}

export interface RawProduct extends Partial<Omit<IPosProductOption, "units">> {
  id?: string;
  totalQuantityBase?: number | string;
  totalStock?: number | string;
  baseStock?: number | string;
  stock?: number | string;
  availableStock?: number | string;
  units?: RawUnit[];
}

export interface OverviewPayload {
  items?: RawProduct[];
  data?: { items?: RawProduct[] } | RawProduct[];
}
