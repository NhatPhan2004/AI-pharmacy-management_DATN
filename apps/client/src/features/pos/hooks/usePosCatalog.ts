import { useState, useEffect, useMemo, useCallback } from "react";
import { apiClient } from "../../inventory/api/inventory.api";
import { IPosProductOption, IPosUnitOption } from "../types/pos.types";
import { RawProduct, OverviewPayload } from "../types/pos.types";

interface RawBatchLike {
  quantityRemaining?: number | string;
  remainingQuantity?: number | string;
  expiryDate?: string;
}

interface ExtendedRawProduct extends RawProduct {
  remainingBaseQuantity?: number | string;
  availableQuantity?: number | string;
  batches?: RawBatchLike[];
}

const toSafeNumber = (val: unknown, fallback = 0): number => {
  if (typeof val === "number") {
    return Number.isFinite(val) ? val : fallback;
  }
  if (typeof val === "string") {
    const cleaned = val.replaceAll(",", "").trim();
    if (!cleaned) return fallback;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
};

const sumValidBatchesStock = (batches?: RawBatchLike[]): number => {
  if (!Array.isArray(batches) || batches.length === 0) return 0;
  const todayMs = new Date().setHours(0, 0, 0, 0);

  return batches.reduce((sum, b) => {
    const qty = toSafeNumber(b.quantityRemaining ?? b.remainingQuantity, 0);
    if (qty <= 0) return sum;
    if (b.expiryDate) {
      const expMs = new Date(b.expiryDate).getTime();
      if (Number.isFinite(expMs) && expMs <= todayMs) return sum;
    }
    return sum + qty;
  }, 0);
};

const normalizeProduct = (
  raw: ExtendedRawProduct,
  index: number,
): IPosProductOption => {
  const prodId = String(raw.id || `prod-${index}`);
  const rawUnits = Array.isArray(raw.units) ? raw.units : [];

  const normalizedUnits: IPosUnitOption[] =
    rawUnits.length > 0
      ? rawUnits.map((u, uIdx) => ({
          id: String(u.id || u.unitId || `${prodId}-unit-${uIdx}`),
          unitName: String(u.unitName || u.name || "Đơn vị"),
          conversionToBase: Math.max(
            1,
            Math.floor(toSafeNumber(u.conversionToBase ?? u.conversionRate, 1)),
          ),
          sellingPrice: Math.max(0, toSafeNumber(u.sellingPrice ?? u.price, 0)),
          isBaseUnit: Boolean(u.isBaseUnit),
        }))
      : [
          {
            id: `${prodId}-default-unit`,
            unitName: "Đơn vị",
            conversionToBase: 1,
            sellingPrice: 0,
            isBaseUnit: true,
          },
        ];

  const directStock =
    raw.totalQuantityBase ??
    raw.totalBaseStock ??
    raw.totalStock ??
    raw.baseStock ??
    raw.availableStock ??
    raw.stock;

  const fallbackBatchStock = sumValidBatchesStock(raw.batches);
  const resolvedStock = Math.max(
    0,
    Math.floor(
      directStock !== undefined && directStock !== null
        ? toSafeNumber(directStock, 0)
        : fallbackBatchStock,
    ),
  );

  return {
    id: prodId,
    sku: String(raw.sku || ""),
    name: String(raw.name || "Sản phẩm"),
    activeIngredient: raw.activeIngredient ?? null,
    usageInstructions: raw.usageInstructions ?? null,
    isPrescription:
      typeof raw.isPrescription === "boolean" ? raw.isPrescription : undefined,
    totalBaseStock: resolvedStock,
    nearestBatchNumber: raw.nearestBatchNumber ?? null,
    nearestExpiryDate: raw.nearestExpiryDate ?? null,
    units: normalizedUnits,
  };
};

const extractProducts = (raw: OverviewPayload): IPosProductOption[] => {
  let list: ExtendedRawProduct[] = [];
  if (Array.isArray(raw)) {
    list = raw;
  } else if (Array.isArray(raw?.items)) {
    list = raw.items;
  } else if (Array.isArray(raw?.data)) {
    list = raw.data;
  } else if (
    raw?.data &&
    !Array.isArray(raw.data) &&
    Array.isArray(raw.data.items)
  ) {
    list = raw.data.items;
  }
  return list.map((item, idx) => normalizeProduct(item, idx));
};

export function usePosCatalog() {
  const [products, setProducts] = useState<IPosProductOption[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<OverviewPayload>("/products/overview");
      setProducts(extractProducts(res.data));
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiClient
      .get<OverviewPayload>("/products/overview")
      .then((res) => {
        if (active) {
          setProducts(extractProducts(res.data));
        }
      })
      .catch(() => {
        if (active) {
          setProducts([]);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const kw = searchTerm.trim().toLowerCase();
    if (!kw) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(kw) ||
        p.sku.toLowerCase().includes(kw) ||
        (p.activeIngredient && p.activeIngredient.toLowerCase().includes(kw)),
    );
  }, [products, searchTerm]);

  return {
    products: filteredProducts,
    searchTerm,
    setSearchTerm,
    loading,
    refetchCatalog: fetchCatalog,
  };
}
