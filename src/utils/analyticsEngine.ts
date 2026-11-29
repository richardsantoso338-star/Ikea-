import {
  B2bCompany,
  B2cCustomer,
  Complaint,
  MagnumCrmDatabase,
  StoreOrder,
} from '../types/crm';

export type AnalyticsPeriod = '7d' | '30d' | '1y' | 'custom';

export type AnalyticsCategory =
  | 'sales'
  | 'customers'
  | 'complaints'
  | 'products'
  | 'transactions'
  | 'activity'
  | 'service';

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  januari: 0,
  january: 0,
  feb: 1,
  februari: 1,
  february: 1,
  mar: 2,
  maret: 2,
  march: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  june: 5,
  jul: 6,
  juli: 6,
  july: 6,
  agu: 7,
  agustus: 7,
  aug: 7,
  august: 7,
  sep: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  des: 11,
  desember: 11,
  dec: 11,
  december: 11,
};

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function parseCrmDateMs(
  rawDate?: string,
  explicitMs?: number,
  nowMs: number = Date.now()
): number {
  if (typeof explicitMs === 'number' && Number.isFinite(explicitMs) && explicitMs > 0) {
    return explicitMs;
  }
  if (!rawDate || !rawDate.trim()) return nowMs;
  const trimmed = rawDate.trim();
  const lower = trimmed.toLowerCase();

  if (lower.includes('baru saja') || lower.includes('hari ini') || lower === 'today') {
    return nowMs;
  }

  // ISO yyyy-mm-dd
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const dt = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3]),
      12,
      0,
      0
    );
    if (!Number.isNaN(dt.getTime())) return dt.getTime();
  }

  // Indonesian / English readable format: "25 Nov 2026, 10:15" or "12 Okt 2026"
  const textMatch = trimmed.match(
    /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[,\s]+(\d{1,2})[:.](\d{2}))?/
  );
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthKey = textMatch[2].toLowerCase();
    const monthIdx = MONTH_MAP[monthKey];
    const year = Number(textMatch[3]);
    const hour = textMatch[4] ? Number(textMatch[4]) : 12;
    const min = textMatch[5] ? Number(textMatch[5]) : 0;
    if (monthIdx !== undefined) {
      const dt = new Date(year, monthIdx, day, hour, min, 0);
      if (!Number.isNaN(dt.getTime())) return dt.getTime();
    }
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? nowMs : parsed;
}

export function formatShortDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${SHORT_MONTHS_ID[d.getMonth()]}`;
}

export function formatMonthYear(ms: number): string {
  const d = new Date(ms);
  return `${SHORT_MONTHS_ID[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
}

export function toInputDateValue(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface TimeBucket {
  label: string;
  startMs: number;
  endMs: number;
}

export function computePeriodRange(
  period: AnalyticsPeriod,
  customStart: string,
  customEnd: string,
  referenceNowMs: number
): {
  startMs: number;
  endMs: number;
  prevStartMs: number;
  prevEndMs: number;
  buckets: TimeBucket[];
  rangeLabel: string;
} {
  const endOfRefDay = new Date(referenceNowMs);
  endOfRefDay.setHours(23, 59, 59, 999);
  let endMs = endOfRefDay.getTime();
  let startMs: number;
  let rangeLabel: string;

  if (period === '7d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 6);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '7 Hari Terakhir';
  } else if (period === '30d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 29);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '30 Hari Terakhir';
  } else if (period === '1y') {
    const s = new Date(endMs);
    s.setMonth(s.getMonth() - 11, 1);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '12 Bulan Terakhir';
  } else {
    const parsedStart = customStart ? new Date(`${customStart}T00:00:00`).getTime() : NaN;
    const parsedEnd = customEnd ? new Date(`${customEnd}T23:59:59.999`).getTime() : NaN;
    if (!Number.isNaN(parsedStart) && !Number.isNaN(parsedEnd) && parsedStart <= parsedEnd) {
      startMs = parsedStart;
      endMs = parsedEnd;
    } else {
      const s = new Date(endMs);
      s.setDate(s.getDate() - 29);
      s.setHours(0, 0, 0, 0);
      startMs = s.getTime();
    }
    rangeLabel = `${formatShortDate(startMs)} – ${formatShortDate(endMs)}`;
  }

  const spanMs = Math.max(86400000, endMs - startMs);
  const prevEndMs = startMs - 1;
  const prevStartMs = prevEndMs - spanMs;

  const buckets: TimeBucket[] = [];

  if (period === '1y' || (period === 'custom' && spanMs > 90 * 86400000)) {
    const cursor = new Date(startMs);
    cursor.setDate(1);
    cursor.setHours(0, 0, 0, 0);
    while (cursor.getTime() <= endMs && buckets.length < 18) {
      const bStart = Math.max(startMs, cursor.getTime());
      const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      const bEnd = Math.min(endMs, nextMonth.getTime() - 1);
      buckets.push({
        label: formatMonthYear(bStart),
        startMs: bStart,
        endMs: bEnd,
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
  } else {
    const totalDays = Math.max(1, Math.round((endMs - startMs) / 86400000) + 1);
    const bucketCount = totalDays <= 10 ? totalDays : totalDays <= 35 ? 6 : 8;
    const stepMs = (endMs - startMs + 1) / bucketCount;
    for (let i = 0; i < bucketCount; i++) {
      const bStart = Math.round(startMs + i * stepMs);
      const bEnd = i === bucketCount - 1 ? endMs : Math.round(startMs + (i + 1) * stepMs - 1);
      const label =
        totalDays <= 10
          ? formatShortDate(bStart)
          : `${formatShortDate(bStart)}-${new Date(bEnd).getDate()}`;
      buckets.push({ label, startMs: bStart, endMs: bEnd });
    }
  }

  return { startMs, endMs, prevStartMs, prevEndMs, buckets, rangeLabel };
}

export interface SalesSeriesPoint {
  label: string;
  revenue: number;
  prevRevenue: number;
  transactions: number;
  itemsSold: number;
  orders: StoreOrder[];
}

export interface CustomerSeriesPoint {
  label: string;
  newCustomers: number;
  cumulativeCustomers: number;
  newB2c: number;
  newB2b: number;
}

export interface ComplaintSeriesPoint {
  label: string;
  total: number;
  resolved: number;
  pending: number;
  complaints: Complaint[];
}

export interface ProductPerformanceRow {
  productId: number;
  name: string;
  category: string;
  unitsSold: number;
  revenue: number;
  currentStock: number;
}

export interface SliceDetailItem {
  key: string;
  label: string;
  value: number;
  secondaryValue?: number;
  color: string;
  description: string;
}

export interface StaffPerformanceRow {
  staffId: string;
  assignedCount: number;
  resolvedCount: number;
  openCount: number;
  avgResolutionHours: number | null;
}

export interface CrmAnalyticsSnapshot {
  rangeLabel: string;
  startMs: number;
  endMs: number;
  // Core KPIs (strictly derived from real DB)
  totalCustomersAll: number;
  totalB2cCustomers: number;
  totalB2bCustomers: number;
  newCustomersInPeriod: number;
  activeCustomersCount: number;
  inactiveCustomersCount: number;
  totalOrdersInPeriod: number;
  paidOrdersInPeriod: number;
  totalUnitsSoldInPeriod: number;
  totalRevenueInPeriod: number;
  prevRevenueInPeriod: number;
  revenueDeltaPct: number | null;
  totalComplaintsInPeriod: number;
  unresolvedComplaintsInPeriod: number;
  resolvedComplaintsInPeriod: number;
  rejectedComplaintsInPeriod: number;
  avgResolutionHours: number | null;
  satisfactionAvg: number | null;
  satisfactionSampleCount: number;
  // Series & Charts
  salesSeries: SalesSeriesPoint[];
  customerSeries: CustomerSeriesPoint[];
  complaintSeries: ComplaintSeriesPoint[];
  complaintCategorySlices: SliceDetailItem[];
  complaintStatusSlices: SliceDetailItem[];
  transactionStatusSlices: SliceDetailItem[];
  paymentMethodSlices: SliceDetailItem[];
  topProducts: ProductPerformanceRow[];
  purchaseFrequencyBuckets: { label: string; count: number; detail: string }[];
  activityMetrics: {
    totalActivities: number;
    completedFollowUps: number;
    pendingFollowUps: number;
    repeatCustomersCount: number;
    b2cActivitiesCount: number;
    b2bActivitiesCount: number;
  };
  staffPerformance: StaffPerformanceRow[];
  b2bPipelineValueIdr: number;
  b2bConvertedCount: number;
  b2bProspectsCount: number;
}

export function computeCrmAnalytics(
  db: MagnumCrmDatabase,
  period: AnalyticsPeriod,
  customStart: string,
  customEnd: string
): CrmAnalyticsSnapshot {
  const nowMs = Date.now();
  const { startMs, endMs, prevStartMs, prevEndMs, buckets, rangeLabel } =
    computePeriodRange(period, customStart, customEnd, nowMs);

  const inRange = (ms: number) => ms >= startMs && ms <= endMs;
  const inPrevRange = (ms: number) => ms >= prevStartMs && ms <= prevEndMs;

  // 1. Orders with resolved timestamps
  const timedOrders = db.orders.map((o) => ({
    order: o,
    ms: parseCrmDateMs(o.createdAt, o.createdAtMs, nowMs),
  }));
  const ordersInPeriod = timedOrders.filter((x) => inRange(x.ms));
  const ordersInPrev = timedOrders.filter((x) => inPrevRange(x.ms));

  const paidOrdersPeriod = ordersInPeriod.filter((x) => x.order.paymentStatus === 'Lunas');
  const paidOrdersPrev = ordersInPrev.filter((x) => x.order.paymentStatus === 'Lunas');

  const totalRevenueInPeriod = paidOrdersPeriod.reduce((s, x) => s + x.order.totalAmount, 0);
  const prevRevenueInPeriod = paidOrdersPrev.reduce((s, x) => s + x.order.totalAmount, 0);
  const revenueDeltaPct =
    prevRevenueInPeriod > 0
      ? Math.round(((totalRevenueInPeriod - prevRevenueInPeriod) / prevRevenueInPeriod) * 100)
      : null;

  const totalUnitsSoldInPeriod = paidOrdersPeriod.reduce(
    (s, x) => s + x.order.items.reduce((isum, i) => isum + i.qty, 0),
    0
  );

  // 2. Customers (B2C + B2B non-archived)
  const activeB2bList = db.b2bCompanies.filter((c) => !c.isArchived);
  const timedB2c = db.b2cCustomers.map((c) => ({
    customer: c,
    ms: parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs),
  }));
  const timedB2b = activeB2bList.map((c) => ({
    company: c,
    ms: parseCrmDateMs(c.createdAt, c.createdAtMs, nowMs),
  }));

  const newB2cInPeriod = timedB2c.filter((x) => inRange(x.ms));
  const newB2bInPeriod = timedB2b.filter((x) => inRange(x.ms));
  const newCustomersInPeriod = newB2cInPeriod.length + newB2bInPeriod.length;

  const activeCustomersCount =
    db.b2cCustomers.filter((c) => c.crmStatus === 'Active').length +
    activeB2bList.filter((c) => c.isCustomer).length;
  const inactiveCustomersCount = db.b2cCustomers.filter(
    (c) => c.crmStatus !== 'Active'
  ).length;

  // 3. Complaints in period
  const timedComplaints = db.complaints.map((c) => ({
    complaint: c,
    ms: c.createdAtMs || parseCrmDateMs(c.createdAt, undefined, nowMs),
  }));
  const complaintsInPeriod = timedComplaints.filter((x) => inRange(x.ms));

  const unresolvedComplaintsInPeriod = complaintsInPeriod.filter(
    (x) =>
      x.complaint.status === 'Baru' ||
      x.complaint.status === 'Sedang Diproses' ||
      x.complaint.status === 'Menunggu Balasan Customer'
  ).length;
  const resolvedList = complaintsInPeriod.filter(
    (x) => x.complaint.status === 'Selesai'
  );
  const rejectedComplaintsInPeriod = complaintsInPeriod.filter(
    (x) => x.complaint.status === 'Ditolak'
  ).length;

  const resolutionHoursList = resolvedList
    .map((x) => {
      if (!x.complaint.resolvedAtMs) return null;
      return Math.max(0, (x.complaint.resolvedAtMs - x.ms) / 3600000);
    })
    .filter((v): v is number => v !== null);

  const avgResolutionHours =
    resolutionHoursList.length > 0
      ? Number(
          (
            resolutionHoursList.reduce((a, b) => a + b, 0) / resolutionHoursList.length
          ).toFixed(1)
        )
      : null;

  const ratedComplaints = complaintsInPeriod
    .map((x) => x.complaint.satisfactionRating)
    .filter((r): r is number => typeof r === 'number' && r > 0);
  const satisfactionAvg =
    ratedComplaints.length > 0
      ? Number(
          (ratedComplaints.reduce((a, b) => a + b, 0) / ratedComplaints.length).toFixed(1)
        )
      : null;

  // 4. Time Series Buckets
  const bucketSpanMs = endMs - startMs + 1;
  const prevOffsetMs = startMs - prevStartMs;

  const salesSeries: SalesSeriesPoint[] = buckets.map((b) => {
    const bucketOrders = ordersInPeriod.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs);
    const bucketPaid = bucketOrders.filter((x) => x.order.paymentStatus === 'Lunas');
    const prevOrders = ordersInPrev.filter(
      (x) =>
        x.ms >= b.startMs - prevOffsetMs &&
        x.ms <= b.endMs - prevOffsetMs &&
        x.order.paymentStatus === 'Lunas'
    );
    return {
      label: b.label,
      revenue: bucketPaid.reduce((s, x) => s + x.order.totalAmount, 0),
      prevRevenue: prevOrders.reduce((s, x) => s + x.order.totalAmount, 0),
      transactions: bucketOrders.length,
      itemsSold: bucketPaid.reduce(
        (s, x) => s + x.order.items.reduce((isum, i) => isum + i.qty, 0),
        0
      ),
      orders: bucketOrders.map((x) => x.order),
    };
  });

  // Avoid unused lint warning if bucketSpanMs is referenced
  void bucketSpanMs;

  const customerSeries: CustomerSeriesPoint[] = buckets.map((b) => {
    const b2cNew = timedB2c.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs).length;
    const b2bNew = timedB2b.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs).length;
    const cumTotal =
      timedB2c.filter((x) => x.ms <= b.endMs).length +
      timedB2b.filter((x) => x.ms <= b.endMs).length;
    return {
      label: b.label,
      newCustomers: b2cNew + b2bNew,
      cumulativeCustomers: cumTotal,
      newB2c: b2cNew,
      newB2b: b2bNew,
    };
  });

  const complaintSeries: ComplaintSeriesPoint[] = buckets.map((b) => {
    const list = complaintsInPeriod.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs);
    return {
      label: b.label,
      total: list.length,
      resolved: list.filter((x) => x.complaint.status === 'Selesai').length,
      pending: list.filter(
        (x) =>
          x.complaint.status === 'Baru' ||
          x.complaint.status === 'Sedang Diproses' ||
          x.complaint.status === 'Menunggu Balasan Customer'
      ).length,
      complaints: list.map((x) => x.complaint),
    };
  });

  // 5. Category & Status Slices
  const palette = ['#0058A3', '#FFDB00', '#38BDF8', '#34D399', '#F472B6', '#FB923C'];
  const catCounts = new Map<string, number>();
  complaintsInPeriod.forEach((x) => {
    catCounts.set(x.complaint.category, (catCounts.get(x.complaint.category) || 0) + 1);
  });
  const complaintCategorySlices: SliceDetailItem[] = Array.from(catCounts.entries()).map(
    ([cat, count], idx) => ({
      key: cat,
      label: cat,
      value: count,
      color: palette[idx % palette.length],
      description: `${count} pengaduan pada kategori "${cat}"`,
    })
  );

  const statusMeta: { status: Complaint['status']; color: string }[] = [
    { status: 'Baru', color: '#0058A3' },
    { status: 'Sedang Diproses', color: '#FFDB00' },
    { status: 'Menunggu Balasan Customer', color: '#FB923C' },
    { status: 'Selesai', color: '#34D399' },
    { status: 'Ditolak', color: '#F87171' },
  ];
  const complaintStatusSlices: SliceDetailItem[] = statusMeta
    .map((m) => {
      const count = complaintsInPeriod.filter((x) => x.complaint.status === m.status).length;
      return {
        key: m.status,
        label: m.status,
        value: count,
        color: m.color,
        description: `${count} pengaduan berstatus ${m.status}`,
      };
    })
    .filter((s) => s.value > 0);

  const txSuccess = ordersInPeriod.filter((x) => x.order.paymentStatus === 'Lunas');
  const txPending = ordersInPeriod.filter(
    (x) => x.order.paymentStatus === 'Menunggu Pembayaran'
  );
  const txCanceled = ordersInPeriod.filter(
    (x) =>
      x.order.paymentStatus === 'Dibatalkan' || x.order.orderStatus === 'Dibatalkan'
  );
  const transactionStatusSlices: SliceDetailItem[] = [
    {
      key: 'lunas',
      label: 'Berhasil (Lunas)',
      value: txSuccess.length,
      secondaryValue: txSuccess.reduce((s, x) => s + x.order.totalAmount, 0),
      color: '#34D399',
      description: `${txSuccess.length} transaksi telah terverifikasi Lunas`,
    },
    {
      key: 'pending',
      label: 'Tertunda',
      value: txPending.length,
      secondaryValue: txPending.reduce((s, x) => s + x.order.totalAmount, 0),
      color: '#FFDB00',
      description: `${txPending.length} transaksi menunggu pembayaran`,
    },
    {
      key: 'canceled',
      label: 'Dibatalkan / Gagal',
      value: txCanceled.length,
      secondaryValue: txCanceled.reduce((s, x) => s + x.order.totalAmount, 0),
      color: '#F87171',
      description: `${txCanceled.length} transaksi dibatalkan`,
    },
  ].filter((s) => s.value > 0);

  const methodMap = new Map<string, { count: number; amount: number }>();
  ordersInPeriod.forEach((x) => {
    const cur = methodMap.get(x.order.paymentMethod) || { count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += x.order.totalAmount;
    methodMap.set(x.order.paymentMethod, cur);
  });
  const paymentMethodSlices: SliceDetailItem[] = Array.from(methodMap.entries()).map(
    ([method, info], idx) => ({
      key: method,
      label: method,
      value: info.count,
      secondaryValue: info.amount,
      color: palette[idx % palette.length],
      description: `${info.count} transaksi via ${method}`,
    })
  );

  // 6. Product Performance purely from orders in period
  const productAgg = new Map<number, { name: string; units: number; revenue: number }>();
  paidOrdersPeriod.forEach((x) => {
    x.order.items.forEach((line) => {
      const prev = productAgg.get(line.productId) || {
        name: line.name,
        units: 0,
        revenue: 0,
      };
      prev.units += line.qty;
      prev.revenue += line.qty * line.unitPrice;
      productAgg.set(line.productId, prev);
    });
  });
  const topProducts: ProductPerformanceRow[] = Array.from(productAgg.entries())
    .map(([productId, agg]) => {
      const catProd = db.products.find((p) => p.id === productId);
      return {
        productId,
        name: catProd?.name || agg.name,
        category: catProd?.category || 'Furnitur IKEA',
        unitsSold: agg.units,
        revenue: agg.revenue,
        currentStock: catProd?.stock ?? 0,
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.unitsSold - a.unitsSold);

  // 7. Customer Activities & Purchase Frequency
  const b2cActs = db.b2cCustomers.flatMap((c) => c.activities);
  const b2bActs = activeB2bList.flatMap((c) => c.activities);
  const allActs = [...b2cActs, ...b2bActs];
  const completedFollowUps = allActs.filter((a) => a.isFollowUpDone).length;
  const pendingFollowUps = allActs.filter((a) => !a.isFollowUpDone).length;

  const ordersPerCust = new Map<string, number>();
  db.orders
    .filter((o) => o.paymentStatus === 'Lunas')
    .forEach((o) => {
      const key = o.customerEmail?.toLowerCase() || o.customerPhone || o.customerName;
      ordersPerCust.set(key, (ordersPerCust.get(key) || 0) + 1);
    });

  let freq0 = 0;
  let freq1 = 0;
  let freq2Plus = 0;
  db.b2cCustomers.forEach((c) => {
    const cnt = ordersPerCust.get(c.email.toLowerCase()) || 0;
    if (cnt === 0) freq0 += 1;
    else if (cnt === 1) freq1 += 1;
    else freq2Plus += 1;
  });

  const purchaseFrequencyBuckets = [
    {
      label: 'Belum Transaksi (0x)',
      count: freq0,
      detail: `${freq0} pelanggan B2C terdaftar belum memiliki order Lunas`,
    },
    {
      label: 'Pembelian Pertama (1x)',
      count: freq1,
      detail: `${freq1} pelanggan B2C dengan 1 kali transaksi Lunas`,
    },
    {
      label: 'Repeat Buyer (2x+)',
      count: freq2Plus,
      detail: `${freq2Plus} pelanggan B2C melakukan pembelian berulang`,
    },
  ];

  // 8. Admin-only Staff Performance from complaints
  const staffIds = new Set<string>(
    db.users.filter((u) => u.role === 'staff' || u.role === 'admin').map((u) => u.identifier)
  );
  complaintsInPeriod.forEach((x) => {
    if (x.complaint.assignedTo) staffIds.add(x.complaint.assignedTo);
  });

  const staffPerformance: StaffPerformanceRow[] = Array.from(staffIds).map((staffId) => {
    const mine = complaintsInPeriod.filter((x) => x.complaint.assignedTo === staffId);
    const resolvedMine = mine.filter((x) => x.complaint.status === 'Selesai');
    const openMine = mine.filter(
      (x) => x.complaint.status !== 'Selesai' && x.complaint.status !== 'Ditolak'
    );
    const hrs = resolvedMine
      .map((x) =>
        x.complaint.resolvedAtMs
          ? Math.max(0, (x.complaint.resolvedAtMs - x.ms) / 3600000)
          : null
      )
      .filter((v): v is number => v !== null);
    return {
      staffId,
      assignedCount: mine.length,
      resolvedCount: resolvedMine.length,
      openCount: openMine.length,
      avgResolutionHours:
        hrs.length > 0
          ? Number((hrs.reduce((a, b) => a + b, 0) / hrs.length).toFixed(1))
          : null,
    };
  });

  const b2bProspectsList = activeB2bList.filter((c) => !c.isCustomer);
  const b2bConvertedList = activeB2bList.filter((c) => c.isCustomer);
  const b2bPipelineValueIdr = b2bProspectsList.reduce((s, c) => s + c.estimatedValueIdr, 0);

  return {
    rangeLabel,
    startMs,
    endMs,
    totalCustomersAll: db.b2cCustomers.length + activeB2bList.length,
    totalB2cCustomers: db.b2cCustomers.length,
    totalB2bCustomers: activeB2bList.length,
    newCustomersInPeriod,
    activeCustomersCount,
    inactiveCustomersCount,
    totalOrdersInPeriod: ordersInPeriod.length,
    paidOrdersInPeriod: paidOrdersPeriod.length,
    totalUnitsSoldInPeriod,
    totalRevenueInPeriod,
    prevRevenueInPeriod,
    revenueDeltaPct,
    totalComplaintsInPeriod: complaintsInPeriod.length,
    unresolvedComplaintsInPeriod,
    resolvedComplaintsInPeriod: resolvedList.length,
    rejectedComplaintsInPeriod,
    avgResolutionHours,
    satisfactionAvg,
    satisfactionSampleCount: ratedComplaints.length,
    salesSeries,
    customerSeries,
    complaintSeries,
    complaintCategorySlices,
    complaintStatusSlices,
    transactionStatusSlices,
    paymentMethodSlices,
    topProducts,
    purchaseFrequencyBuckets,
    activityMetrics: {
      totalActivities: allActs.length,
      completedFollowUps,
      pendingFollowUps,
      repeatCustomersCount: freq2Plus,
      b2cActivitiesCount: b2cActs.length,
      b2bActivitiesCount: b2bActs.length,
    },
    staffPerformance,
    b2bPipelineValueIdr,
    b2bConvertedCount: b2bConvertedList.length,
    b2bProspectsCount: b2bProspectsList.length,
  };
}
