import {
  B2bCompany,
  B2bCompanyOrder,
  CUSTOMER_SOURCES,
  CustomerComplaintRecord,
  CustomerSource,
  CustomerSurveyRecord,
  EarlyWarningCaseRecord,
  EarlyWarningHandlingStatus,
  EarlyWarningSeverity,
  EarlyWarningThresholdConfig,
  EmailCampaignRecord,
  LoyaltyConfig,
  LoyaltyTier,
  MagnumCrmDatabase,
  MarketingCostRecord,
  WebsiteEngagementEvent,
} from '../types/crm';
import {
  DEFAULT_EARLY_WARNING_THRESHOLDS,
  DEFAULT_LOYALTY_CONFIG,
  formatIdr,
  inferCustomerSourceFromLeadSource,
  inferProvinceFromCity,
} from '../data/seedData';
import { parseCrmDateMs } from './analyticsEngine';

export type KpiPeriodPreset = 'all' | '30d' | '90d' | '1y' | 'custom';

export interface KpiMetricResult {
  key: string;
  label: string;
  pillar: 'Acquisition' | 'Retention' | 'Loyalty' | 'Engagement' | 'Satisfaction' | 'Location';
  value: number | null;
  displayValue: string;
  unit: '%' | 'IDR' | 'hari' | 'jam' | 'skor' | 'x' | 'pelanggan' | 'poin';
  prevValue: number | null;
  prevDisplayValue: string;
  deltaValue: number | null;
  deltaLabel: string;
  trendDirection: 'up' | 'down' | 'neutral';
  higherIsBetter: boolean;
  sampleSize: number;
  formula: string;
  dataSource: string;
  periodLabel: string;
  activeDefinition: string;
  limitationNote?: string;
}

export interface CustomerLoyaltyProfile {
  companyId: number;
  ptName: string;
  brandName: string;
  city: string;
  province: string;
  assignedStaff: string;
  customerSource: CustomerSource;
  isCustomer: boolean;
  prospectStatus: string;
  ordersCount: number;
  totalNetSpendIdr: number;
  realizedRevenueIdr: number;
  historicalClvIdr: number;
  avgOrderValueIdr: number | null;
  lastOrderMs: number | null;
  daysSinceLastOrder: number | null;
  recencyScore: number;
  frequencyScore: number;
  monetaryScore: number;
  loyaltyScore: number;
  tier: LoyaltyTier;
  potentiallyInactive: boolean;
  eligibleForPromoRecommendation: boolean;
  recommendationReason: string;
  approvedGoldDiscount15: boolean;
  approvedGoldDiscountBy?: string;
  approvedGoldDiscountAt?: string;
  orders: B2bCompanyOrder[];
}

export interface LocationTrendRow {
  locationKey: string;
  province: string;
  city: string;
  customersCount: number;
  uniqueBuyers: number;
  successfulOrdersCount: number;
  prevOrdersCount: number;
  totalRevenueIdr: number;
  prevRevenueIdr: number;
  revenueDeltaPct: number | null;
  purchaseFrequency: number | null;
  repeatPurchaseRatePct: number | null;
  retentionRatePct: number | null;
  averageOrderValueIdr: number | null;
  topProductName: string;
  topProductUnits: number;
  favoriteCategory: string;
}

export interface EvaluatedWarningItem {
  alertKey: string;
  companyId: number;
  companyName: string;
  issueType: string;
  decliningIndicator: string;
  prevValue: string;
  currValue: string;
  pctChange: number | null;
  severity: EarlyWarningSeverity;
  recommendedAction: string;
  alertDate: string;
  alertDateMs: number;
  handlingStatus: EarlyWarningHandlingStatus;
  handlingNotes: string;
  updatedBy?: string;
  activityHistory: Array<{ date: string; summary: string; channel: string }>;
}

export const ACTIVE_CUSTOMER_DEFINITION =
  'Pelanggan resmi (status Approved / isCustomer) atau entitas dengan minimal 1 transaksi berhasil (tidak dibatalkan) serta tidak diarsipkan.';

export function resolvePeriodWindow(
  preset: KpiPeriodPreset,
  customStart: string,
  customEnd: string,
  companies: B2bCompany[],
  nowMs: number = Date.now()
): {
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  periodLabel: string;
} {
  const endObj = new Date(nowMs);
  endObj.setHours(23, 59, 59, 999);
  let endMs = endObj.getTime();
  let startMs: number;
  let periodLabel: string;

  if (preset === '30d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 29);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    periodLabel = '30 Hari Terakhir';
  } else if (preset === '90d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 89);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    periodLabel = '90 Hari Terakhir';
  } else if (preset === '1y') {
    const s = new Date(endMs);
    s.setFullYear(s.getFullYear() - 1);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    periodLabel = '12 Bulan Terakhir';
  } else if (preset === 'custom' && customStart && customEnd) {
    const sParsed = Date.parse(`${customStart}T00:00:00+07:00`);
    const eParsed = Date.parse(`${customEnd}T23:59:59+07:00`);
    startMs = Number.isFinite(sParsed) ? sParsed : endMs - 89 * 86400000;
    endMs = Number.isFinite(eParsed) ? eParsed : endMs;
    if (startMs > endMs) [startMs, endMs] = [endMs, startMs];
    periodLabel = `${customStart} s/d ${customEnd}`;
  } else {
    let earliest = endMs - 179 * 86400000;
    for (const c of companies) {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      if (cMs < earliest) earliest = cMs;
      for (const o of c.orders || []) {
        const oMs = parseCrmDateMs(o.orderDate || o.createdAt, o.orderDateMs, nowMs);
        if (oMs < earliest) earliest = oMs;
      }
    }
    const s = new Date(earliest);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    periodLabel = 'Semua Periode Historis';
  }

  const durationMs = Math.max(86400000, endMs - startMs);
  const prevEndMs = startMs - 1;
  const prevStartMs = prevEndMs - durationMs;

  return { startMs, endMs, prevStartMs, prevEndMs, periodLabel };
}

function deduplicateSuccessfulOrders(
  companies: B2bCompany[],
  nowMs: number
): Array<{ company: B2bCompany; order: B2bCompanyOrder; orderMs: number }> {
  const seenKeys = new Set<string>();
  const rows: Array<{ company: B2bCompany; order: B2bCompanyOrder; orderMs: number }> = [];

  for (const company of companies) {
    if (company.isArchived) continue;
    for (const order of company.orders || []) {
      if (order.paymentStatus === 'Dibatalkan') continue;
      const dedupeKey = `${company.id}:${order.orderNumber || order.id}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      const orderMs = parseCrmDateMs(order.orderDate || order.createdAt, order.orderDateMs, nowMs);
      rows.push({ company, order, orderMs });
    }
  }
  return rows;
}

export function computeCustomerLoyaltyProfiles(
  db: MagnumCrmDatabase,
  nowMs: number = Date.now()
): CustomerLoyaltyProfile[] {
  const cfg: LoyaltyConfig = db.loyaltyConfig || DEFAULT_LOYALTY_CONFIG;
  const companies = db.b2bCompanies.filter((c) => !c.isArchived);
  const allValidOrders = deduplicateSuccessfulOrders(companies, nowMs);

  const ordersByComp = new Map<number, Array<{ order: B2bCompanyOrder; orderMs: number }>>();
  let maxMonetary = 0;
  let maxFrequency = 0;

  for (const row of allValidOrders) {
    const list = ordersByComp.get(row.company.id) || [];
    list.push({ order: row.order, orderMs: row.orderMs });
    ordersByComp.set(row.company.id, list);
  }

  for (const comp of companies) {
    const list = ordersByComp.get(comp.id) || [];
    const total = list.reduce((s, x) => s + x.order.netAmountIdr, 0);
    if (total > maxMonetary) maxMonetary = total;
    if (list.length > maxFrequency) maxFrequency = list.length;
  }

  const sortedRules = [...cfg.tierRules].sort((a, b) => b.minScore - a.minScore);
  const cycleDays = Math.max(60, cfg.furnitureInactivityCycleDays || 180);

  return companies.map((comp) => {
    const list = (ordersByComp.get(comp.id) || []).sort((a, b) => b.orderMs - a.orderMs);
    const ordersCount = list.length;
    const totalNetSpendIdr = list.reduce((s, x) => s + x.order.netAmountIdr, 0);
    const realizedRevenueIdr = list
      .filter(
        (x) =>
          x.order.paymentStatus === 'Lunas' ||
          x.order.paymentStatus === 'Termin' ||
          x.order.paymentStatus === 'Termin B2B'
      )
      .reduce((s, x) => s + x.order.netAmountIdr, 0);
    const lastOrderMs = list[0]?.orderMs ?? null;
    const daysSinceLastOrder =
      lastOrderMs !== null ? Math.max(0, Math.floor((nowMs - lastOrderMs) / 86400000)) : null;

    // Recency score tailored to furniture/interior procurement cycles
    let recencyScore = 0;
    if (daysSinceLastOrder !== null) {
      if (daysSinceLastOrder <= 30) recencyScore = 100;
      else if (daysSinceLastOrder <= 60) recencyScore = 85;
      else if (daysSinceLastOrder <= 120) recencyScore = 65;
      else if (daysSinceLastOrder <= cycleDays) recencyScore = 45;
      else recencyScore = 20;
    }

    const freqDenominator = Math.max(3, maxFrequency);
    const frequencyScore =
      ordersCount === 0 ? 0 : Math.min(100, Math.round((ordersCount / freqDenominator) * 100));

    const monetaryScore =
      maxMonetary <= 0 || totalNetSpendIdr <= 0
        ? 0
        : Math.min(100, Math.round((totalNetSpendIdr / maxMonetary) * 100));

    const loyaltyScore =
      ordersCount === 0
        ? 0
        : Math.round(
            (recencyScore * cfg.recencyWeight +
              frequencyScore * cfg.frequencyWeight +
              monetaryScore * cfg.monetaryWeight) /
              100
          );

    const matchedRule =
      sortedRules.find((r) => loyaltyScore >= r.minScore) ||
      sortedRules[sortedRules.length - 1];
    const tier: LoyaltyTier = ordersCount === 0 ? 'Bronze' : matchedRule?.tier || 'Bronze';

    const potentiallyInactive =
      comp.isCustomer &&
      daysSinceLastOrder !== null &&
      daysSinceLastOrder > Math.round(cycleDays * 0.67);

    const avgOrderValueIdr = ordersCount > 0 ? Math.round(totalNetSpendIdr / ordersCount) : null;

    // Historical CLV = realized avg spend * annualized order cadence (capped cleanly, transparently noted)
    const firstOrderMs = list[list.length - 1]?.orderMs ?? lastOrderMs;
    const spanYears =
      firstOrderMs !== null && lastOrderMs !== null
        ? Math.max(1, (lastOrderMs - firstOrderMs) / (365 * 86400000))
        : 1;
    const historicalClvIdr =
      ordersCount === 0
        ? 0
        : Math.round(totalNetSpendIdr * Math.min(3, Math.max(1, 1 / spanYears)));

    let eligibleForPromoRecommendation = false;
    let recommendationReason = 'Belum memenuhi syarat rekomendasi promo otomatis.';
    if (tier === 'Platinum' || tier === 'Gold') {
      eligibleForPromoRecommendation = true;
      recommendationReason =
        tier === 'Gold'
          ? 'Pelanggan Gold aktif — layak direkomendasikan diskon khusus 15% (wajib persetujuan admin).'
          : 'Pelanggan Platinum bernilai tinggi — layak menerima benefit retainer & prioritas desain.';
    } else if (potentiallyInactive) {
      eligibleForPromoRecommendation = true;
      recommendationReason = `Tidak ada transaksi selama ${daysSinceLastOrder} hari (mendekati siklus ${cycleDays} hari) — rekomendasikan promo reaktivasi.`;
    }

    return {
      companyId: comp.id,
      ptName: comp.ptName,
      brandName: comp.brandName,
      city: comp.city,
      province: comp.province || inferProvinceFromCity(comp.city),
      assignedStaff: comp.assignedStaff,
      customerSource: comp.customerSource || inferCustomerSourceFromLeadSource(comp.leadSource),
      isCustomer: comp.isCustomer,
      prospectStatus: comp.prospectStatus,
      ordersCount,
      totalNetSpendIdr,
      realizedRevenueIdr,
      historicalClvIdr,
      avgOrderValueIdr,
      lastOrderMs,
      daysSinceLastOrder,
      recencyScore,
      frequencyScore,
      monetaryScore,
      loyaltyScore,
      tier,
      potentiallyInactive,
      eligibleForPromoRecommendation,
      recommendationReason,
      approvedGoldDiscount15: Boolean(comp.approvedGoldDiscount15),
      approvedGoldDiscountBy: comp.approvedGoldDiscountBy,
      approvedGoldDiscountAt: comp.approvedGoldDiscountAt,
      orders: list.map((x) => x.order),
    };
  });
}

export function computeLocationTrends(
  db: MagnumCrmDatabase,
  filters: {
    period: KpiPeriodPreset;
    customStart: string;
    customEnd: string;
    province: string;
    city: string;
    category: string;
    productId: string;
  },
  nowMs: number = Date.now()
): {
  rows: LocationTrendRow[];
  periodLabel: string;
  provinces: string[];
  cities: string[];
  categories: string[];
  totalCustomersInScope: number;
  totalOrdersInScope: number;
  totalRevenueInScope: number;
} {
  const { startMs, endMs, prevStartMs, prevEndMs, periodLabel } = resolvePeriodWindow(
    filters.period,
    filters.customStart,
    filters.customEnd,
    db.b2bCompanies,
    nowMs
  );

  const productCatById = new Map<number, string>();
  const productCatByName = new Map<string, string>();
  for (const p of db.products) {
    productCatById.set(p.id, p.category);
    productCatByName.set(p.name.toLowerCase(), p.category);
  }

  const allCompanies = db.b2bCompanies.filter((c) => !c.isArchived);
  const provinces = Array.from(
    new Set(allCompanies.map((c) => c.province || inferProvinceFromCity(c.city)))
  ).sort();
  const cities = Array.from(
    new Set(
      allCompanies
        .filter((c) => filters.province === 'ALL' || (c.province || inferProvinceFromCity(c.city)) === filters.province)
        .map((c) => c.city)
    )
  ).sort();
  const categories = Array.from(new Set(db.products.map((p) => p.category))).sort();

  const scopedCompanies = allCompanies.filter((c) => {
    const prov = c.province || inferProvinceFromCity(c.city);
    if (filters.province !== 'ALL' && prov !== filters.province) return false;
    if (filters.city !== 'ALL' && c.city !== filters.city) return false;
    return true;
  });

  const validOrders = deduplicateSuccessfulOrders(scopedCompanies, nowMs).filter(({ order }) => {
    if (filters.productId !== 'ALL' && String(order.productId || '') !== filters.productId) {
      return false;
    }
    const cat =
      (order.productId ? productCatById.get(order.productId) : undefined) ||
      productCatByName.get(order.productName.toLowerCase()) ||
      'Lainnya';
    if (filters.category !== 'ALL' && cat !== filters.category) return false;
    return true;
  });

  const byLocMap = new Map<
    string,
    {
      province: string;
      city: string;
      companies: B2bCompany[];
      currOrders: Array<{ company: B2bCompany; order: B2bCompanyOrder; orderMs: number }>;
      prevOrders: Array<{ company: B2bCompany; order: B2bCompanyOrder; orderMs: number }>;
    }
  >();

  for (const c of scopedCompanies) {
    const province = c.province || inferProvinceFromCity(c.city);
    const city = c.city || 'Lainnya';
    const key = `${province}::${city}`;
    const entry = byLocMap.get(key) || {
      province,
      city,
      companies: [],
      currOrders: [],
      prevOrders: [],
    };
    entry.companies.push(c);
    byLocMap.set(key, entry);
  }

  for (const item of validOrders) {
    const province = item.company.province || inferProvinceFromCity(item.company.city);
    const city = item.company.city || 'Lainnya';
    const key = `${province}::${city}`;
    const entry = byLocMap.get(key);
    if (!entry) continue;
    if (item.orderMs >= startMs && item.orderMs <= endMs) {
      entry.currOrders.push(item);
    } else if (item.orderMs >= prevStartMs && item.orderMs <= prevEndMs) {
      entry.prevOrders.push(item);
    }
  }

  const cycleDays = db.loyaltyConfig?.furnitureInactivityCycleDays || 180;
  const rows: LocationTrendRow[] = [];

  for (const [locationKey, entry] of byLocMap.entries()) {
    const buyersCurr = new Map<number, number>();
    const prodUnits = new Map<string, number>();
    const catUnits = new Map<string, number>();
    let totalRevenueIdr = 0;

    for (const { company, order } of entry.currOrders) {
      buyersCurr.set(company.id, (buyersCurr.get(company.id) || 0) + 1);
      totalRevenueIdr += order.netAmountIdr;
      prodUnits.set(order.productName, (prodUnits.get(order.productName) || 0) + order.qty);
      const cat =
        (order.productId ? productCatById.get(order.productId) : undefined) ||
        productCatByName.get(order.productName.toLowerCase()) ||
        'Konsultansi & Furnitur';
      catUnits.set(cat, (catUnits.get(cat) || 0) + order.qty);
    }

    const prevRevenueIdr = entry.prevOrders.reduce((s, x) => s + x.order.netAmountIdr, 0);
    const uniqueBuyers = buyersCurr.size;
    const successfulOrdersCount = entry.currOrders.length;
    const repeatBuyers = Array.from(buyersCurr.values()).filter((cnt) => cnt > 1).length;

    // Cohort retention for this region
    const initialCustomers = entry.companies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      return c.isCustomer && cMs < startMs;
    });
    const newCustomers = entry.companies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      return c.isCustomer && cMs >= startMs && cMs <= endMs;
    }).length;
    const activeEndCustomers = entry.companies.filter((c) => {
      if (!c.isCustomer) return false;
      const compOrders = (c.orders || []).filter((o) => o.paymentStatus !== 'Dibatalkan');
      if (compOrders.length === 0) return true;
      const latestMs = Math.max(
        ...compOrders.map((o) => parseCrmDateMs(o.orderDate || o.createdAt, o.orderDateMs, nowMs))
      );
      return endMs - latestMs <= cycleDays * 86400000;
    }).length;

    const retentionRatePct =
      initialCustomers.length > 0
        ? Math.min(
            100,
            Math.max(
              0,
              Math.round(((activeEndCustomers - newCustomers) / initialCustomers.length) * 1000) / 10
            )
          )
        : null;

    const sortedProds = Array.from(prodUnits.entries()).sort((a, b) => b[1] - a[1]);
    const sortedCats = Array.from(catUnits.entries()).sort((a, b) => b[1] - a[1]);

    rows.push({
      locationKey,
      province: entry.province,
      city: entry.city,
      customersCount: entry.companies.length,
      uniqueBuyers,
      successfulOrdersCount,
      prevOrdersCount: entry.prevOrders.length,
      totalRevenueIdr,
      prevRevenueIdr,
      revenueDeltaPct:
        prevRevenueIdr > 0
          ? Math.round(((totalRevenueIdr - prevRevenueIdr) / prevRevenueIdr) * 1000) / 10
          : null,
      purchaseFrequency:
        uniqueBuyers > 0 ? Math.round((successfulOrdersCount / uniqueBuyers) * 100) / 100 : null,
      repeatPurchaseRatePct:
        uniqueBuyers > 0 ? Math.round((repeatBuyers / uniqueBuyers) * 1000) / 10 : null,
      retentionRatePct,
      averageOrderValueIdr:
        successfulOrdersCount > 0 ? Math.round(totalRevenueIdr / successfulOrdersCount) : null,
      topProductName: sortedProds[0]?.[0] || 'Belum ada data',
      topProductUnits: sortedProds[0]?.[1] || 0,
      favoriteCategory: sortedCats[0]?.[0] || 'Belum ada data',
    });
  }

  rows.sort((a, b) => b.totalRevenueIdr - a.totalRevenueIdr || b.customersCount - a.customersCount);

  return {
    rows,
    periodLabel,
    provinces,
    cities,
    categories,
    totalCustomersInScope: scopedCompanies.length,
    totalOrdersInScope: rows.reduce((s, r) => s + r.successfulOrdersCount, 0),
    totalRevenueInScope: rows.reduce((s, r) => s + r.totalRevenueIdr, 0),
  };
}

export function evaluateEarlyWarnings(
  db: MagnumCrmDatabase,
  nowMs: number = Date.now()
): {
  warnings: EvaluatedWarningItem[];
  countsBySeverity: Record<EarlyWarningSeverity, number>;
} {
  const th: EarlyWarningThresholdConfig =
    db.earlyWarningThresholds || DEFAULT_EARLY_WARNING_THRESHOLDS;
  const profiles = computeCustomerLoyaltyProfiles(db, nowMs);
  const savedCaseByKey = new Map<string, EarlyWarningCaseRecord>(
    (db.earlyWarningCases || []).map((c) => [c.alertKey, c])
  );
  const compById = new Map(db.b2bCompanies.map((c) => [c.id, c]));
  const warnings: EvaluatedWarningItem[] = [];

  const todayStr = new Date(nowMs).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const makeItem = (
    alertKey: string,
    companyId: number,
    companyName: string,
    issueType: string,
    decliningIndicator: string,
    prevValue: string,
    currValue: string,
    pctChange: number | null,
    severity: EarlyWarningSeverity,
    recommendedAction: string
  ): EvaluatedWarningItem => {
    const saved = savedCaseByKey.get(alertKey);
    const comp = compById.get(companyId);
    const activityHistory = (comp?.activities || []).slice(0, 5).map((a) => ({
      date: a.createdAt,
      summary: a.summary,
      channel: a.channel,
    }));
    return {
      alertKey,
      companyId,
      companyName,
      issueType,
      decliningIndicator,
      prevValue,
      currValue,
      pctChange,
      severity,
      recommendedAction,
      alertDate: saved?.alertDate || todayStr,
      alertDateMs: saved?.alertDateMs || nowMs,
      handlingStatus: saved?.handlingStatus || 'Baru',
      handlingNotes: saved?.handlingNotes || '',
      updatedBy: saved?.updatedBy,
      activityHistory,
    };
  };

  // 1. Per-customer signals respecting furniture procurement cycle
  for (const p of profiles) {
    const comp = compById.get(p.companyId);
    if (!comp) continue;

    // Signal A: Loyal customer (Gold/Platinum) inactivity
    if (
      (p.tier === 'Gold' || p.tier === 'Platinum') &&
      p.daysSinceLastOrder !== null &&
      p.daysSinceLastOrder >= th.loyalInactivityDays
    ) {
      warnings.push(
        makeItem(
          `loyal-inactive:${p.companyId}`,
          p.companyId,
          p.ptName,
          'Pelanggan Loyal Mulai Tidak Aktif',
          `Hari sejak transaksi terakhir (Tier ${p.tier})`,
          `< ${th.loyalInactivityDays} hari`,
          `${p.daysSinceLastOrder} hari`,
          Math.round(((p.daysSinceLastOrder - th.loyalInactivityDays) / th.loyalInactivityDays) * 100),
          p.daysSinceLastOrder >= th.furnitureInactivityDays ? 'Critical' : 'Warning',
          `Jadwalkan kunjungan konsultan senior & evaluasi penawaran khusus loyalitas (${p.tier}).`
        )
      );
    } else if (
      p.isCustomer &&
      p.daysSinceLastOrder !== null &&
      p.daysSinceLastOrder >= th.furnitureInactivityDays
    ) {
      // Signal B: Furniture cycle non-repeat risk
      warnings.push(
        makeItem(
          `cycle-inactivity:${p.companyId}`,
          p.companyId,
          p.ptName,
          'Melewati Siklus Pembelian Furnitur Tanpa Repeat Order',
          'Siklus tidak aktif pembelian',
          `< ${th.furnitureInactivityDays} hari`,
          `${p.daysSinceLastOrder} hari`,
          Math.round(((p.daysSinceLastOrder - th.furnitureInactivityDays) / th.furnitureInactivityDays) * 100),
          'Warning',
          'Kirim katalog produk baru atau tawarkan layanan audit/refurbishment ruang.'
        )
      );
    }

    // Signal C: Purchase frequency drop 90d vs previous 90d
    const currStart = nowMs - 90 * 86400000;
    const prevStart = currStart - 90 * 86400000;
    const validOrders = (comp.orders || []).filter((o) => o.paymentStatus !== 'Dibatalkan');
    const currCount = validOrders.filter((o) => o.orderDateMs >= currStart).length;
    const prevCount = validOrders.filter(
      (o) => o.orderDateMs >= prevStart && o.orderDateMs < currStart
    ).length;
    if (prevCount >= 2 && currCount < prevCount) {
      const dropPct = Math.round(((prevCount - currCount) / prevCount) * 100);
      if (dropPct >= th.frequencyDropPct) {
        warnings.push(
          makeItem(
            `freq-drop:${p.companyId}`,
            p.companyId,
            p.ptName,
            'Penurunan Frekuensi Pembelian (90 Hari)',
            'Jumlah transaksi per 90 hari',
            `${prevCount} transaksi`,
            `${currCount} transaksi`,
            -dropPct,
            dropPct >= 50 ? 'Critical' : 'Warning',
            'Hubungi kontak pembelian untuk meninjau kebutuhan proyek kuartal berjalan.'
          )
        );
      }
    }

    // Signal D: Activity drop (no CRM activity in 60 days while customer is active)
    if (p.isCustomer) {
      const latestActMs =
        comp.activities.length > 0
          ? Math.max(
              ...comp.activities.map((a) => parseCrmDateMs(a.createdAt, undefined, nowMs))
            )
          : comp.createdAtMs || 0;
      const daysNoAct = Math.floor((nowMs - latestActMs) / 86400000);
      if (daysNoAct >= 60 && comp.activities.length > 0) {
        warnings.push(
          makeItem(
            `activity-drop:${p.companyId}`,
            p.companyId,
            p.ptName,
            'Penurunan Aktivitas Komunikasi Pelanggan',
            'Jarak komunikasi terakhir tim',
            '< 60 hari',
            `${daysNoAct} hari`,
            null,
            'Informasi',
            'Jadwalkan check-in rutin atau kirim pembaruan portofolio furnitur.'
          )
        );
      }
    }
  }

  // 2. Portfolio-level Email Open Rate & Complaint Escalation Alerts (only when real data exists)
  const campaigns = db.emailCampaigns || [];
  if (campaigns.length >= 2) {
    const sortedCamps = [...campaigns].sort((a, b) => b.sentAtMs - a.sentAtMs);
    const latest = sortedCamps[0];
    const prev = sortedCamps[1];
    if (latest.trackingSupported && prev.trackingSupported && latest.sentCount > 0 && prev.sentCount > 0) {
      const prevOpen = (prev.openedCount / prev.sentCount) * 100;
      const currOpen = (latest.openedCount / latest.sentCount) * 100;
      if (prevOpen > 0 && prevOpen - currOpen >= th.emailOpenDropPct) {
        warnings.push(
          makeItem(
            `email-open-drop:${latest.id}`,
            0,
            'Seluruh Segmen Email',
            'Penurunan Engagement Email Kampanye',
            'Email Open Rate',
            `${prevOpen.toFixed(1)}%`,
            `${currOpen.toFixed(1)}%`,
            Math.round(((currOpen - prevOpen) / prevOpen) * 100),
            'Warning',
            'Evaluasi subjek email, segmentasi tier, dan waktu pengiriman kampanye berikutnya.'
          )
        );
      }
    }
  }

  const openComplaints = (db.customerComplaints || []).filter((c) => c.status !== 'Selesai');
  if (openComplaints.length > 0) {
    const compGrouped = new Map<number, CustomerComplaintRecord[]>();
    for (const c of openComplaints) {
      const arr = compGrouped.get(c.companyId) || [];
      arr.push(c);
      compGrouped.set(c.companyId, arr);
    }
    for (const [companyId, tickets] of compGrouped.entries()) {
      warnings.push(
        makeItem(
          `complaint-open:${companyId}`,
          companyId,
          tickets[0].ptName,
          'Keluhan Pelanggan Membutuhkan Penyelesaian',
          'Tiket keluhan aktif',
          '0 tiket terbuka',
          `${tickets.length} tiket (${tickets[0].category})`,
          null,
          tickets.length >= 2 ? 'Critical' : 'Warning',
          'Prioritaskan eskalasi penyelesaian keluhan agar tidak memicu churn.'
        )
      );
    }
  }

  const severityRank: Record<EarlyWarningSeverity, number> = {
    Critical: 0,
    Warning: 1,
    Informasi: 2,
  };
  warnings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  const countsBySeverity: Record<EarlyWarningSeverity, number> = {
    Informasi: warnings.filter((w) => w.severity === 'Informasi').length,
    Warning: warnings.filter((w) => w.severity === 'Warning').length,
    Critical: warnings.filter((w) => w.severity === 'Critical').length,
  };

  return { warnings, countsBySeverity };
}

export interface FullCrmKpiSuite {
  periodLabel: string;
  segmentLabel: string;
  startMs: number;
  endMs: number;
  activeCustomersCount: number;
  realizedRevenueIdr: number;
  priorityKpis: KpiMetricResult[];
  pillars: {
    acquisition: KpiMetricResult[];
    retention: KpiMetricResult[];
    loyalty: KpiMetricResult[];
    engagement: KpiMetricResult[];
    satisfaction: KpiMetricResult[];
  };
  tierDistribution: Array<{ tier: LoyaltyTier; count: number; pct: number }>;
  sourceDistribution: Array<{ source: CustomerSource; count: number; revenueIdr: number }>;
  trendSeries: Array<{
    label: string;
    newCustomers: number;
    ordersCount: number;
    revenueIdr: number;
    repeatRatePct: number;
  }>;
  loyaltyProfiles: CustomerLoyaltyProfile[];
}

function fmtPct(v: number | null): string {
  return v === null ? 'Belum ada data' : `${v.toFixed(1)}%`;
}

function fmtNumber(v: number | null, suffix = ''): string {
  return v === null ? 'Belum ada data' : `${v.toLocaleString('id-ID')}${suffix ? ` ${suffix}` : ''}`;
}

export function computeFullCrmKpiSuite(
  db: MagnumCrmDatabase,
  options: {
    period: KpiPeriodPreset;
    customStart: string;
    customEnd: string;
    segment: 'ALL' | LoyaltyTier | CustomerSource;
  },
  nowMs: number = Date.now()
): FullCrmKpiSuite {
  const profiles = computeCustomerLoyaltyProfiles(db, nowMs);
  const profileById = new Map(profiles.map((p) => [p.companyId, p]));

  const filteredCompanies = db.b2bCompanies.filter((c) => {
    if (c.isArchived) return false;
    if (options.segment === 'ALL') return true;
    if (['Bronze', 'Silver', 'Gold', 'Platinum'].includes(options.segment)) {
      return profileById.get(c.id)?.tier === options.segment;
    }
    const src = c.customerSource || inferCustomerSourceFromLeadSource(c.leadSource);
    return src === options.segment;
  });

  const { startMs, endMs, prevStartMs, prevEndMs, periodLabel } = resolvePeriodWindow(
    options.period,
    options.customStart,
    options.customEnd,
    filteredCompanies,
    nowMs
  );

  const cycleDays = db.loyaltyConfig?.furnitureInactivityCycleDays || 180;
  const scopedIds = new Set(filteredCompanies.map((c) => c.id));
  const validOrders = deduplicateSuccessfulOrders(filteredCompanies, nowMs);

  const currOrders = validOrders.filter((o) => o.orderMs >= startMs && o.orderMs <= endMs);
  const prevOrders = validOrders.filter((o) => o.orderMs >= prevStartMs && o.orderMs <= prevEndMs);

  // Helper to evaluate acquisition/retention/order stats for any window [wStart, wEnd]
  const calcWindowStats = (wStart: number, wEnd: number, ordersInWin: typeof currOrders) => {
    const newCusts = filteredCompanies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      return c.isCustomer && cMs >= wStart && cMs <= wEnd;
    });
    const startCusts = filteredCompanies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      return c.isCustomer && cMs < wStart;
    });
    const activeEndCusts = filteredCompanies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      if (!c.isCustomer || cMs > wEnd) return false;
      const cOrders = (c.orders || []).filter(
        (o) =>
          o.paymentStatus !== 'Dibatalkan' &&
          parseCrmDateMs(o.orderDate || o.createdAt, o.orderDateMs, nowMs) <= wEnd
      );
      if (cOrders.length === 0) return wEnd - cMs <= cycleDays * 86400000;
      const latestMs = Math.max(
        ...cOrders.map((o) => parseCrmDateMs(o.orderDate || o.createdAt, o.orderDateMs, nowMs))
      );
      return wEnd - latestMs <= cycleDays * 86400000;
    });

    const lostCustsCount = startCusts.filter((c) => {
      const cOrders = (c.orders || []).filter(
        (o) =>
          o.paymentStatus !== 'Dibatalkan' &&
          parseCrmDateMs(o.orderDate || o.createdAt, o.orderDateMs, nowMs) <= wEnd
      );
      if (cOrders.length === 0) return wEnd - parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs) > cycleDays * 86400000;
      const latestMs = Math.max(
        ...cOrders.map((o) => parseCrmDateMs(o.orderDate || o.createdAt, o.orderDateMs, nowMs))
      );
      return wEnd - latestMs > cycleDays * 86400000;
    }).length;

    const retentionRate =
      startCusts.length > 0
        ? Math.min(100, Math.max(0, ((activeEndCusts.length - newCusts.length) / startCusts.length) * 100))
        : null;
    const churnRate =
      startCusts.length > 0 ? Math.min(100, Math.max(0, (lostCustsCount / startCusts.length) * 100)) : null;

    const ordersByBuyer = new Map<number, number[]>();
    let totalNet = 0;
    for (const row of ordersInWin) {
      totalNet += row.order.netAmountIdr;
      const arr = ordersByBuyer.get(row.company.id) || [];
      arr.push(row.orderMs);
      ordersByBuyer.set(row.company.id, arr);
    }
    const uniqueBuyers = ordersByBuyer.size;
    const repeatBuyers = Array.from(ordersByBuyer.values()).filter((a) => a.length > 1).length;
    const repeatRate = uniqueBuyers > 0 ? (repeatBuyers / uniqueBuyers) * 100 : null;
    const purchaseFreq = uniqueBuyers > 0 ? ordersInWin.length / uniqueBuyers : null;
    const aov = ordersInWin.length > 0 ? totalNet / ordersInWin.length : null;

    const gapDays: number[] = [];
    for (const dates of ordersByBuyer.values()) {
      if (dates.length < 2) continue;
      const sorted = [...dates].sort((a, b) => a - b);
      for (let i = 1; i < sorted.length; i++) {
        gapDays.push((sorted[i] - sorted[i - 1]) / 86400000);
      }
    }
    const avgTimeBetween =
      gapDays.length > 0 ? gapDays.reduce((s, d) => s + d, 0) / gapDays.length : null;

    // Lead conversion
    const leadsInWin = filteredCompanies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      return cMs >= wStart && cMs <= wEnd;
    });
    const convertedInWin = leadsInWin.filter((c) => c.isCustomer);
    const leadConvRate =
      leadsInWin.length > 0 ? (convertedInWin.length / leadsInWin.length) * 100 : null;
    const convDays = convertedInWin
      .map((c) => {
        const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
        const aMs = parseCrmDateMs(c.approvedAt, c.approvedAtMs, nowMs);
        return Math.max(0, (aMs - cMs) / 86400000);
      })
      .filter((d) => Number.isFinite(d));
    const avgLeadToCustDays =
      convDays.length > 0 ? convDays.reduce((s, d) => s + d, 0) / convDays.length : null;

    // CAC from marketingCosts
    const costsInWin = (db.marketingCosts || []).filter(
      (m: MarketingCostRecord) => m.periodDateMs >= wStart && m.periodDateMs <= wEnd
    );
    const totalMktCost = costsInWin.reduce((s, m) => s + m.amountIdr, 0);
    const cac = costsInWin.length > 0 && newCusts.length > 0 ? totalMktCost / newCusts.length : null;

    return {
      newCustsCount: newCusts.length,
      startCustsCount: startCusts.length,
      activeEndCount: activeEndCusts.length,
      retentionRate,
      churnRate,
      uniqueBuyers,
      repeatRate,
      purchaseFreq,
      aov,
      avgTimeBetween,
      leadConvRate,
      leadsCount: leadsInWin.length,
      avgLeadToCustDays,
      cac,
      costsCount: costsInWin.length,
      totalNet,
    };
  };

  const currWin = calcWindowStats(startMs, endMs, currOrders);
  const prevWin = calcWindowStats(prevStartMs, prevEndMs, prevOrders);

  // Helper to construct metric card with delta
  const makeMetric = (
    partial: Omit<
      KpiMetricResult,
      | 'displayValue'
      | 'prevDisplayValue'
      | 'deltaValue'
      | 'deltaLabel'
      | 'trendDirection'
      | 'periodLabel'
      | 'activeDefinition'
    > & { formatFn: (v: number | null) => string }
  ): KpiMetricResult => {
    const delta =
      partial.value !== null && partial.prevValue !== null ? partial.value - partial.prevValue : null;
    let trendDirection: 'up' | 'down' | 'neutral' = 'neutral';
    let deltaLabel = 'Belum ada pembanding';
    if (delta !== null) {
      if (Math.abs(delta) < 0.01) {
        trendDirection = 'neutral';
        deltaLabel = 'Stabil (0%)';
      } else {
        trendDirection = delta > 0 ? 'up' : 'down';
        const sign = delta > 0 ? '+' : '';
        if (partial.unit === 'IDR') {
          deltaLabel = `${sign}${formatIdr(Math.round(delta))}`;
        } else {
          deltaLabel = `${sign}${delta.toFixed(1)} ${partial.unit === '%' ? 'pp' : partial.unit}`;
        }
      }
    }
    return {
      key: partial.key,
      label: partial.label,
      pillar: partial.pillar,
      value: partial.value,
      displayValue: partial.formatFn(partial.value),
      unit: partial.unit,
      prevValue: partial.prevValue,
      prevDisplayValue: partial.formatFn(partial.prevValue),
      deltaValue: delta,
      deltaLabel,
      trendDirection,
      higherIsBetter: partial.higherIsBetter,
      sampleSize: partial.sampleSize,
      formula: partial.formula,
      dataSource: partial.dataSource,
      periodLabel,
      activeDefinition: ACTIVE_CUSTOMER_DEFINITION,
      limitationNote: partial.limitationNote,
    };
  };

  // Loyalty & Redemption stats
  const scopedProfiles = profiles.filter((p) => scopedIds.has(p.companyId));
  const avgLoyaltyScore =
    scopedProfiles.length > 0
      ? scopedProfiles.reduce((s, p) => s + p.loyaltyScore, 0) / scopedProfiles.length
      : null;
  const avgClv =
    scopedProfiles.filter((p) => p.ordersCount > 0).length > 0
      ? scopedProfiles
          .filter((p) => p.ordersCount > 0)
          .reduce((s, p) => s + p.historicalClvIdr, 0) /
        scopedProfiles.filter((p) => p.ordersCount > 0).length
      : null;

  const coupons = (db.couponRedemptions || []).filter(
    (c) => scopedIds.has(c.companyId) && c.issuedAtMs >= startMs && c.issuedAtMs <= endMs
  );
  const discountCoupons = coupons.filter((c) => c.kind === 'discount');
  const rewardCoupons = coupons.filter((c) => c.kind === 'reward');
  const discountRedemptionRate =
    discountCoupons.length > 0
      ? (discountCoupons.filter((c) => c.status === 'Digunakan').length / discountCoupons.length) * 100
      : null;
  const rewardRedemptionRate =
    rewardCoupons.length > 0
      ? (rewardCoupons.filter((c) => c.status === 'Digunakan').length / rewardCoupons.length) * 100
      : null;

  // Email & Website Engagement stats
  const campaigns = (db.emailCampaigns || []).filter(
    (e: EmailCampaignRecord) => e.sentAtMs >= startMs && e.sentAtMs <= endMs
  );
  const prevCampaigns = (db.emailCampaigns || []).filter(
    (e: EmailCampaignRecord) => e.sentAtMs >= prevStartMs && e.sentAtMs <= prevEndMs
  );

  const calcEmailStats = (list: EmailCampaignRecord[]) => {
    const sent = list.reduce((s, c) => s + c.sentCount, 0);
    const failed = list.reduce((s, c) => s + c.failedCount, 0);
    const trackableSent = list.filter((c) => c.trackingSupported).reduce((s, c) => s + c.sentCount, 0);
    const opened = list.filter((c) => c.trackingSupported).reduce((s, c) => s + c.openedCount, 0);
    const clicked = list.filter((c) => c.trackingSupported).reduce((s, c) => s + c.clickedCount, 0);
    const responded = list.reduce((s, c) => s + c.respondedCount, 0);
    const converted = list.reduce((s, c) => s + c.convertedCount, 0);
    return {
      deliveryRate: sent + failed > 0 ? (sent / (sent + failed)) * 100 : null,
      openRate: trackableSent > 0 ? (opened / trackableSent) * 100 : null,
      ctr: trackableSent > 0 ? (clicked / trackableSent) * 100 : null,
      responseRate: sent > 0 ? (responded / sent) * 100 : null,
      conversionRate: sent > 0 ? (converted / sent) * 100 : null,
      sent,
      trackableSent,
    };
  };
  const currEmail = calcEmailStats(campaigns);
  const prevEmail = calcEmailStats(prevCampaigns);

  const webEvents = (db.websiteEngagementEvents || []).filter(
    (w: WebsiteEngagementEvent) =>
      w.createdAtMs >= startMs &&
      w.createdAtMs <= endMs &&
      (!w.companyId || scopedIds.has(w.companyId))
  );
  const interactiveWebCount = webEvents.filter((w) =>
    ['promo_click', 'wishlist_add', 'cart_add'].includes(w.eventType)
  ).length;
  const webEngagementRate =
    webEvents.length > 0 ? (interactiveWebCount / webEvents.length) * 100 : null;

  // Satisfaction & Complaints stats
  const surveys = (db.customerSurveys || []).filter(
    (s: CustomerSurveyRecord) =>
      scopedIds.has(s.companyId) && s.surveyDateMs >= startMs && s.surveyDateMs <= endMs
  );
  const prevSurveys = (db.customerSurveys || []).filter(
    (s: CustomerSurveyRecord) =>
      scopedIds.has(s.companyId) && s.surveyDateMs >= prevStartMs && s.surveyDateMs <= prevEndMs
  );
  const calcSurveyStats = (list: CustomerSurveyRecord[]) => {
    if (list.length === 0) return { csat: null, nps: null, ces: null };
    const csat = list.reduce((s, x) => s + x.csatScore, 0) / list.length;
    const promoters = list.filter((x) => x.npsScore >= 9).length;
    const detractors = list.filter((x) => x.npsScore <= 6).length;
    const nps = ((promoters - detractors) / list.length) * 100;
    const ces = list.reduce((s, x) => s + x.cesScore, 0) / list.length;
    return { csat, nps, ces };
  };
  const currSurvey = calcSurveyStats(surveys);
  const prevSurvey = calcSurveyStats(prevSurveys);

  const complaints = (db.customerComplaints || []).filter(
    (c: CustomerComplaintRecord) =>
      scopedIds.has(c.companyId) && c.openedAtMs >= startMs && c.openedAtMs <= endMs
  );
  const prevComplaints = (db.customerComplaints || []).filter(
    (c: CustomerComplaintRecord) =>
      scopedIds.has(c.companyId) && c.openedAtMs >= prevStartMs && c.openedAtMs <= prevEndMs
  );
  const complaintRate =
    complaints.length > 0 && currOrders.length > 0
      ? (complaints.length / currOrders.length) * 100
      : complaints.length > 0 && filteredCompanies.length > 0
      ? (complaints.length / filteredCompanies.length) * 100
      : null;

  const calcResolutionHours = (list: CustomerComplaintRecord[]) => {
    const resolved = list.filter((c) => c.status === 'Selesai' && typeof c.resolvedAtMs === 'number');
    if (resolved.length === 0) return null;
    const totalHours = resolved.reduce(
      (s, c) => s + Math.max(0, ((c.resolvedAtMs as number) - c.openedAtMs) / 3600000),
      0
    );
    return totalHours / resolved.length;
  };
  const currResHours = calcResolutionHours(complaints);
  const prevResHours = calcResolutionHours(prevComplaints);

  // Build individual KPI records
  const mNewCustomers = makeMetric({
    key: 'new_customers',
    label: 'New Customers',
    pillar: 'Acquisition',
    value: currWin.newCustsCount,
    prevValue: prevWin.newCustsCount,
    unit: 'pelanggan',
    higherIsBetter: true,
    sampleSize: currWin.newCustsCount,
    formula: 'Jumlah pelanggan resmi (isCustomer) dengan tanggal masuk dalam periode',
    dataSource: 'b2bCompanies (createdAtMs / approvedAtMs)',
    formatFn: (v) => fmtNumber(v, 'pelanggan'),
  });

  const mCac = makeMetric({
    key: 'cac',
    label: 'Customer Acquisition Cost (CAC)',
    pillar: 'Acquisition',
    value: currWin.cac,
    prevValue: prevWin.cac,
    unit: 'IDR',
    higherIsBetter: false,
    sampleSize: currWin.costsCount,
    formula: 'Total biaya akuisisi pemasaran / Jumlah pelanggan baru',
    dataSource: 'marketingCosts & b2bCompanies',
    limitationNote: currWin.costsCount === 0 ? 'Belum ada catatan biaya akuisisi pada periode ini.' : undefined,
    formatFn: (v) => (v === null ? 'Belum ada data' : formatIdr(Math.round(v))),
  });

  const mLeadConv = makeMetric({
    key: 'lead_conversion_rate',
    label: 'Lead Conversion Rate',
    pillar: 'Acquisition',
    value: currWin.leadConvRate,
    prevValue: prevWin.leadConvRate,
    unit: '%',
    higherIsBetter: true,
    sampleSize: currWin.leadsCount,
    formula: '(Jumlah prospek disetujui / Total prospek periode) × 100%',
    dataSource: 'b2bCompanies',
    formatFn: fmtPct,
  });

  const mLeadTime = makeMetric({
    key: 'lead_to_customer_time',
    label: 'Lead-to-Customer Time',
    pillar: 'Acquisition',
    value: currWin.avgLeadToCustDays,
    prevValue: prevWin.avgLeadToCustDays,
    unit: 'hari',
    higherIsBetter: false,
    sampleSize: currWin.newCustsCount,
    formula: 'Rata-rata selisih hari (approvedAtMs - createdAtMs)',
    dataSource: 'b2bCompanies',
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(1)} hari`),
  });

  const mRetention = makeMetric({
    key: 'customer_retention_rate',
    label: 'Customer Retention Rate',
    pillar: 'Retention',
    value: currWin.retentionRate,
    prevValue: prevWin.retentionRate,
    unit: '%',
    higherIsBetter: true,
    sampleSize: currWin.startCustsCount,
    formula: '((Pelanggan akhir periode - Pelanggan baru) / Pelanggan awal periode) × 100%',
    dataSource: `b2bCompanies & orders (siklus aktif ${cycleDays} hari)`,
    limitationNote: currWin.startCustsCount === 0 ? 'Belum ada basis pelanggan awal sebelum periode dimulai.' : undefined,
    formatFn: fmtPct,
  });

  const mChurn = makeMetric({
    key: 'customer_churn_rate',
    label: 'Customer Churn Rate',
    pillar: 'Retention',
    value: currWin.churnRate,
    prevValue: prevWin.churnRate,
    unit: '%',
    higherIsBetter: false,
    sampleSize: currWin.startCustsCount,
    formula: `(Pelanggan tidak aktif > ${cycleDays} hari / Pelanggan awal periode) × 100%`,
    dataSource: `b2bCompanies & orders (batas siklus furnitur ${cycleDays} hari)`,
    formatFn: fmtPct,
  });

  const mRepeat = makeMetric({
    key: 'repeat_purchase_rate',
    label: 'Repeat Purchase Rate',
    pillar: 'Retention',
    value: currWin.repeatRate,
    prevValue: prevWin.repeatRate,
    unit: '%',
    higherIsBetter: true,
    sampleSize: currWin.uniqueBuyers,
    formula: '(Pelanggan transaksi > 1x / Total pelanggan yang membeli) × 100%',
    dataSource: 'b2bCompanies[].orders (non-Dibatalkan)',
    formatFn: fmtPct,
  });

  const mFrequency = makeMetric({
    key: 'purchase_frequency',
    label: 'Purchase Frequency',
    pillar: 'Retention',
    value: currWin.purchaseFreq,
    prevValue: prevWin.purchaseFreq,
    unit: 'x',
    higherIsBetter: true,
    sampleSize: currOrders.length,
    formula: 'Jumlah transaksi berhasil / Jumlah pelanggan unik',
    dataSource: 'b2bCompanies[].orders',
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(2)}x`),
  });

  const mTimeBetween = makeMetric({
    key: 'time_between_purchases',
    label: 'Time Between Purchases',
    pillar: 'Retention',
    value: currWin.avgTimeBetween,
    prevValue: prevWin.avgTimeBetween,
    unit: 'hari',
    higherIsBetter: false,
    sampleSize: currWin.uniqueBuyers,
    formula: 'Rata-rata selisih hari antar pembelian berurutan per pelanggan',
    dataSource: 'b2bCompanies[].orders',
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(1)} hari`),
  });

  const mClv = makeMetric({
    key: 'clv',
    label: 'Customer Lifetime Value (CLV)',
    pillar: 'Loyalty',
    value: avgClv,
    prevValue: null,
    unit: 'IDR',
    higherIsBetter: true,
    sampleSize: scopedProfiles.filter((p) => p.ordersCount > 0).length,
    formula: 'Estimasi historis: Rata-rata nilai belanja aktual pelanggan × proyeksi siklus tahunan (maks. 3x)',
    dataSource: 'b2bCompanies[].orders (terpisah dari pendapatan terealisasi)',
    limitationNote: 'Nilai CLV merupakan estimasi historis, bukan pendapatan kas yang sudah terealisasi.',
    formatFn: (v) => (v === null ? 'Belum ada data' : formatIdr(Math.round(v))),
  });

  const mLoyaltyScore = makeMetric({
    key: 'loyalty_score',
    label: 'Customer Loyalty Score',
    pillar: 'Loyalty',
    value: avgLoyaltyScore,
    prevValue: null,
    unit: 'poin',
    higherIsBetter: true,
    sampleSize: scopedProfiles.length,
    formula: 'Rata-rata skor RFM terbobot (Recency 30% + Frequency 35% + Monetary 35%)',
    dataSource: 'b2bCompanies & orders',
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(1)} / 100`),
  });

  const mDiscountRedemp = makeMetric({
    key: 'discount_redemption_rate',
    label: 'Discount Redemption Rate',
    pillar: 'Loyalty',
    value: discountRedemptionRate,
    prevValue: null,
    unit: '%',
    higherIsBetter: true,
    sampleSize: discountCoupons.length,
    formula: '(Jumlah kupon diskon digunakan / Jumlah kupon diskon diterbitkan) × 100%',
    dataSource: 'couponRedemptions (kind = discount)',
    formatFn: fmtPct,
  });

  const mRewardRedemp = makeMetric({
    key: 'reward_redemption_rate',
    label: 'Reward Redemption Rate',
    pillar: 'Loyalty',
    value: rewardRedemptionRate,
    prevValue: null,
    unit: '%',
    higherIsBetter: true,
    sampleSize: rewardCoupons.length,
    formula: '(Jumlah reward digunakan / Jumlah reward diterbitkan) × 100%',
    dataSource: 'couponRedemptions (kind = reward)',
    formatFn: fmtPct,
  });

  const mEmailOpen = makeMetric({
    key: 'email_open_rate',
    label: 'Email Open Rate',
    pillar: 'Engagement',
    value: currEmail.openRate,
    prevValue: prevEmail.openRate,
    unit: '%',
    higherIsBetter: true,
    sampleSize: currEmail.trackableSent,
    formula: '(Email yang dibuka / Email terkirim yang dapat dilacak) × 100%',
    dataSource: 'emailCampaigns (trackingSupported = true)',
    formatFn: fmtPct,
  });

  const mEmailCtr = makeMetric({
    key: 'email_ctr',
    label: 'Email Click-Through Rate',
    pillar: 'Engagement',
    value: currEmail.ctr,
    prevValue: prevEmail.ctr,
    unit: '%',
    higherIsBetter: true,
    sampleSize: currEmail.trackableSent,
    formula: '(Email yang menghasilkan klik / Email terkirim) × 100%',
    dataSource: 'emailCampaigns',
    formatFn: fmtPct,
  });

  const mWebEng = makeMetric({
    key: 'website_engagement_rate',
    label: 'Website Engagement Rate',
    pillar: 'Engagement',
    value: webEngagementRate,
    prevValue: null,
    unit: '%',
    higherIsBetter: true,
    sampleSize: webEvents.length,
    formula: '(Interaksi klik promo + wishlist + keranjang / Total event website) × 100%',
    dataSource: 'websiteEngagementEvents',
    formatFn: fmtPct,
  });

  const mCustResponse = makeMetric({
    key: 'customer_response_rate',
    label: 'Customer Response Rate',
    pillar: 'Engagement',
    value: currEmail.responseRate,
    prevValue: prevEmail.responseRate,
    unit: '%',
    higherIsBetter: true,
    sampleSize: currEmail.sent,
    formula: '(Pelanggan merespons kampanye / Email terkirim) × 100%',
    dataSource: 'emailCampaigns',
    formatFn: fmtPct,
  });

  const mCampConv = makeMetric({
    key: 'campaign_conversion_rate',
    label: 'Campaign Conversion Rate',
    pillar: 'Engagement',
    value: currEmail.conversionRate,
    prevValue: prevEmail.conversionRate,
    unit: '%',
    higherIsBetter: true,
    sampleSize: currEmail.sent,
    formula: '(Konversi transaksi kampanye / Email terkirim) × 100%',
    dataSource: 'emailCampaigns',
    formatFn: fmtPct,
  });

  const mCsat = makeMetric({
    key: 'csat',
    label: 'Customer Satisfaction Score (CSAT)',
    pillar: 'Satisfaction',
    value: currSurvey.csat,
    prevValue: prevSurvey.csat,
    unit: 'skor',
    higherIsBetter: true,
    sampleSize: surveys.length,
    formula: 'Total skor kepuasan (skala 1–5) / Total respons valid',
    dataSource: 'customerSurveys',
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(2)} / 5`),
  });

  const mNps = makeMetric({
    key: 'nps',
    label: 'Net Promoter Score (NPS)',
    pillar: 'Satisfaction',
    value: currSurvey.nps,
    prevValue: prevSurvey.nps,
    unit: 'poin',
    higherIsBetter: true,
    sampleSize: surveys.length,
    formula: '% Promoter (skor 9–10) - % Detractor (skor 0–6)',
    dataSource: 'customerSurveys',
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(1)}`),
  });

  const mCes = makeMetric({
    key: 'ces',
    label: 'Customer Effort Score (CES)',
    pillar: 'Satisfaction',
    value: currSurvey.ces,
    prevValue: prevSurvey.ces,
    unit: 'skor',
    higherIsBetter: true,
    sampleSize: surveys.length,
    formula: 'Total skor kemudahan layanan (skala 1–5) / Total respons valid',
    dataSource: 'customerSurveys',
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(2)} / 5`),
  });

  const mComplaintRate = makeMetric({
    key: 'complaint_rate',
    label: 'Complaint Rate',
    pillar: 'Satisfaction',
    value: complaintRate,
    prevValue: null,
    unit: '%',
    higherIsBetter: false,
    sampleSize: complaints.length,
    formula: '(Jumlah keluhan masuk / Jumlah transaksi berhasil) × 100%',
    dataSource: 'customerComplaints & orders',
    formatFn: fmtPct,
  });

  const mComplaintResTime = makeMetric({
    key: 'complaint_resolution_time',
    label: 'Complaint Resolution Time',
    pillar: 'Satisfaction',
    value: currResHours,
    prevValue: prevResHours,
    unit: 'jam',
    higherIsBetter: false,
    sampleSize: complaints.filter((c) => c.status === 'Selesai').length,
    formula: 'Total waktu penyelesaian keluhan / Jumlah keluhan diselesaikan',
    dataSource: 'customerComplaints',
    formatFn: (v) => (v === null ? 'Belum ada data' : `${v.toFixed(1)} jam`),
  });

  // Tier Distribution
  const tierDistribution: Array<{ tier: LoyaltyTier; count: number; pct: number }> = (
    ['Platinum', 'Gold', 'Silver', 'Bronze'] as LoyaltyTier[]
  ).map((tier) => {
    const count = scopedProfiles.filter((p) => p.tier === tier).length;
    return {
      tier,
      count,
      pct: scopedProfiles.length > 0 ? Math.round((count / scopedProfiles.length) * 1000) / 10 : 0,
    };
  });

  // Source Distribution
  const sourceDistribution = CUSTOMER_SOURCES.map((source) => {
    const matched = filteredCompanies.filter(
      (c) => (c.customerSource || inferCustomerSourceFromLeadSource(c.leadSource)) === source
    );
    const revenueIdr = matched.reduce(
      (sum, c) =>
        sum +
        (c.orders || [])
          .filter((o) => o.paymentStatus !== 'Dibatalkan')
          .reduce((os, o) => os + o.netAmountIdr, 0),
      0
    );
    return { source, count: matched.length, revenueIdr };
  }).filter((s) => s.count > 0 || s.source === 'Belum Diketahui');

  // 6-Bucket KPI Trend Series across [startMs, endMs]
  const bucketsCount = 6;
  const bucketSpan = Math.max(86400000, Math.floor((endMs - startMs) / bucketsCount));
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const trendSeries = Array.from({ length: bucketsCount }, (_, idx) => {
    const bStart = startMs + idx * bucketSpan;
    const bEnd = idx === bucketsCount - 1 ? endMs : bStart + bucketSpan - 1;
    const d = new Date(bEnd);
    const label = `${d.getDate()} ${months[d.getMonth()]}`;
    const bOrders = currOrders.filter((o) => o.orderMs >= bStart && o.orderMs <= bEnd);
    const bCusts = filteredCompanies.filter((c) => {
      const cMs = parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs);
      return c.isCustomer && cMs >= bStart && cMs <= bEnd;
    }).length;
    const buyersMap = new Map<number, number>();
    let rev = 0;
    for (const o of bOrders) {
      rev += o.order.netAmountIdr;
      buyersMap.set(o.company.id, (buyersMap.get(o.company.id) || 0) + 1);
    }
    const rep = Array.from(buyersMap.values()).filter((x) => x > 1).length;
    return {
      label,
      newCustomers: bCusts,
      ordersCount: bOrders.length,
      revenueIdr: rev,
      repeatRatePct: buyersMap.size > 0 ? Math.round((rep / buyersMap.size) * 1000) / 10 : 0,
    };
  });

  return {
    periodLabel,
    segmentLabel: options.segment === 'ALL' ? 'Semua Segmen Pelanggan' : options.segment,
    startMs,
    endMs,
    activeCustomersCount: currWin.activeEndCount,
    realizedRevenueIdr: currWin.totalNet,
    priorityKpis: [
      mNewCustomers,
      mRetention,
      mRepeat,
      mChurn,
      mClv,
      mLoyaltyScore,
      mCsat,
      mComplaintResTime,
    ],
    pillars: {
      acquisition: [mNewCustomers, mCac, mLeadConv, mLeadTime],
      retention: [mRetention, mChurn, mRepeat, mFrequency, mTimeBetween],
      loyalty: [mClv, mLoyaltyScore, mDiscountRedemp, mRewardRedemp],
      engagement: [mEmailOpen, mEmailCtr, mWebEng, mCustResponse, mCampConv],
      satisfaction: [mCsat, mNps, mCes, mComplaintRate, mComplaintResTime],
    },
    tierDistribution,
    sourceDistribution,
    trendSeries,
    loyaltyProfiles: scopedProfiles,
  };
}
