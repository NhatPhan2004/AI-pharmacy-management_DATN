import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

export interface ManagerAiOverviewQuery {
  leadTimeDays?: number;
  forecastCycleDays?: number;
  nearExpiryDays?: number;
}

export interface ExplainItemDto {
  type: 'ROP' | 'FEFO';
  id: string;
  leadTimeDays?: number;
  forecastCycleDays?: number;
}

export interface AiAssistantDto {
  question: string;
  leadTimeDays?: number;
  forecastCycleDays?: number;
  nearExpiryDays?: number;
}

export interface CreateReorderPlanDto {
  planCode?: string;
  createdBy?: number | null;
  approvedBy?: number | null;
  status?: string;
  aiExplanationSummary?: string;
  items: Array<{
    productId: number;
    forecastId?: number | null;
    currentStock: number;
    suggestedQuantity: number;
    algorithmReasoning: string;
  }>;
}

@Injectable()
export class AiService {
  constructor(private readonly dataSource: DataSource) {}

  private async safeQuery<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    try {
      const raw: unknown = await this.dataSource.query(sql, params);
      return Array.isArray(raw) ? (raw as T[]) : [];
    } catch {
      return [];
    }
  }

  private async upsertDemandForecast(params: {
    productId: string;
    forecastCycleDays: number;
    predictedQuantity: number;
    modelUsed: string;
    confidenceScore: number;
  }): Promise<number | null> {
    const prodIdNum = Number(params.productId);
    if (!Number.isFinite(prodIdNum) || prodIdNum <= 0) {
      return null;
    }

    try {
      const existing = await this.safeQuery<{ id: number | string }>(
        `
        SELECT id
        FROM demand_forecasts
        WHERE product_id = $1
          AND forecast_end_date >= CURRENT_DATE
        ORDER BY id DESC
        LIMIT 1
      `,
        [prodIdNum],
      );

      if (existing.length > 0) {
        const existingId = Number(existing[0].id);
        await this.dataSource.query(
          `
          UPDATE demand_forecasts
          SET
            forecast_start_date = CURRENT_DATE,
            forecast_end_date = CURRENT_DATE + ($1 || ' days')::interval,
            predicted_quantity = $2,
            model_used = $3,
            confidence_score = $4
          WHERE id = $5
          `,
          [
            params.forecastCycleDays,
            params.predictedQuantity,
            params.modelUsed,
            params.confidenceScore,
            existingId,
          ],
        );
        return existingId;
      }

      const inserted = await this.safeQuery<{ id: number | string }>(
        `
        INSERT INTO demand_forecasts (
          product_id,
          forecast_start_date,
          forecast_end_date,
          predicted_quantity,
          model_used,
          confidence_score,
          created_at
        )
        VALUES (
          $1,
          CURRENT_DATE,
          CURRENT_DATE + ($2 || ' days')::interval,
          $3,
          $4,
          $5,
          NOW()
        )
        RETURNING id
      `,
        [
          prodIdNum,
          params.forecastCycleDays,
          params.predictedQuantity,
          params.modelUsed,
          params.confidenceScore,
        ],
      );

      return inserted[0]?.id ? Number(inserted[0].id) : null;
    } catch {
      return null;
    }
  }

  async createReorderPlan(dto: CreateReorderPlanDto) {
    const planCode =
      dto.planCode?.trim() ||
      `ROP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Date.now().toString().slice(-4)}`;
    const status = dto.status?.trim() || 'APPROVED';
    const summary =
      dto.aiExplanationSummary?.trim() ||
      'Kế hoạch đề xuất nhập hàng sinh từ phân tích & dự báo AI.';

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const planRows: unknown = await queryRunner.query(
        `
        INSERT INTO reorder_plans (
          plan_code,
          created_by,
          approved_by,
          status,
          ai_explanation_summary,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, NOW())
        RETURNING id, plan_code, status, ai_explanation_summary, created_at
        `,
        [
          planCode,
          dto.createdBy ?? null,
          dto.approvedBy ?? null,
          status,
          summary,
        ],
      );

      const createdPlan = Array.isArray(planRows)
        ? (planRows[0] as Record<string, unknown>)
        : {};
      const planId = Number(createdPlan.id);

      for (const item of dto.items || []) {
        await queryRunner.query(
          `
          INSERT INTO reorder_plan_items (
            reorder_plan_id,
            product_id,
            forecast_id,
            current_stock,
            suggested_quantity,
            algorithm_reasoning
          )
          VALUES ($1, $2, $3, $4, $5, $6)
          `,
          [
            planId,
            Number(item.productId),
            item.forecastId ?? null,
            Math.round(Number(item.currentStock ?? 0)),
            Math.round(Number(item.suggestedQuantity ?? 0)),
            item.algorithmReasoning || '',
          ],
        );
      }

      await queryRunner.commitTransaction();

      return {
        success: true,
        plan: createdPlan,
        itemsCount: (dto.items || []).length,
      };
    } catch (err) {
      await queryRunner.rollbackTransaction();
      throw err;
    } finally {
      await queryRunner.release();
    }
  }

  async getRecentReorderPlans() {
    const plans = await this.safeQuery<{
      id: number | string;
      planCode: string;
      status: string;
      aiExplanationSummary: string | null;
      createdAt: string;
      itemsCount: number | string;
    }>(`
      SELECT
        rp.id,
        rp.plan_code AS "planCode",
        rp.status,
        rp.ai_explanation_summary AS "aiExplanationSummary",
        rp.created_at AS "createdAt",
        COUNT(rpi.id) AS "itemsCount"
      FROM reorder_plans rp
      LEFT JOIN reorder_plan_items rpi ON rpi.reorder_plan_id = rp.id
      GROUP BY rp.id, rp.plan_code, rp.status, rp.ai_explanation_summary, rp.created_at
      ORDER BY rp.id DESC
      LIMIT 15
    `);

    return { plans };
  }

  private async callExternalLlm(
    systemPrompt: string,
    userPrompt: string,
  ): Promise<string | null> {
    const apiUrl = process.env.AI_API_URL;
    const apiKey = process.env.AI_API_KEY;
    const model = process.env.AI_MODEL || 'gpt-4o-mini';

    if (!apiUrl || !apiKey) {
      return null;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.25,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });

      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = data?.choices?.[0]?.message?.content?.trim();
      return content || null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async loadRawOperationalData(nearExpiryDays: number) {
    const products = await this.safeQuery<{
      id: string;
      sku: string;
      name: string;
      categoryName: string | null;
      totalBaseStock: number | string;
      safetyStockThreshold: number | string | null;
      baseUnitName: string | null;
      sellingPrice: number | string | null;
    }>(`
      SELECT
        p.id,
        p.sku,
        p.name,
        c.name AS "categoryName",
        COALESCE(SUM(b.quantity_remaining), p.total_base_stock, 0) AS "totalBaseStock",
        COALESCE(p.safety_stock_threshold, 20) AS "safetyStockThreshold",
        COALESCE(p.base_unit_name, 'ĐV gốc') AS "baseUnitName",
        COALESCE(p.selling_price, p.base_selling_price, 0) AS "sellingPrice"
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN inventory_batches b ON b.product_id = p.id
      GROUP BY p.id, p.sku, p.name, c.name, p.total_base_stock, p.safety_stock_threshold, p.base_unit_name, p.selling_price, p.base_selling_price
      ORDER BY p.name ASC
    `);

    const batches = await this.safeQuery<{
      id: string;
      batchNumber: string;
      expiryDate: string;
      quantityRemaining: number | string;
      importPrice: number | string | null;
      productId: string;
      productName: string;
      sku: string;
      baseUnitName: string | null;
    }>(
      `
      SELECT
        b.id,
        b.batch_number AS "batchNumber",
        b.expiry_date AS "expiryDate",
        b.quantity_remaining AS "quantityRemaining",
        b.import_price AS "importPrice",
        p.id AS "productId",
        p.name AS "productName",
        p.sku,
        COALESCE(p.base_unit_name, 'ĐV gốc') AS "baseUnitName"
      FROM inventory_batches b
      INNER JOIN products p ON p.id = b.product_id
      WHERE b.quantity_remaining > 0
        AND b.expiry_date <= (CURRENT_DATE + ($1 || ' days')::interval)
      ORDER BY b.expiry_date ASC
      `,
      [nearExpiryDays],
    );

    const salesRows = await this.safeQuery<{
      productId: string;
      soldQty: number | string;
      orderCount: number | string;
      revenue: number | string;
    }>(`
      SELECT
        oi.product_id AS "productId",
        COALESCE(SUM(COALESCE(oi.base_quantity, oi.quantity)), 0) AS "soldQty",
        COUNT(DISTINCT o.id) AS "orderCount",
        COALESCE(SUM(oi.subtotal), 0) AS "revenue"
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      WHERE o.created_at >= (NOW() - INTERVAL '30 days')
      GROUP BY oi.product_id
    `);

    const orderSummary = await this.safeQuery<{
      orderCount: number | string;
      totalRevenue: number | string;
    }>(`
      SELECT
        COUNT(*) AS "orderCount",
        COALESCE(SUM(total_amount), 0) AS "totalRevenue"
      FROM orders
    `);

    return { products, batches, salesRows, orderSummary };
  }

  async getManagerOverview(query: ManagerAiOverviewQuery) {
    const leadTimeDays = Math.max(1, Number(query.leadTimeDays ?? 3));
    const forecastCycleDays = Math.max(
      1,
      Number(query.forecastCycleDays ?? 14),
    );
    const nearExpiryDays = Math.max(7, Number(query.nearExpiryDays ?? 90));

    const { products, batches, salesRows, orderSummary } =
      await this.loadRawOperationalData(nearExpiryDays);

    const salesMap = new Map<
      string,
      { soldQty: number; orderCount: number; revenue: number }
    >();
    for (const row of salesRows) {
      salesMap.set(String(row.productId), {
        soldQty: Number(row.soldQty ?? 0),
        orderCount: Number(row.orderCount ?? 0),
        revenue: Number(row.revenue ?? 0),
      });
    }

    const candidates = products
      .map((p) => {
        const prodIdStr = String(p.id);
        const currentStock = Number(p.totalBaseStock ?? 0);
        const safetyStock = Math.max(10, Number(p.safetyStockThreshold ?? 20));
        const unitName = p.baseUnitName || 'ĐV gốc';
        const sales = salesMap.get(prodIdStr) ?? {
          soldQty: 0,
          orderCount: 0,
          revenue: 0,
        };

        const avgDailyDemand = Number((sales.soldQty / 30).toFixed(2));
        const baseDemand = avgDailyDemand > 0 ? avgDailyDemand : 5;
        const trendFactor =
          sales.orderCount >= 15 ? 1.15 : sales.orderCount >= 5 ? 1.05 : 1.0;
        const forecastDailyDemand = Number(
          (baseDemand * trendFactor).toFixed(2),
        );
        const forecastCycleDemand = Math.ceil(
          forecastDailyDemand * forecastCycleDays,
        );
        const ropThreshold = Math.ceil(
          forecastDailyDemand * leadTimeDays + safetyStock,
        );
        const targetStock = forecastCycleDemand + safetyStock;
        const suggestedQty = Math.max(0, targetStock - currentStock);

        const rawPrice = Number(p.sellingPrice ?? 0);
        const unitPrice = rawPrice > 0 ? rawPrice : 2000;
        const estimatedCost = Math.round(suggestedQty * unitPrice * 0.75);

        let urgency: 'CRITICAL' | 'WARNING' | 'NORMAL' = 'NORMAL';
        if (currentStock <= safetyStock) urgency = 'CRITICAL';
        else if (currentStock <= ropThreshold) urgency = 'WARNING';

        const confidenceScore =
          sales.orderCount >= 15 ? 92 : sales.orderCount >= 5 ? 82 : 68;

        const aiExplain =
          `[Dự báo AI ${forecastCycleDays} ngày] Sức bán thực tế ~${baseDemand} ${unitName}/ngày ` +
          `(dự báo ~${forecastDailyDemand} ${unitName}/ngày, hệ số xu hướng x${trendFactor}). ` +
          `Tồn hiện tại ${currentStock} ${unitName}, ngưỡng ROP ${ropThreshold} ${unitName} (Lead Time ${leadTimeDays} ngày, tồn an toàn ${safetyStock} ${unitName}). ` +
          (suggestedQty > 0
            ? `Đề xuất nhập ${suggestedQty} ${unitName} để đáp ứng đủ chu kỳ dự báo và giữ an toàn kho.`
            : `Tồn kho hiện tại đủ đáp ứng ngưỡng an toàn trong chu kỳ hiện hành.`);

        return {
          id: prodIdStr,
          productId: prodIdStr,
          sku: p.sku,
          productName: p.name,
          categoryName: p.categoryName || 'Dược phẩm',
          unitName,
          unitPrice,
          currentStock,
          safetyStock,
          leadTimeDays,
          avgDailyDemand: baseDemand,
          forecastDailyDemand,
          forecastCycleDemand,
          ropThreshold,
          suggestedQty,
          estimatedCost,
          urgency,
          confidenceScore,
          forecastMethod: 'AI-Trend-Smoothing',
          confidenceLabel:
            sales.orderCount >= 5
              ? 'Cao (Dữ liệu POS)'
              : 'Trung bình (Baseline)',
          aiExplain,
        };
      })
      .filter((item) => item.urgency !== 'NORMAL' || item.suggestedQty > 0)
      .sort(
        (a, b) =>
          a.currentStock / Math.max(1, a.ropThreshold) -
          b.currentStock / Math.max(1, b.ropThreshold),
      );

    const reorderSuggestions = await Promise.all(
      candidates.map(async (item) => {
        const forecastId = await this.upsertDemandForecast({
          productId: item.productId,
          forecastCycleDays,
          predictedQuantity: item.forecastCycleDemand,
          modelUsed: item.forecastMethod,
          confidenceScore: item.confidenceScore,
        });
        return {
          ...item,
          forecastId,
        };
      }),
    );

    const now = Date.now();
    const fefoAlerts = batches
      .map((b) => {
        const expTime = new Date(b.expiryDate).getTime();
        const daysLeft = Math.ceil((expTime - now) / 86_400_000);
        const qty = Number(b.quantityRemaining ?? 0);
        const price = Number(b.importPrice ?? 0);
        const unitName = b.baseUnitName || 'ĐV gốc';
        const expiryRisk =
          daysLeft <= 0 ? 'EXPIRED' : daysLeft <= 30 ? 'HIGH' : 'MEDIUM';

        const aiExplain =
          daysLeft <= 0
            ? `[Cảnh báo FEFO] Lô ${b.batchNumber} (${b.productName}) đã hết hạn — cần ngưng bán và cách ly ngay để đảm bảo an toàn dược phẩm.`
            : `[Phân tích FEFO] Lô ${b.batchNumber} còn ${daysLeft} ngày sử dụng, tồn ${qty} ${unitName} (giá trị ước tính ~${Math.round(qty * price).toLocaleString('vi-VN')} đ). Ưu tiên đẩy xuất trước tại quầy POS theo nguyên tắc FEFO.`;

        return {
          id: String(b.id),
          batchNumber: b.batchNumber,
          productName: b.productName,
          sku: b.sku,
          expiryDate: b.expiryDate,
          daysLeft,
          quantityRemaining: qty,
          unitName,
          estimatedValue: Math.round(qty * price),
          expiryRisk,
          aiExplain,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);

    const criticalCount = reorderSuggestions.filter(
      (i) => i.urgency === 'CRITICAL',
    ).length;
    const highRiskFefo = fefoAlerts.filter((b) => b.daysLeft <= 30).length;

    const totalRevenue = Number(orderSummary[0]?.totalRevenue ?? 0);
    const totalOrders = Number(orderSummary[0]?.orderCount ?? 0);
    const totalStockValue = products.reduce((sum, p) => {
      const price =
        Number(p.sellingPrice ?? 0) > 0 ? Number(p.sellingPrice) : 2000;
      return sum + Number(p.totalBaseStock ?? 0) * price * 0.75;
    }, 0);

    const executiveSummary = `AI phân tích ${products.length} mặt hàng và ${totalOrders} đơn POS: có ${reorderSuggestions.length} mặt hàng cần chú ý nhập hàng (${criticalCount} mức nguy cấp dưới tồn an toàn) và ${fefoAlerts.length} lô cận hạn trong ${nearExpiryDays} ngày (${highRiskFefo} lô ≤ 30 ngày cần xử lý gấp).`;

    return {
      generatedAt: new Date().toISOString(),
      parameters: { leadTimeDays, forecastCycleDays, nearExpiryDays },
      totalRevenue,
      totalOrders,
      totalStockValue: Math.round(totalStockValue),
      productsCount: products.length,
      reorderSuggestions,
      fefoAlerts,
      executiveSummary,
    };
  }

  async getReorderPlanDetail(planId: number) {
    const planRows = await this.safeQuery<{
      id: number | string;
      planCode: string;
      status: string;
      aiExplanationSummary: string | null;
      createdAt: string;
    }>(
      `
      SELECT
        id,
        plan_code AS "planCode",
        status,
        ai_explanation_summary AS "aiExplanationSummary",
        created_at AS "createdAt"
      FROM reorder_plans
      WHERE id = $1
      LIMIT 1
      `,
      [planId],
    );

    const items = await this.safeQuery<{
      id: number | string;
      productId: number | string;
      sku: string;
      productName: string;
      unitName: string | null;
      forecastId: number | string | null;
      currentStock: number | string;
      suggestedQuantity: number | string;
      algorithmReasoning: string | null;
      predictedQuantity: number | string | null;
      confidenceScore: number | string | null;
      modelUsed: string | null;
    }>(
      `
      SELECT
        rpi.id,
        rpi.product_id AS "productId",
        p.sku,
        p.name AS "productName",
        COALESCE(p.base_unit_name, 'ĐV gốc') AS "unitName",
        rpi.forecast_id AS "forecastId",
        rpi.current_stock AS "currentStock",
        rpi.suggested_quantity AS "suggestedQuantity",
        rpi.algorithm_reasoning AS "algorithmReasoning",
        df.predicted_quantity AS "predictedQuantity",
        df.confidence_score AS "confidenceScore",
        df.model_used AS "modelUsed"
      FROM reorder_plan_items rpi
      INNER JOIN products p ON p.id = rpi.product_id
      LEFT JOIN demand_forecasts df ON df.id = rpi.forecast_id
      WHERE rpi.reorder_plan_id = $1
      ORDER BY rpi.id ASC
      `,
      [planId],
    );

    return {
      plan: planRows[0] ?? null,
      items,
    };
  }

  async explainItem(dto: ExplainItemDto) {
    const overview = await this.getManagerOverview({
      leadTimeDays: dto.leadTimeDays ?? 3,
      forecastCycleDays: dto.forecastCycleDays ?? 14,
    });

    if (dto.type === 'ROP') {
      const target =
        overview.reorderSuggestions.find(
          (i) => i.id === dto.id || i.productId === dto.id,
        ) ?? overview.reorderSuggestions[0];

      if (!target) {
        return {
          explanation:
            'Hiện không có mặt hàng nào vượt ngưỡng cảnh báo ROP cần phân tích sâu.',
        };
      }

      const llmText = await this.callExternalLlm(
        'Bạn là trợ lý phân tích chuỗi cung ứng nhà thuốc PharmAI. Trả lời ngắn gọn, rõ ràng bằng tiếng Việt dựa trên số liệu cung cấp.',
        `Phân tích mặt hàng ${target.productName} (${target.sku}): tồn kho ${target.currentStock} ${target.unitName}, ngưỡng ROP ${target.ropThreshold} ${target.unitName}, tồn an toàn ${target.safetyStock} ${target.unitName}, sức bán thực tế ${target.avgDailyDemand}/ngày, dự báo ${target.forecastDailyDemand}/ngày, Lead Time ${target.leadTimeDays} ngày, gợi ý nhập ${target.suggestedQty} ${target.unitName}. Đưa ra 2-3 ý hành động cụ thể cho Manager.`,
      );

      return {
        explanation: llmText || target.aiExplain,
        source: llmText ? 'LLM' : 'AI-Analytics-Engine',
      };
    }

    const batch =
      overview.fefoAlerts.find((b) => b.id === dto.id) ??
      overview.fefoAlerts[0];

    if (!batch) {
      return {
        explanation: 'Hiện không có lô hàng cận hạn nào cần cảnh báo FEFO.',
      };
    }

    const llmText = await this.callExternalLlm(
      'Bạn là chuyên gia quản lý tồn kho dược phẩm theo nguyên tắc FEFO. Trả lời ngắn gọn, thực tế bằng tiếng Việt.',
      `Phân tích lô ${batch.batchNumber} của ${batch.productName} (${batch.sku}): còn ${batch.daysLeft} ngày hết hạn, tồn ${batch.quantityRemaining} ${batch.unitName}, giá trị ước tính ${batch.estimatedValue.toLocaleString('vi-VN')} đ. Đề xuất cách xử lý FEFO tại nhà thuốc.`,
    );

    return {
      explanation: llmText || batch.aiExplain,
      source: llmText ? 'LLM' : 'AI-FEFO-Engine',
    };
  }

  async askAssistant(dto: AiAssistantDto) {
    const question = (dto.question || '').trim();
    const overview = await this.getManagerOverview({
      leadTimeDays: dto.leadTimeDays ?? 3,
      forecastCycleDays: dto.forecastCycleDays ?? 14,
      nearExpiryDays: dto.nearExpiryDays ?? 90,
    });

    const topRopText = overview.reorderSuggestions
      .slice(0, 5)
      .map(
        (i) =>
          `- ${i.productName} (${i.sku}): tồn ${i.currentStock}/${i.ropThreshold} ${i.unitName}, dự báo ${i.forecastDailyDemand}/ngày, gợi ý nhập +${i.suggestedQty} ${i.unitName} [${i.urgency}]`,
      )
      .join('\n');

    const topFefoText = overview.fefoAlerts
      .slice(0, 5)
      .map(
        (b) =>
          `- ${b.productName} | Lô ${b.batchNumber}: còn ${b.daysLeft} ngày, tồn ${b.quantityRemaining} ${b.unitName}`,
      )
      .join('\n');

    const llmAnswer = await this.callExternalLlm(
      'Bạn là Trợ lý AI ngôn ngữ cho Quản lý nhà thuốc PharmAI. Chỉ trả lời dựa trên dữ liệu vận hành được cung cấp, tiếng Việt tự nhiên, súc tích, có gạch đầu dòng rõ ràng.',
      `Câu hỏi của Manager: "${question || 'Tóm tắt tình hình tồn kho, nhập hàng và lô cận hạn hôm nay'}"\n\nDữ liệu ROP:\n${topRopText || 'Không có mặt hàng chạm ROP'}\n\nDữ liệu FEFO:\n${topFefoText || 'Không có lô cận hạn'}`,
    );

    if (llmAnswer) {
      return {
        answer: llmAnswer,
        source: 'LLM',
        suggestedReorders: overview.reorderSuggestions.slice(0, 4),
        fefoHighlights: overview.fefoAlerts.slice(0, 4),
      };
    }

    const lower = question.toLowerCase();
    let fallbackAnswer = `${overview.executiveSummary}\n`;

    if (
      lower.includes('hạn') ||
      lower.includes('fefo') ||
      lower.includes('hết hạn')
    ) {
      fallbackAnswer += topFefoText
        ? `\nCác lô cận hạn cần ưu tiên:\n${topFefoText}`
        : '\nHiện chưa có lô cận hạn nào trong ngưỡng theo dõi.';
    } else if (
      lower.includes('nhập') ||
      lower.includes('rop') ||
      lower.includes('hết hàng')
    ) {
      fallbackAnswer += topRopText
        ? `\nCác mặt hàng cần nhập bổ sung:\n${topRopText}`
        : '\nHiện chưa có mặt hàng nào chạm ngưỡng ROP.';
    } else {
      fallbackAnswer += `\nƯu tiên nhập hàng:\n${topRopText || '- Tồn kho ổn định'}\n\nƯu tiên FEFO:\n${topFefoText || '- Không có lô cận hạn gấp'}`;
    }

    return {
      answer: fallbackAnswer.trim(),
      source: 'AI-Data-Engine',
      suggestedReorders: overview.reorderSuggestions.slice(0, 4),
      fefoHighlights: overview.fefoAlerts.slice(0, 4),
    };
  }
}
