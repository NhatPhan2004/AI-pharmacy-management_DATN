import React, { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Download,
  RefreshCw,
  TrendingUp,
  Clock,
  ShieldAlert,
  Sparkles,
  Search,
  PackageCheck,
  History,
  Wallet,
  CalendarRange,
} from "lucide-react";
import { useManagerDecisionData } from "../hooks/useManagerDecisionData";
import styles from "./ManagerReportsPage.module.scss";

type DateRangeFilter = "7D" | "30D" | "ALL";
type ReportSubTab = "FEFO" | "TOP_SALES" | "AI_AUDIT";

export const ManagerReportsPage: React.FC = () => {
  const {
    loading,
    errorMsg,
    refetch,
    orders,
    products,
    totalStockValue,
    executiveSummary,
    reorderSuggestions,
    fefoAlerts,
    savedPlans,
    refreshSavedPlans,
  } = useManagerDecisionData();

  const [dateRange, setDateRange] = useState<DateRangeFilter>("30D");
  const [activeTab, setActiveTab] = useState<ReportSubTab>("FEFO");
  const [searchQuery, setSearchQuery] = useState("");
  const [referenceNow] = useState<number>(() => Date.now());

  useEffect(() => {
    void refreshSavedPlans();
  }, [refreshSavedPlans]);

  const filteredOrders = useMemo(() => {
    if (dateRange === "ALL") return orders;
    const days = dateRange === "7D" ? 7 : 30;
    const cutoff = referenceNow - days * 86_400_000;
    return orders.filter((o) => {
      const t = new Date(o.createdAt).getTime();
      return Number.isFinite(t) && t >= cutoff;
    });
  }, [orders, dateRange, referenceNow]);

  const financialMetrics = useMemo(() => {
    const revenue = filteredOrders.reduce(
      (sum, o) => sum + Number(o.totalAmount ?? 0),
      0,
    );
    const orderCount = filteredOrders.length;
    const avgOrderValue = orderCount > 0 ? Math.round(revenue / orderCount) : 0;

    const approvedReorderCost = reorderSuggestions
      .filter((i) => i.status === "APPROVED")
      .reduce((sum, i) => sum + i.estimatedCost, 0);

    const totalSuggestedCost = reorderSuggestions.reduce(
      (sum, i) => sum + i.estimatedCost,
      0,
    );

    const fefoAtRiskValue = fefoAlerts.reduce(
      (sum, b) => sum + Number(b.estimatedValue ?? 0),
      0,
    );

    const urgentFefoCount = fefoAlerts.filter((b) => b.daysLeft <= 30).length;

    return {
      revenue,
      orderCount,
      avgOrderValue,
      approvedReorderCost,
      totalSuggestedCost,
      fefoAtRiskValue,
      urgentFefoCount,
    };
  }, [filteredOrders, reorderSuggestions, fefoAlerts]);

  const dailyRevenueSeries = useMemo(() => {
    const bucket = new Map<
      string,
      { label: string; revenue: number; count: number }
    >();

    for (const order of filteredOrders) {
      const dt = new Date(order.createdAt);
      if (!Number.isFinite(dt.getTime())) continue;
      const key = dt.toISOString().slice(0, 10);
      const label = `${String(dt.getDate()).padStart(2, "0")}/${String(
        dt.getMonth() + 1,
      ).padStart(2, "0")}`;
      const prev = bucket.get(key) ?? { label, revenue: 0, count: 0 };
      bucket.set(key, {
        label,
        revenue: prev.revenue + Number(order.totalAmount ?? 0),
        count: prev.count + 1,
      });
    }

    const sorted = Array.from(bucket.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-7)
      .map(([dateKey, val]) => ({ dateKey, ...val }));

    const maxRev = Math.max(1, ...sorted.map((s) => s.revenue));
    return sorted.map((s) => ({
      ...s,
      heightPct: Math.max(10, Math.round((s.revenue / maxRev) * 100)),
    }));
  }, [filteredOrders]);

  const paymentBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { method: string; total: number; count: number }
    >();
    for (const order of filteredOrders) {
      const raw = (order.paymentMethod || "TIỀN MẶT").toUpperCase();
      const method =
        raw.includes("TRANSFER") || raw.includes("BANK") || raw.includes("QR")
          ? "Chuyển khoản / QR"
          : raw.includes("CARD")
            ? "Thẻ ngân hàng"
            : "Tiền mặt tại quầy";
      const prev = map.get(method) ?? { method, total: 0, count: 0 };
      map.set(method, {
        method,
        total: prev.total + Number(order.totalAmount ?? 0),
        count: prev.count + 1,
      });
    }
    const grandTotal = Math.max(
      1,
      Array.from(map.values()).reduce((s, v) => s + v.total, 0),
    );
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .map((item) => ({
        ...item,
        pct: Math.round((item.total / grandTotal) * 100),
      }));
  }, [filteredOrders]);

  const topSellingProducts = useMemo(() => {
    const salesAgg = new Map<
      string,
      {
        productId: string;
        sku: string;
        productName: string;
        unitName: string;
        soldQty: number;
        revenue: number;
      }
    >();

    for (const order of filteredOrders) {
      for (const item of order.items || []) {
        const prev = salesAgg.get(item.productId) ?? {
          productId: item.productId,
          sku: item.sku,
          productName: item.productName,
          unitName: item.unitName || "ĐV gốc",
          soldQty: 0,
          revenue: 0,
        };
        salesAgg.set(item.productId, {
          ...prev,
          soldQty:
            prev.soldQty + Number(item.baseQuantity ?? item.quantity ?? 0),
          revenue: prev.revenue + Number(item.subtotal ?? 0),
        });
      }
    }

    const stockMap = new Map(
      products.map((p) => [String(p.id), Number(p.totalBaseStock ?? 0)]),
    );
    const reorderMap = new Map(
      reorderSuggestions.map((r) => [String(r.productId), r]),
    );

    return Array.from(salesAgg.values())
      .map((item) => {
        const ropInfo = reorderMap.get(String(item.productId));
        return {
          ...item,
          currentStock: stockMap.get(String(item.productId)) ?? 0,
          forecastDaily:
            ropInfo?.forecastDailyDemand ?? ropInfo?.avgDailyDemand ?? 0,
          urgency: ropInfo?.urgency ?? "NORMAL",
        };
      })
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders, products, reorderSuggestions]);

  const visibleFefo = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return fefoAlerts;
    return fefoAlerts.filter(
      (b) =>
        b.productName.toLowerCase().includes(q) ||
        b.batchNumber.toLowerCase().includes(q) ||
        b.sku.toLowerCase().includes(q),
    );
  }, [fefoAlerts, searchQuery]);

  const visibleTopSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return topSellingProducts;
    return topSellingProducts.filter(
      (p) =>
        p.productName.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q),
    );
  }, [topSellingProducts, searchQuery]);

  const handleExportCsv = () => {
    const rows: string[][] = [];
    if (activeTab === "FEFO") {
      rows.push([
        "Ma SKU",
        "Ten san pham",
        "So lo",
        "Han su dung",
        "So ngay con lai",
        "Ton kho lo",
        "Don vi",
        "Gia tri uoc tinh (VND)",
        "Danh gia AI",
      ]);
      for (const b of visibleFefo) {
        rows.push([
          b.sku,
          b.productName,
          b.batchNumber,
          new Date(b.expiryDate).toLocaleDateString("vi-VN"),
          String(b.daysLeft),
          String(b.quantityRemaining),
          b.unitName,
          String(b.estimatedValue),
          b.aiExplain,
        ]);
      }
    } else if (activeTab === "TOP_SALES") {
      rows.push([
        "Ma SKU",
        "Ten san pham",
        "So luong ban",
        "Doanh thu (VND)",
        "Ton hien tai",
        "Du bao AI/ngay",
        "Trang thai ROP",
      ]);
      for (const p of visibleTopSales) {
        rows.push([
          p.sku,
          p.productName,
          String(p.soldQty),
          String(p.revenue),
          String(p.currentStock),
          String(p.forecastDaily),
          p.urgency,
        ]);
      }
    } else {
      rows.push([
        "Ma ke hoach",
        "Trang thai",
        "So mat hang",
        "Thoi gian tao",
        "Tom tat AI",
      ]);
      for (const plan of savedPlans) {
        rows.push([
          plan.planCode,
          plan.status,
          String(plan.itemsCount),
          new Date(plan.createdAt).toLocaleString("vi-VN"),
          plan.aiExplanationSummary || "",
        ]);
      }
    }

    const csvContent =
      "\uFEFF" +
      rows
        .map((r) =>
          r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","),
        )
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `PharmAI_BaoCao_${activeTab}_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.container}>
      <div className={styles.headerCard}>
        <div>
          <div className={styles.badgeRow}>
            <span className={styles.badge}>
              <BarChart3 size={13} /> Executive &amp; AI Audit Analytics
            </span>
            <span className={styles.liveTag}>
              Dữ liệu POS &amp; Kho thời gian thực
            </span>
          </div>
          <h1 className={styles.title}>
            Báo Cáo Vận Hành, Tài Chính &amp; Kiểm Toán Quyết Định AI
          </h1>
          <p className={styles.subtitle}>{executiveSummary}</p>
        </div>

        <div className={styles.headerActions}>
          <div className={styles.rangeSwitch}>
            <CalendarRange size={18} />
            {(["7D", "30D", "ALL"] as DateRangeFilter[]).map((range) => (
              <button
                key={range}
                type="button"
                className={
                  dateRange === range ? styles.rangeActive : styles.rangeBtn
                }
                onClick={() => setDateRange(range)}
              >
                {range === "7D"
                  ? "7 ngày"
                  : range === "30D"
                    ? "30 ngày"
                    : "Toàn bộ"}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => void refetch()}
          >
            <RefreshCw size={15} /> Làm mới
          </button>

          <button
            type="button"
            className={styles.primaryBtn}
            onClick={handleExportCsv}
          >
            <Download size={15} /> Xuất CSV
          </button>
        </div>
      </div>

      {errorMsg && <div className={styles.errorBanner}>{errorMsg}</div>}

      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiEmerald}`}>
          <div className={styles.kpiTop}>
            <span>DOANH THU BÁN LẺ POS</span>
            <TrendingUp size={20} />
          </div>
          <div className={styles.kpiValue}>
            {financialMetrics.revenue.toLocaleString("vi-VN")} đ
          </div>
          <div className={styles.kpiSub}>
            {financialMetrics.orderCount} đơn hàng · TB{" "}
            {financialMetrics.avgOrderValue.toLocaleString("vi-VN")} đ/đơn
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiBlue}`}>
          <div className={styles.kpiTop}>
            <span>VỐN TỒN KHO HIỆN HÀNH</span>
            <Wallet size={20} />
          </div>
          <div className={styles.kpiValue}>
            {Math.round(totalStockValue).toLocaleString("vi-VN")} đ
          </div>
          <div className={styles.kpiSub}>
            Trên {products.length} danh mục sản phẩm đang quản lý
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiAmber}`}>
          <div className={styles.kpiTop}>
            <span>NGÂN SÁCH ĐỀ XUẤT NHẬP</span>
            <Sparkles size={20} />
          </div>
          <div className={styles.kpiValue}>
            {financialMetrics.totalSuggestedCost.toLocaleString("vi-VN")} đ
          </div>
          <div className={styles.kpiSub}>
            Đã duyệt:{" "}
            <strong>
              {financialMetrics.approvedReorderCost.toLocaleString("vi-VN")} đ
            </strong>
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiRed}`}>
          <div className={styles.kpiTop}>
            <span>VỐN RỦI RO CẬN HẠN FEFO</span>
            <Clock size={20} />
          </div>
          <div className={styles.kpiValue}>
            {financialMetrics.fefoAtRiskValue.toLocaleString("vi-VN")} đ
          </div>
          <div className={styles.kpiSub}>
            {financialMetrics.urgentFefoCount} lô &le; 30 ngày cần đẩy xuất gấp
          </div>
        </div>
      </div>

      <div className={styles.analyticsGrid}>
        <div className={styles.chartCard}>
          <div className={styles.cardHeader}>
            <div>
              <h3>Biểu đồ Doanh thu POS theo ngày</h3>
              <p>Theo dõi biến động dòng tiền bán lẻ trong các ngày gần nhất</p>
            </div>
          </div>

          {dailyRevenueSeries.length === 0 ? (
            <div className={styles.emptyBox}>
              Chưa có giao dịch POS trong khoảng thời gian đã chọn.
            </div>
          ) : (
            <div className={styles.barChartArea}>
              {dailyRevenueSeries.map((day) => (
                <div key={day.dateKey} className={styles.barCol}>
                  <span className={styles.barAmount}>
                    {Math.round(day.revenue / 1000)}k
                  </span>
                  <div className={styles.barTrack}>
                    <div
                      className={styles.barFill}
                      style={{ blockSize: `${day.heightPct}%` }}
                      title={`${day.label}: ${day.revenue.toLocaleString(
                        "vi-VN",
                      )} đ (${day.count} đơn)`}
                    />
                  </div>
                  <span className={styles.barLabel}>{day.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={styles.chartCard}>
          <div className={styles.cardHeader}>
            <div>
              <h3>Cơ cấu Thanh toán &amp; Hiệu suất</h3>
              <p>Tỷ trọng doanh thu theo hình thức thanh toán tại quầy</p>
            </div>
          </div>

          {paymentBreakdown.length === 0 ? (
            <div className={styles.emptyBox}>
              Chưa có dữ liệu thanh toán để phân bổ.
            </div>
          ) : (
            <div className={styles.paymentList}>
              {paymentBreakdown.map((item) => (
                <div key={item.method} className={styles.paymentRow}>
                  <div className={styles.paymentTop}>
                    <strong>{item.method}</strong>
                    <span>
                      {item.total.toLocaleString("vi-VN")} đ ({item.pct}%)
                    </span>
                  </div>
                  <div className={styles.paymentTrack}>
                    <div
                      className={styles.paymentFill}
                      style={{ inlineSize: `${item.pct}%` }}
                    />
                  </div>
                  <small>{item.count} giao dịch hoàn tất</small>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={styles.tableSectionCard}>
        <div className={styles.tableToolbar}>
          <div className={styles.subTabs}>
            <button
              type="button"
              className={
                activeTab === "FEFO" ? styles.subTabActive : styles.subTab
              }
              onClick={() => setActiveTab("FEFO")}
            >
              <ShieldAlert size={15} /> Cảnh báo Lô cận hạn FEFO (
              {fefoAlerts.length})
            </button>
            <button
              type="button"
              className={
                activeTab === "TOP_SALES" ? styles.subTabActive : styles.subTab
              }
              onClick={() => setActiveTab("TOP_SALES")}
            >
              <PackageCheck size={15} /> Hiệu suất Bán &amp; Dự báo AI (
              {topSellingProducts.length})
            </button>
            <button
              type="button"
              className={
                activeTab === "AI_AUDIT" ? styles.subTabActive : styles.subTab
              }
              onClick={() => setActiveTab("AI_AUDIT")}
            >
              <History size={15} /> Kiểm toán Kế hoạch AI ({savedPlans.length})
            </button>
          </div>

          {activeTab !== "AI_AUDIT" && (
            <label className={styles.searchBox}>
              <Search size={15} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo tên thuốc, mã SKU hoặc số lô..."
              />
            </label>
          )}
        </div>

        {loading ? (
          <div className={styles.emptyBox}>
            Đang tổng hợp dữ liệu báo cáo &amp; phân tích AI...
          </div>
        ) : activeTab === "FEFO" ? (
          visibleFefo.length === 0 ? (
            <div className={styles.emptyBox}>
              Không có lô hàng cận hạn nào khớp điều kiện lọc.
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    <th>Số lô (Batch)</th>
                    <th>Hạn sử dụng</th>
                    <th>Thời gian còn lại</th>
                    <th>Tồn lô</th>
                    <th>Vốn kẹt ước tính</th>
                    <th>Khuyến nghị xử lý AI</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleFefo.map((batch) => (
                    <tr key={batch.id}>
                      <td>
                        <strong>{batch.productName}</strong>
                        <div className={styles.subCell}>{batch.sku}</div>
                      </td>
                      <td>
                        <code className={styles.codePill}>
                          {batch.batchNumber}
                        </code>
                      </td>
                      <td>
                        {new Date(batch.expiryDate).toLocaleDateString("vi-VN")}
                      </td>
                      <td>
                        <span
                          className={
                            batch.daysLeft <= 0
                              ? styles.badgeExpired
                              : batch.daysLeft <= 30
                                ? styles.badgeUrgent
                                : styles.badgeWarn
                          }
                        >
                          {batch.daysLeft <= 0
                            ? "Đã hết hạn"
                            : `Còn ${batch.daysLeft} ngày`}
                        </span>
                      </td>
                      <td>
                        <strong>{batch.quantityRemaining}</strong>{" "}
                        {batch.unitName}
                      </td>
                      <td>
                        <strong>
                          {batch.estimatedValue.toLocaleString("vi-VN")} đ
                        </strong>
                      </td>
                      <td className={styles.explainCell}>{batch.aiExplain}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : activeTab === "TOP_SALES" ? (
          visibleTopSales.length === 0 ? (
            <div className={styles.emptyBox}>
              Chưa có dữ liệu bán hàng theo sản phẩm trong kỳ này.
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Sản phẩm</th>
                    <th>Đã bán (ĐV gốc)</th>
                    <th>Doanh thu đóng góp</th>
                    <th>Tồn hiện tại</th>
                    <th>Dự báo AI / ngày</th>
                    <th>Cảnh báo ROP</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleTopSales.map((prod) => (
                    <tr key={prod.productId}>
                      <td>
                        <strong>{prod.productName}</strong>
                        <div className={styles.subCell}>{prod.sku}</div>
                      </td>
                      <td>
                        <strong>{prod.soldQty}</strong> {prod.unitName}
                      </td>
                      <td>
                        <strong>
                          {prod.revenue.toLocaleString("vi-VN")} đ
                        </strong>
                      </td>
                      <td>
                        {prod.currentStock} {prod.unitName}
                      </td>
                      <td>
                        {prod.forecastDaily} {prod.unitName}/ngày
                      </td>
                      <td>
                        <span
                          className={
                            prod.urgency === "CRITICAL"
                              ? styles.badgeExpired
                              : prod.urgency === "WARNING"
                                ? styles.badgeUrgent
                                : styles.badgeOk
                          }
                        >
                          {prod.urgency === "CRITICAL"
                            ? "Nguy cấp dưới an toàn"
                            : prod.urgency === "WARNING"
                              ? "Chạm ngưỡng ROP"
                              : "Tồn ổn định"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : savedPlans.length === 0 ? (
          <div className={styles.emptyBox}>
            Chưa có kế hoạch nhập hàng nào được ghi vào bảng{" "}
            <code>reorder_plans</code>.
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Mã kế hoạch</th>
                  <th>Trạng thái</th>
                  <th>Số mặt hàng</th>
                  <th>Thời gian lập</th>
                  <th>Tóm tắt luận giải AI</th>
                </tr>
              </thead>
              <tbody>
                {savedPlans.map((plan) => (
                  <tr key={String(plan.id)}>
                    <td>
                      <code className={styles.codePill}>{plan.planCode}</code>
                    </td>
                    <td>
                      <span className={styles.badgeOk}>{plan.status}</span>
                    </td>
                    <td>
                      <strong>{plan.itemsCount}</strong> mặt hàng
                    </td>
                    <td>{new Date(plan.createdAt).toLocaleString("vi-VN")}</td>
                    <td className={styles.explainCell}>
                      {plan.aiExplanationSummary ||
                        "Kế hoạch nhập bổ sung theo dự báo nhu cầu AI."}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
