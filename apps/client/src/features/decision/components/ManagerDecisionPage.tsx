import React, { useState } from "react";
import { Sparkles, Check, X, Info, SlidersHorizontal } from "lucide-react";
import {
  useManagerDecisionData,
  type ReorderItem,
} from "../hooks/useManagerDecisionData";
import styles from "./ManagerDecisionPage.module.scss";

export const ManagerDecisionPage: React.FC = () => {
  const [leadTimeDays, setLeadTimeDays] = useState<number>(3);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const {
    loading,
    reorderSuggestions,
    setItemStatus,
    setItemSuggestedQty,
    approveAllPending,
  } = useManagerDecisionData(leadTimeDays);

  const selectedItem: ReorderItem | undefined =
    reorderSuggestions.find((i) => i.id === selectedId) ||
    reorderSuggestions[0];

  const filtered = reorderSuggestions.filter((i) =>
    statusFilter === "ALL" ? true : i.status === statusFilter,
  );

  const approvedCost = reorderSuggestions
    .filter((i) => i.status === "APPROVED")
    .reduce((sum, i) => sum + i.estimatedCost, 0);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>
            Hỗ Trợ Ra Quyết Định & Đề Xuất Nhập Hàng (ROP)
          </h2>
          <p className={styles.subtitle}>
            Tính điểm đặt hàng lại từ tồn kho thực tế, nhu cầu bán lẻ và thời
            gian giao hàng (Lead Time)
          </p>
        </div>

        <div className={styles.headerRight}>
          <label className={styles.ltControl}>
            <SlidersHorizontal size={14} /> Lead Time (ngày):
            <input
              type="number"
              min={1}
              max={30}
              value={leadTimeDays}
              onChange={(e) =>
                setLeadTimeDays(Math.max(1, Number(e.target.value) || 1))
              }
            />
          </label>

          <div className={styles.budgetTag}>
            Vốn đã duyệt:{" "}
            <strong>{approvedCost.toLocaleString("vi-VN")} đ</strong>
          </div>

          <button
            type="button"
            className={styles.approveAllBtn}
            onClick={approveAllPending}
          >
            <Check size={15} /> Duyệt tất cả chờ
          </button>
        </div>
      </div>

      <div className={styles.filterBar}>
        {[
          { key: "ALL", label: `Tất cả (${reorderSuggestions.length})` },
          {
            key: "PENDING",
            label: `Chờ duyệt (${reorderSuggestions.filter((i) => i.status === "PENDING").length})`,
          },
          {
            key: "APPROVED",
            label: `Đã duyệt (${reorderSuggestions.filter((i) => i.status === "APPROVED").length})`,
          },
          {
            key: "REJECTED",
            label: `Từ chối (${reorderSuggestions.filter((i) => i.status === "REJECTED").length})`,
          },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            className={`${styles.filterBtn} ${statusFilter === t.key ? styles.activeFilter : ""}`}
            onClick={() => setStatusFilter(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className={styles.splitGrid}>
        <div className={styles.tableCard}>
          {loading ? (
            <div className={styles.empty}>Đang tính toán chỉ số ROP...</div>
          ) : filtered.length === 0 ? (
            <div className={styles.empty}>
              Không có mặt hàng nào khớp bộ lọc hiện tại.
            </div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Sản phẩm</th>
                  <th>Tồn / ROP</th>
                  <th>Nhu cầu/ngày</th>
                  <th>SL Gợi ý</th>
                  <th>Trạng thái</th>
                  <th>Duyệt</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    className={
                      selectedItem?.id === item.id ? styles.activeRow : ""
                    }
                    onClick={() => setSelectedId(item.id)}
                  >
                    <td>
                      <div className={styles.name}>{item.productName}</div>
                      <div className={styles.meta}>
                        {item.sku} • {item.categoryName}
                      </div>
                    </td>
                    <td>
                      <strong className={styles.dangerText}>
                        {item.currentStock}
                      </strong>{" "}
                      / <strong>{item.ropThreshold}</strong> {item.unitName}
                      <div className={styles.meta}>
                        An toàn: {item.safetyStock} {item.unitName}
                      </div>
                    </td>
                    <td>
                      {item.avgDailyDemand} {item.unitName}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="number"
                        min={1}
                        className={styles.qtyInput}
                        value={item.suggestedQty}
                        onChange={(e) =>
                          setItemSuggestedQty(
                            item.productId,
                            Number(e.target.value),
                          )
                        }
                      />{" "}
                      <span className={styles.unitLabel}>{item.unitName}</span>
                    </td>
                    <td>
                      <span
                        className={
                          item.status === "APPROVED"
                            ? styles.stApproved
                            : item.status === "REJECTED"
                              ? styles.stRejected
                              : styles.stPending
                        }
                      >
                        {item.status === "APPROVED"
                          ? "Đã duyệt"
                          : item.status === "REJECTED"
                            ? "Từ chối"
                            : "Chờ duyệt"}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className={styles.actions}>
                        <button
                          type="button"
                          className={styles.okBtn}
                          onClick={() =>
                            setItemStatus(item.productId, "APPROVED")
                          }
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className={styles.noBtn}
                          onClick={() =>
                            setItemStatus(item.productId, "REJECTED")
                          }
                        >
                          <X size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className={styles.explainCard}>
          <div className={styles.explainHead}>
            <Sparkles size={17} />
            <span>AI Explain — Giải thích đề xuất</span>
          </div>

          {selectedItem ? (
            <>
              <div>
                <span className={styles.skuBadge}>{selectedItem.sku}</span>
                <h4 className={styles.explainTitle}>
                  {selectedItem.productName}
                </h4>
              </div>

              <div className={styles.explainBox}>
                <Info size={16} />
                <p>{selectedItem.aiExplain}</p>
              </div>

              <div className={styles.summaryRow}>
                <div>
                  <span>Ngưỡng ROP</span>
                  <strong>
                    {selectedItem.ropThreshold} {selectedItem.unitName}
                  </strong>
                </div>
                <div>
                  <span>Vốn dự kiến</span>
                  <strong>
                    {selectedItem.estimatedCost.toLocaleString("vi-VN")} đ
                  </strong>
                </div>
              </div>
            </>
          ) : (
            <p className={styles.meta}>Chọn một mặt hàng để xem giải thích.</p>
          )}
        </div>
      </div>
    </div>
  );
};
