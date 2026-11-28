import React from "react";
import { Banknote, ReceiptText, TrendingUp, CreditCard } from "lucide-react";
import { IPosHistoryStats } from "../types/order.types";
import styles from "../PosPage.module.scss";

interface Props {
  stats: IPosHistoryStats;
}

export const PosSalesStatsCards: React.FC<Props> = ({ stats }) => {
  return (
    <div className={styles.statsGrid}>
      <div className={styles.statCard}>
        <div className={`${styles.statIcon} ${styles.iconGreen}`}>
          <Banknote size={22} />
        </div>
        <div className={styles.statMeta}>
          <span>Tổng doanh thu POS</span>
          <strong>{stats.totalRevenue.toLocaleString("vi-VN")} đ</strong>
        </div>
      </div>

      <div className={styles.statCard}>
        <div className={`${styles.statIcon} ${styles.iconBlue}`}>
          <ReceiptText size={22} />
        </div>
        <div className={styles.statMeta}>
          <span>Tổng hóa đơn đã xuất</span>
          <strong>{stats.totalOrders.toLocaleString("vi-VN")} đơn</strong>
        </div>
      </div>

      <div className={styles.statCard}>
        <div className={`${styles.statIcon} ${styles.iconTeal}`}>
          <TrendingUp size={22} />
        </div>
        <div className={styles.statMeta}>
          <span>Giá trị trung bình / đơn</span>
          <strong>{stats.averageOrderValue.toLocaleString("vi-VN")} đ</strong>
        </div>
      </div>

      <div className={styles.statCard}>
        <div className={`${styles.statIcon} ${styles.iconAmber}`}>
          <CreditCard size={22} />
        </div>
        <div className={styles.statMeta}>
          <span>Tiền mặt / CK & Thẻ</span>
          <strong>
            {stats.cashRevenue.toLocaleString("vi-VN")} /{" "}
            {stats.nonCashRevenue.toLocaleString("vi-VN")} đ
          </strong>
        </div>
      </div>
    </div>
  );
};
