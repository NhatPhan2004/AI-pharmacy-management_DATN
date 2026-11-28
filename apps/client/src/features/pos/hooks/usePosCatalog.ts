import { useState, useEffect, useMemo, useCallback } from "react";
import { apiClient } from "../../inventory/api/inventory.api";
import { IPosProductOption } from "../types/pos.types";

interface OverviewPayload {
  items?: IPosProductOption[];
  data?: { items?: IPosProductOption[] } | IPosProductOption[];
}

const extractProducts = (raw: OverviewPayload): IPosProductOption[] => {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.items)) return raw.items;
  if (Array.isArray(raw?.data)) return raw.data;
  if (raw?.data && !Array.isArray(raw.data) && Array.isArray(raw.data.items)) {
    return raw.data.items;
  }
  return [];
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
