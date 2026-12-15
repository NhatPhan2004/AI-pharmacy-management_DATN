import React, { useState } from "react";
import { Download, Layers, PackageCheck } from "lucide-react";
import { useManagerDecisionData } from "../hooks/useManagerDecisionData";
import styles from "./ManagerReportsPage.module.scss";

export const ManagerReportsPage: React.FC = () => {
  const [tab, setTab] = useState<"FEFO" | "STOCK">("FEFO");
  const { loading, fefoAlerts, products } = useManagerDecisionData(3);

  const handleExportCsv = () => {
    const rows =
      tab === "FEFO"
        ? [
            ["So Lo", "San Pham", "SKU", "Ngay Con Lai", "Ton Kho", "Don Vi"],
            ...fefoAlerts.map((b) => [
              b.batchNumber,
              `"${b.productName}"`,
              b.sku,
              String(b.daysLeft),
              String(b.quantityRemaining),
              `"${b.unitName}"`,
            ]),
          ]
        : [
            ["SKU", "Ten San Pham", "Danh Muc", "Ton Kho", "Don Vi"],
            ...products.map((p) => [
              p.sku,
              `"${p.name}"`,
              `"${p.categoryName || ""}"`,
              String(p.totalBaseStock ?? 0),
              `"${p.baseUnitName || ""}"`,
            ]),
          ];

    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bao-cao-${tab.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Báo Cáo Lô FEFO & Tồn Kho Nhà Thuốc</h2>
          <p className={styles.subtitle}>
            Theo dõi hạn sử dụng lô hàng ưu tiên xuất trước và tổng hợp tồn kho
            theo danh mục
          </p>
        </div>

        <button
          type="button"
          className={styles.exportBtn}
          onClick={handleExportCsv}
        >
          <Download size={15} /> Xuất CSV
        </button>
      </div>

      <div className={styles.tabs}>
        <button
          type="button"
          className={tab === "FEFO" ? styles.active : ""}
          onClick={() => setTab("FEFO")}
        >
          <Layers size={15} /> Lô cận hạn FEFO ({fefoAlerts.length})
        </button>
        <button
          type="button"
          className={tab === "STOCK" ? styles.active : ""}
          onClick={() => setTab("STOCK")}
        >
          <PackageCheck size={15} /> Tồn kho danh mục ({products.length})
        </button>
      </div>

      <div className={styles.card}>
        {loading ? (
          <div className={styles.empty}>Đang tải báo cáo...</div>
        ) : tab === "FEFO" ? (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Số lô</th>
                <th>Sản phẩm</th>
                <th>Hạn sử dụng</th>
                <th>Còn lại</th>
                <th>Tồn khả dụng</th>
                <th>Trị giá ước tính</th>
              </tr>
            </thead>
            <tbody>
              {fefoAlerts.map((b) => (
                <tr key={b.id}>
                  <td>
                    <code>{b.batchNumber}</code>
                  </td>
                  <td>
                    <strong>{b.productName}</strong>{" "}
                    <small className={styles.muted}>({b.sku})</small>
                  </td>
                  <td>{new Date(b.expiryDate).toLocaleDateString("vi-VN")}</td>
                  <td>
                    <span
                      className={b.daysLeft <= 30 ? styles.urgent : styles.warn}
                    >
                      {b.daysLeft} ngày
                    </span>
                  </td>
                  <td>
                    <strong>{b.quantityRemaining}</strong> {b.unitName}
                  </td>
                  <td>{b.estimatedValue.toLocaleString("vi-VN")} đ</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Tên thuốc / Sản phẩm</th>
                <th>Danh mục</th>
                <th>Tổng tồn kho</th>
                <th>Ngưỡng an toàn</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <code>{p.sku}</code>
                  </td>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td>{p.categoryName || "—"}</td>
                  <td>
                    <strong>{p.totalBaseStock ?? 0}</strong>{" "}
                    {p.baseUnitName || ""}
                  </td>
                  <td>{p.safetyStockThreshold ?? 20}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
