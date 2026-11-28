import React from "react";
import { IPosProductOption } from "../types/pos.types";
import styles from "../PosPage.module.scss";
import { RefreshCw } from "lucide-react";

interface PosProductSearchProps {
  products: IPosProductOption[];
  searchTerm: string;
  loading: boolean;
  onSearchChange: (val: string) => void;
  onRefresh: () => void;
  onSelectProduct: (product: IPosProductOption) => void;
}

export const PosProductSearch: React.FC<PosProductSearchProps> = ({
  products,
  searchTerm,
  loading,
  onSearchChange,
  onRefresh,
  onSelectProduct,
}) => {
  return (
    <section className={styles.catalogPanel}>
      <h2 className={styles.panelTitle}>
        Bán hàng tại quầy (POS - Tự động trừ FEFO)
      </h2>

      <div className={styles.searchBox}>
        <input
          type="text"
          placeholder="Tìm tên thuốc, hoạt chất hoặc quét mã vạch SKU..."
          value={searchTerm}
          onChange={(e) => onSearchChange(e.target.value)}
          autoFocus
        />
        <button type="button" onClick={onRefresh} className={styles.refreshBtn}>
          <RefreshCw size={15} /> Làm mới
        </button>
      </div>

      {loading ? (
        <div className={styles.emptyCart}>
          Đang tải danh mục thuốc & tồn kho FEFO...
        </div>
      ) : products.length === 0 ? (
        <div className={styles.emptyCart}>Không tìm thấy sản phẩm phù hợp.</div>
      ) : (
        <div className={styles.productGrid}>
          {products.map((product) => {
            const baseUnit =
              product.units.find((u) => u.isBaseUnit) || product.units[0];
            const isOut = product.totalBaseStock <= 0;

            return (
              <div
                key={product.id}
                className={`${styles.productCard} ${isOut ? styles.outOfStock : ""}`}
                onClick={() => {
                  if (!isOut) onSelectProduct(product);
                }}
              >
                <div>
                  <span className={styles.skuTag}>{product.sku}</span>
                  <div className={styles.productName}>{product.name}</div>
                  {product.activeIngredient && (
                    <div className={styles.activeIngredient}>
                      {product.activeIngredient}
                    </div>
                  )}
                </div>

                {product.nearestBatchNumber &&
                  product.nearestExpiryDate &&
                  !isOut && (
                    <div className={styles.fefoInfo}>
                      FEFO: Lô <strong>{product.nearestBatchNumber}</strong> •
                      HSD{" "}
                      {new Date(product.nearestExpiryDate).toLocaleDateString(
                        "vi-VN",
                      )}
                    </div>
                  )}

                <div className={styles.cardFooter}>
                  <span className={styles.priceText}>
                    {Number(baseUnit?.sellingPrice ?? 0).toLocaleString(
                      "vi-VN",
                    )}{" "}
                    đ / {baseUnit?.unitName ?? "ĐV"}
                  </span>
                  <span className={styles.stockText}>
                    Tồn: <strong>{product.totalBaseStock}</strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
