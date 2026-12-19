import React, { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Check,
  X,
  CheckCheck,
  Database,
  BrainCircuit,
  ShieldAlert,
  TrendingUp,
  SlidersHorizontal,
  History,
  ChevronRight,
  Loader2,
  Bot,
  ListChecks,
} from "lucide-react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  SavedReorderPlanDetailItem,
  SavedReorderPlanSummary,
  useManagerDecisionData,
} from "../hooks/useManagerDecisionData";
import { readManagerSettings } from "../hooks/useManagerSettings";
import { AiAssistantBox } from "./AiAssistantBox";
import styles from "./ManagerDecisionPage.module.scss";

type MainViewTab = "SUGGESTIONS" | "HISTORY";
type FilterTab = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

export const ManagerDecisionPage: React.FC = () => {
  const { user } = useAuth();
  const defaultSettings = useMemo(() => readManagerSettings(), []);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(
    defaultSettings.leadTimeDays,
  );
  const [mainTab, setMainTab] = useState<MainViewTab>("SUGGESTIONS");
  const [activeFilter, setActiveFilter] = useState<FilterTab>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deepExplainMap, setDeepExplainMap] = useState<Record<string, string>>(
    {},
  );
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [expandedPlanId, setExpandedPlanId] = useState<string | null>(null);
  const [loadingPlanDetail, setLoadingPlanDetail] = useState(false);
  const [planDetailItems, setPlanDetailItems] = useState<
    SavedReorderPlanDetailItem[]
  >([]);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const {
    loading,
    errorMsg,
    executiveSummary,
    reorderSuggestions,
    savedPlans,
    setItemStatus,
    setItemSuggestedQty,
    approveAllPending,
    saveReorderPlanToDb,
    refreshSavedPlans,
    fetchPlanDetail,
    requestDeepExplain,
    askAiAssistant,
  } = useManagerDecisionData(leadTimeDays);

  useEffect(() => {
    void refreshSavedPlans();
  }, [refreshSavedPlans]);

  useEffect(() => {
    if (!assistantOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAssistantOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [assistantOpen]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let approvedCapital = 0;

    for (const item of reorderSuggestions) {
      if (item.status === "PENDING") pending += 1;
      else if (item.status === "APPROVED") {
        approved += 1;
        approvedCapital += item.estimatedCost;
      } else if (item.status === "REJECTED") {
        rejected += 1;
      }
    }

    return {
      all: reorderSuggestions.length,
      pending,
      approved,
      rejected,
      approvedCapital,
    };
  }, [reorderSuggestions]);

  const filteredItems = useMemo(() => {
    if (activeFilter === "ALL") return reorderSuggestions;
    return reorderSuggestions.filter((item) => item.status === activeFilter);
  }, [reorderSuggestions, activeFilter]);

  const selectedItem = useMemo(() => {
    if (selectedId) {
      const found = reorderSuggestions.find((i) => i.id === selectedId);
      if (found) return found;
    }
    return filteredItems[0] ?? reorderSuggestions[0] ?? null;
  }, [selectedId, reorderSuggestions, filteredItems]);

  const handleDeepExplain = async (id: string) => {
    setExplainingId(id);
    try {
      const text = await requestDeepExplain("ROP", id);
      if (text) {
        setDeepExplainMap((prev) => ({ ...prev, [id]: text }));
      }
    } finally {
      setExplainingId(null);
    }
  };

  const handleSavePlanToDatabase = async () => {
    if (counts.approved === 0 || savingPlan) return;
    setSavingPlan(true);
    setSaveFeedback(null);
    try {
      const result = (await saveReorderPlanToDb(user?.id)) as {
        data?: { plan?: { plan_code?: string }; itemsCount?: number };
        plan?: { plan_code?: string };
        itemsCount?: number;
      } | null;
      const code =
        result?.data?.plan?.plan_code || result?.plan?.plan_code || "ROP-NEW";
      const total =
        result?.data?.itemsCount ?? result?.itemsCount ?? counts.approved;
      setSaveFeedback(
        `Đã lưu kế hoạch ${code} (${total} mặt hàng) vào PostgreSQL (reorder_plans).`,
      );
      await refreshSavedPlans();
    } catch {
      setSaveFeedback(
        "Không thể ghi kế hoạch xuống server. Kiểm tra kết nối backend NestJS.",
      );
    } finally {
      setSavingPlan(false);
    }
  };

  const handleTogglePlanDetail = async (planId: number | string) => {
    const key = String(planId);
    if (expandedPlanId === key) {
      setExpandedPlanId(null);
      setPlanDetailItems([]);
      return;
    }
    setExpandedPlanId(key);
    setLoadingPlanDetail(true);
    try {
      const items = await fetchPlanDetail(planId);
      setPlanDetailItems(items);
    } finally {
      setLoadingPlanDetail(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.heroCard}>
        <div className={styles.topHeader}>
          <div>
            <div className={styles.badgeRow}>
              <span className={styles.aiTag}>
                <BrainCircuit size={14} /> AI Decision Support Engine
              </span>
              <span className={styles.dbTag}>
                PostgreSQL · demand_forecasts &amp; reorder_plans
              </span>
            </div>
            <h1 className={styles.pageTitle}>
              Hỗ Trợ Ra Quyết Định &amp; Đề Xuất Nhập Hàng (ROP)
            </h1>
            <p className={styles.pageSubtitle}>
              Dự báo nhu cầu từ dữ liệu bán lẻ POS, tính điểm đặt hàng lại động
              và giải thích khuyến nghị bằng ngôn ngữ AI.
            </p>
          </div>

          <div className={styles.toolbar}>
            <button
              type="button"
              className={styles.assistantTriggerBtn}
              onClick={() => setAssistantOpen(true)}
            >
              <Bot size={20} /> Trợ lý AI
              <span className={styles.liveDot} />
            </button>

            {mainTab === "SUGGESTIONS" && (
              <>
                <label className={styles.leadTimeBox}>
                  <SlidersHorizontal size={15} />
                  <span>Lead Time (ngày):</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={leadTimeDays}
                    onChange={(e) =>
                      setLeadTimeDays(Math.max(1, Number(e.target.value) || 1))
                    }
                  />
                </label>

                <div className={styles.capitalPill}>
                  Vốn đã duyệt:{" "}
                  <strong>
                    {counts.approvedCapital.toLocaleString("vi-VN")} đ
                  </strong>
                </div>

                <button
                  type="button"
                  className={styles.secondaryActionBtn}
                  onClick={approveAllPending}
                  disabled={counts.pending === 0}
                >
                  <CheckCheck size={16} /> Duyệt tất cả chờ ({counts.pending})
                </button>

                <button
                  type="button"
                  className={styles.primarySaveBtn}
                  onClick={() => void handleSavePlanToDatabase()}
                  disabled={counts.approved === 0 || savingPlan}
                >
                  {savingPlan ? (
                    <Loader2 size={16} className={styles.spin} />
                  ) : (
                    <Database size={16} />
                  )}
                  Lưu kế hoạch vào DB ({counts.approved})
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {saveFeedback && (
        <div className={styles.feedbackBanner}>{saveFeedback}</div>
      )}
      {errorMsg && <div className={styles.errorBanner}>{errorMsg}</div>}

      <div className={styles.modeSwitchRow}>
        <div className={styles.modeTabs}>
          <button
            type="button"
            className={
              mainTab === "SUGGESTIONS" ? styles.modeTabActive : styles.modeTab
            }
            onClick={() => setMainTab("SUGGESTIONS")}
          >
            <ListChecks size={15} /> Đề xuất nhập hàng AI ({counts.all})
          </button>
          <button
            type="button"
            className={
              mainTab === "HISTORY" ? styles.modeTabActive : styles.modeTab
            }
            onClick={() => {
              setMainTab("HISTORY");
              void refreshSavedPlans();
            }}
          >
            <History size={15} /> Lịch sử kế hoạch đã lưu ({savedPlans.length})
          </button>
        </div>

        {mainTab === "SUGGESTIONS" && (
          <div className={styles.filterTabs}>
            <button
              type="button"
              className={
                activeFilter === "ALL" ? styles.tabActive : styles.tabBtn
              }
              onClick={() => setActiveFilter("ALL")}
            >
              Tất cả ({counts.all})
            </button>
            <button
              type="button"
              className={
                activeFilter === "PENDING" ? styles.tabActive : styles.tabBtn
              }
              onClick={() => setActiveFilter("PENDING")}
            >
              Chờ duyệt ({counts.pending})
            </button>
            <button
              type="button"
              className={
                activeFilter === "APPROVED" ? styles.tabActive : styles.tabBtn
              }
              onClick={() => setActiveFilter("APPROVED")}
            >
              Đã duyệt ({counts.approved})
            </button>
            <button
              type="button"
              className={
                activeFilter === "REJECTED" ? styles.tabActive : styles.tabBtn
              }
              onClick={() => setActiveFilter("REJECTED")}
            >
              Từ chối ({counts.rejected})
            </button>
          </div>
        )}
      </div>

      {mainTab === "SUGGESTIONS" ? (
        <div className={styles.workspaceGrid}>
          <div className={styles.tableCard}>
            {loading ? (
              <div className={styles.emptyState}>
                AI đang chạy mô hình dự báo nhu cầu &amp; tính ngưỡng ROP...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className={styles.emptyState}>
                Không có mặt hàng nào trong nhóm lọc này.
              </div>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Sản phẩm &amp; Tín hiệu AI</th>
                    <th>Tồn / ROP</th>
                    <th>Dự báo / ngày</th>
                    <th>SL Gợi ý</th>
                    <th>Trạng thái</th>
                    <th>Duyệt</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const isSelected = selectedItem?.id === item.id;
                    const daily =
                      item.forecastDailyDemand ?? item.avgDailyDemand ?? 0;
                    const ratioPct = Math.min(
                      100,
                      Math.round(
                        (item.currentStock / Math.max(1, item.ropThreshold)) *
                          100,
                      ),
                    );

                    return (
                      <tr
                        key={item.id}
                        className={isSelected ? styles.rowSelected : undefined}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <td>
                          <div className={styles.prodTitleRow}>
                            <strong>{item.productName}</strong>
                            <span
                              className={
                                item.urgency === "CRITICAL"
                                  ? styles.urgencyCritical
                                  : styles.urgencyWarning
                              }
                            >
                              {item.urgency === "CRITICAL"
                                ? "Nguy cấp"
                                : "Cảnh báo"}
                            </span>
                          </div>
                          <div className={styles.prodMeta}>
                            {item.sku} · {item.categoryName}
                            {item.confidenceScore
                              ? ` · Tin cậy ${item.confidenceScore}%`
                              : ""}
                          </div>
                        </td>

                        <td>
                          <div className={styles.stockLine}>
                            <span className={styles.stockCurrent}>
                              {item.currentStock}
                            </span>{" "}
                            / <strong>{item.ropThreshold}</strong>{" "}
                            {item.unitName}
                          </div>
                          <div className={styles.miniBar}>
                            <div
                              className={styles.miniBarFill}
                              style={{ inlineSize: `${ratioPct}%` }}
                            />
                          </div>
                          <div className={styles.safetyHint}>
                            An toàn: {item.safetyStock} {item.unitName}
                          </div>
                        </td>

                        <td>
                          <strong>{daily}</strong> {item.unitName}
                          <div className={styles.safetyHint}>
                            Thực tế: {item.avgDailyDemand}/ngày
                          </div>
                        </td>

                        <td onClick={(e) => e.stopPropagation()}>
                          <div className={styles.qtyControl}>
                            <input
                              type="number"
                              min={1}
                              value={item.suggestedQty}
                              onChange={(e) =>
                                setItemSuggestedQty(
                                  item.productId,
                                  Number(e.target.value) || 1,
                                )
                              }
                            />
                            <span>{item.unitName}</span>
                          </div>
                        </td>

                        <td>
                          <span
                            className={
                              item.status === "APPROVED"
                                ? styles.statusApproved
                                : item.status === "REJECTED"
                                  ? styles.statusRejected
                                  : styles.statusPending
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
                          <div className={styles.actionBtns}>
                            <button
                              type="button"
                              className={styles.approveIconBtn}
                              title="Duyệt đề xuất"
                              onClick={() =>
                                setItemStatus(item.productId, "APPROVED")
                              }
                            >
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              className={styles.rejectIconBtn}
                              title="Từ chối đề xuất"
                              onClick={() =>
                                setItemStatus(item.productId, "REJECTED")
                              }
                            >
                              <X size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <aside className={styles.inspectorCard}>
            {selectedItem ? (
              <>
                <div className={styles.inspectorHeader}>
                  <div className={styles.inspectorTitle}>
                    <Sparkles size={18} />
                    <h3>AI Decision Inspector</h3>
                  </div>
                  <span className={styles.modelPill}>
                    {selectedItem.forecastMethod || "AI-Trend-Smoothing"}
                  </span>
                </div>

                <div className={styles.selectedMeta}>
                  <span className={styles.skuChip}>{selectedItem.sku}</span>
                  <h4>{selectedItem.productName}</h4>
                  <div className={styles.confidenceRow}>
                    <span>Độ tin cậy dự báo:</span>
                    <strong>
                      {selectedItem.confidenceScore ?? 80}% (
                      {selectedItem.confidenceLabel || "Dữ liệu POS"})
                    </strong>
                  </div>
                </div>

                <div className={styles.metricGrid}>
                  <div className={styles.metricBox}>
                    <span>Tồn hiện tại</span>
                    <strong>
                      {selectedItem.currentStock} {selectedItem.unitName}
                    </strong>
                  </div>
                  <div className={styles.metricBox}>
                    <span>Ngưỡng ROP</span>
                    <strong>
                      {selectedItem.ropThreshold} {selectedItem.unitName}
                    </strong>
                  </div>
                  <div className={styles.metricBox}>
                    <span>Dự báo chu kỳ</span>
                    <strong>
                      {Math.ceil(
                        (selectedItem.forecastDailyDemand ??
                          selectedItem.avgDailyDemand) *
                          defaultSettings.forecastCycleDays,
                      )}{" "}
                      {selectedItem.unitName}
                    </strong>
                  </div>
                  <div className={styles.metricBox}>
                    <span>Vốn dự kiến</span>
                    <strong>
                      {selectedItem.estimatedCost.toLocaleString("vi-VN")} đ
                    </strong>
                  </div>
                </div>

                <div className={styles.structuredExplain}>
                  <div className={styles.explainSection}>
                    <div className={styles.explainHeading}>
                      <ShieldAlert size={14} />
                      <span>1. Đánh giá rủi ro tồn kho</span>
                    </div>
                    <p>
                      Tồn kho hiện tại là{" "}
                      <strong>
                        {selectedItem.currentStock} {selectedItem.unitName}
                      </strong>{" "}
                      (so với tồn an toàn {selectedItem.safetyStock}{" "}
                      {selectedItem.unitName} và ngưỡng ROP{" "}
                      {selectedItem.ropThreshold} {selectedItem.unitName}). Với
                      tốc độ tiêu thụ dự báo{" "}
                      <strong>
                        {selectedItem.forecastDailyDemand ??
                          selectedItem.avgDailyDemand}{" "}
                        {selectedItem.unitName}/ngày
                      </strong>
                      , mặt hàng có nguy cơ thiếu hụt trong thời gian chờ giao
                      hàng {selectedItem.leadTimeDays} ngày.
                    </p>
                  </div>

                  <div className={styles.explainSection}>
                    <div className={styles.explainHeading}>
                      <TrendingUp size={14} />
                      <span>2. Luận giải &amp; Khuyến nghị AI</span>
                    </div>
                    <p>
                      {deepExplainMap[selectedItem.id] ||
                        selectedItem.aiExplain}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.deepExplainBtn}
                  disabled={explainingId === selectedItem.id}
                  onClick={() => void handleDeepExplain(selectedItem.id)}
                >
                  {explainingId === selectedItem.id ? (
                    <>
                      <Loader2 size={15} className={styles.spin} /> Đang phân
                      tích chuyên sâu...
                    </>
                  ) : (
                    <>
                      <BrainCircuit size={15} /> Phân tích sâu bằng AI (LLM)
                    </>
                  )}
                </button>
              </>
            ) : (
              <div className={styles.emptyState}>
                Chọn một sản phẩm bên trái để xem luận giải chi tiết từ AI.
              </div>
            )}
          </aside>
        </div>
      ) : (
        <div className={styles.historyCard}>
          <div className={styles.historyHeader}>
            <div>
              <h3>
                <History size={18} /> Lịch sử Kế hoạch Nhập Hàng Đã Lưu
              </h3>
            </div>
          </div>

          {savedPlans.length === 0 ? (
            <div className={styles.emptyState}>
              Chưa có kế hoạch nào được lưu. Chuyển sang tab{" "}
              <strong>Đề xuất nhập hàng AI</strong>, duyệt các mặt hàng và bấm{" "}
              <strong>Lưu kế hoạch vào DB</strong>.
            </div>
          ) : (
            <div className={styles.planList}>
              {savedPlans.map((plan: SavedReorderPlanSummary) => {
                const isOpen = expandedPlanId === String(plan.id);
                return (
                  <div key={String(plan.id)} className={styles.planItem}>
                    <button
                      type="button"
                      className={styles.planSummaryBtn}
                      onClick={() => void handleTogglePlanDetail(plan.id)}
                    >
                      <div>
                        <strong>{plan.planCode}</strong>
                        <span className={styles.planBadge}>{plan.status}</span>
                        <div className={styles.planMeta}>
                          {plan.itemsCount} mặt hàng ·{" "}
                          {new Date(plan.createdAt).toLocaleString("vi-VN")}
                        </div>
                      </div>
                      <ChevronRight
                        size={17}
                        className={isOpen ? styles.chevronOpen : undefined}
                      />
                    </button>

                    {isOpen && (
                      <div className={styles.planDetailBox}>
                        {plan.aiExplanationSummary && (
                          <p className={styles.planNote}>
                            {plan.aiExplanationSummary}
                          </p>
                        )}
                        {loadingPlanDetail ? (
                          <div className={styles.detailLoading}>
                            Đang tải chi tiết các mặt hàng trong kế hoạch...
                          </div>
                        ) : planDetailItems.length === 0 ? (
                          <div className={styles.detailLoading}>
                            Không có dòng chi tiết cho kế hoạch này.
                          </div>
                        ) : (
                          planDetailItems.map((d) => (
                            <div
                              key={String(d.id)}
                              className={styles.detailRow}
                            >
                              <div>
                                <strong>{d.productName}</strong> ({d.sku})
                                {d.confidenceScore ? (
                                  <small>
                                    {" "}
                                    · AI Confidence {d.confidenceScore}%
                                  </small>
                                ) : null}
                                {d.algorithmReasoning ? (
                                  <div className={styles.reasoningLine}>
                                    {d.algorithmReasoning}
                                  </div>
                                ) : null}
                              </div>
                              <span className={styles.detailQtyBadge}>
                                Tồn {d.currentStock} &rarr; Nhập{" "}
                                <strong>
                                  +{d.suggestedQuantity} {d.unitName}
                                </strong>
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {assistantOpen && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Trợ lý Ngôn ngữ AI"
          onClick={() => setAssistantOpen(false)}
        >
          <div
            className={styles.modalDialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalTopBar}>
              <span>Hỏi đáp &amp; Phân tích ngữ cảnh thời gian thực</span>
              <button
                type="button"
                className={styles.modalCloseBtn}
                aria-label="Đóng cửa sổ Trợ lý AI"
                onClick={() => setAssistantOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <AiAssistantBox
              executiveSummary={executiveSummary}
              onAsk={askAiAssistant}
            />
          </div>
        </div>
      )}
    </div>
  );
};
