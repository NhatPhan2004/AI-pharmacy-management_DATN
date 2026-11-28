import React from "react";
import { Users, Pill } from "lucide-react";
import {
  IPosStaffSummaryItem,
  IPosTopProductItem,
} from "../hooks/usePosOrderHistory";
import styles from "../PosPage.module.scss";

interface Props {
  staffSummary: IPosStaffSummaryItem[];
  topProducts: IPosTopProductItem[];
}

export const PosAdminInsightsGrid: React.FC<Props> = ({
  staffSummary,
  topProducts,
}) => {
  return (
    <div className={styles.insightsGrid}>
      <div className={styles.insightCard}>
        <div className={styles.insightHeader}>
          <Users size={17} color="#073b3a" />
          <h4>Đối Soát Doanh Số Theo Dược Sĩ</h4>
        </div>

        {staffSummary.length === 0 ? (
          <div className={styles.emptySmall}>Chưa có dữ liệu đối soát.</div>
        ) : (
          <div className={styles.insightList}>
            {staffSummary.map((row) => (
              <div key={row.staffName} className={styles.insightRow}>
                <div>
                  <strong>{row.staffName}</strong>
                  <div className={styles.customerPhone}>
                    {row.orderCount} hóa đơn
                  </div>
                </div>
                <strong className={styles.amountCell}>
                  {row.totalRevenue.toLocaleString("vi-VN")} đ
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className={styles.insightCard}>
        <div className={styles.insightHeader}>
          <Pill size={17} color="#073b3a" />
          <h4>Top Thuốc Bán Chạy Tại Quầy</h4>
        </div>

        {topProducts.length === 0 ? (
          <div className={styles.emptySmall}>Chưa có dữ liệu bán thuốc.</div>
        ) : (
          <div className={styles.insightList}>
            {topProducts.map((prod, idx) => (
              <div key={`${prod.sku}-${idx}`} className={styles.insightRow}>
                <div>
                  <strong>
                    #{idx + 1} {prod.productName}
                  </strong>
                  <div className={styles.customerPhone}>
                    {prod.sku} • Đã xuất: {prod.totalBaseQtySold}{" "}
                    {prod.baseUnitName}
                  </div>
                </div>
                <strong className={styles.amountCell}>
                  {prod.totalRevenue.toLocaleString("vi-VN")} đ
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
