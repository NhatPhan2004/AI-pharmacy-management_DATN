export interface IPosProductOption {
  id: string;
  sku: string;
  name: string;
  activeIngredient?: string;
  totalBaseStock: number;
  nearestBatchNumber?: string;
  nearestExpiryDate?: string;
  units: {
    id: string;
    unitName: string;
    conversionToBase: number;
    sellingPrice: number;
    isBaseUnit: boolean;
  }[];
}

export interface IPosCartLine {
  lineKey: string;
  product: IPosProductOption;
  unitId: string;
  quantity: number;
}
