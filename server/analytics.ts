import { ServerCrmDatabase, ServerStoreOrder } from './seed.ts';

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

const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function parseDateMs(rawDate?: string, explicitMs?: number, fallbackMs: number = Date.now()): number {
  if (typeof explicitMs === 'number' && Number.isFinite(explicitMs) && explicitMs > 0) {
    return explicitMs;
  }
  if (!rawDate || !rawDate.trim()) return fallbackMs;
  const trimmed = rawDate.trim();
  const lower = trimmed.toLowerCase();
  if (lower.includes('baru saja') || lower.includes('hari ini') || lower === 'today') {
    return fallbackMs;
  }

  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const dt = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]), 12, 0, 0);
    if (!Number.isNaN(dt.getTime())) return dt.getTime();
  }

  const textMatch = trimmed.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:[,\s]+(\d{1,2})[:.](\d{2}))?/);
  if (textMatch) {
    const day = Number(textMatch[1]);
    const monthIdx = MONTH_MAP[textMatch[2].toLowerCase()];
    const year = Number(textMatch[3]);
    const hour = textMatch[4] ? Number(textMatch[4]) : 12;
    const min = textMatch[5] ? Number(textMatch[5]) : 0;
    if (monthIdx !== undefined) {
      const dt = new Date(year, monthIdx, day, hour, min, 0);
      if (!Number.isNaN(dt.getTime())) return dt.getTime();
    }
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? fallbackMs : parsed;
}

function formatShortDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${SHORT_MONTHS_ID[d.getMonth()]}`;
}

function formatMonthYear(ms: number): string {
  const d = new Date(ms);
  return `${SHORT_MONTHS_ID[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`;
}

interface TimeBucket {
  label: string;
  startMs: number;
  endMs: number;
}

function buildRangeAndBuckets(
  mode: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom' | '7d' | '30d' | '1y',
  customStart: string,
  customEnd: string,
  nowMs: number
) {
  const endOfDay = new Date(nowMs);
  endOfDay.setHours(23, 59, 59, 999);
  let endMs = endOfDay.getTime();
  let startMs: number;
  let rangeLabel: string;

  if (mode === 'daily') {
    const s = new Date(endMs);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = 'Hari Ini';
  } else if (mode === 'weekly' || mode === '7d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 6);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '7 Hari Terakhir (Mingguan)';
  } else if (mode === 'monthly' || mode === '30d') {
    const s = new Date(endMs);
    s.setDate(s.getDate() - 29);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '30 Hari Terakhir (Bulanan)';
  } else if (mode === 'yearly' || mode === '1y') {
    const s = new Date(endMs);
    s.setMonth(s.getMonth() - 11, 1);
    s.setHours(0, 0, 0, 0);
    startMs = s.getTime();
    rangeLabel = '12 Bulan Terakhir (Tahunan)';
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
  if (mode === 'daily') {
    const slots = [
      { label: '00-06', h1: 0, h2: 6 },
      { label: '06-12', h1: 6, h2: 12 },
      { label: '12-18', h1: 12, h2: 18 },
      { label: '18-24', h1: 18, h2: 24 },
    ];
    for (const slot of slots) {
      const bStart = new Date(startMs);
      bStart.setHours(slot.h1, 0, 0, 0);
      const bEnd = new Date(startMs);
      bEnd.setHours(slot.h2 === 24 ? 23 : slot.h2, slot.h2 === 24 ? 59 : 0, slot.h2 === 24 ? 59 : 0, slot.h2 === 24 ? 999 : 0);
      buckets.push({ label: slot.label, startMs: bStart.getTime(), endMs: bEnd.getTime() - (slot.h2 === 24 ? 0 : 1) });
    }
  } else if (mode === 'yearly' || mode === '1y' || (mode === 'custom' && spanMs > 90 * 86400000)) {
    const cursor = new Date(startMs);
    cursor.setDate(1);
    cursor.setHours(0, 0, 0, 0);
    while (cursor.getTime() <= endMs && buckets.length < 18) {
      const bStart = Math.max(startMs, cursor.getTime());
      const nextMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      const bEnd = Math.min(endMs, nextMonth.getTime() - 1);
      buckets.push({ label: formatMonthYear(bStart), startMs: bStart, endMs: bEnd });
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

export function computeAdminSalesAnalytics(
  db: ServerCrmDatabase,
  period: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom',
  customStart = '',
  customEnd = ''
) {
  const nowMs = Date.now();
  const { startMs, endMs, prevStartMs, prevEndMs, buckets, rangeLabel } = buildRangeAndBuckets(
    period,
    customStart,
    customEnd,
    nowMs
  );

  const timedOrders = db.orders.map((order) => ({
    order,
    ms: parseDateMs(order.createdAt, order.createdAtMs, nowMs),
  }));

  const ordersInPeriod = timedOrders.filter((o) => o.ms >= startMs && o.ms <= endMs);
  const ordersInPrev = timedOrders.filter((o) => o.ms >= prevStartMs && o.ms <= prevEndMs);

  const paidInPeriod = ordersInPeriod.filter((o) => o.order.paymentStatus === 'Lunas');
  const paidInPrev = ordersInPrev.filter((o) => o.order.paymentStatus === 'Lunas');
  const pendingInPeriod = ordersInPeriod.filter((o) => o.order.paymentStatus === 'Menunggu Pembayaran');
  const canceledInPeriod = ordersInPeriod.filter(
    (o) => o.order.paymentStatus === 'Dibatalkan' || o.order.orderStatus === 'Dibatalkan'
  );

  const totalRevenue = paidInPeriod.reduce((s, x) => s + x.order.totalAmount, 0);
  const prevRevenue = paidInPrev.reduce((s, x) => s + x.order.totalAmount, 0);
  const revenueDeltaPct =
    prevRevenue > 0 ? Math.round(((totalRevenue - prevRevenue) / prevRevenue) * 100) : null;

  const totalUnitsSold = paidInPeriod.reduce(
    (s, x) => s + x.order.items.reduce((isum, i) => isum + i.qty, 0),
    0
  );

  // Rolling windows for Harian / Mingguan / Bulanan / Tahunan comparison
  const startOfToday = new Date(nowMs);
  startOfToday.setHours(0, 0, 0, 0);
  const dayStart = startOfToday.getTime();
  const weekStart = dayStart - 6 * 86400000;
  const monthStart = dayStart - 29 * 86400000;
  const yearStart = dayStart - 364 * 86400000;

  const summarizeWindow = (fromMs: number) => {
    const rows = timedOrders.filter((x) => x.ms >= fromMs && x.ms <= nowMs);
    const paid = rows.filter((x) => x.order.paymentStatus === 'Lunas');
    return {
      revenue: paid.reduce((s, x) => s + x.order.totalAmount, 0),
      ordersCount: rows.length,
    };
  };

  const dailyWin = summarizeWindow(dayStart);
  const weeklyWin = summarizeWindow(weekStart);
  const monthlyWin = summarizeWindow(monthStart);
  const yearlyWin = summarizeWindow(yearStart);

  // Best-selling products strictly from paid orders in selected period
  const prodAgg = new Map<number, { name: string; unitsSold: number; revenue: number }>();
  paidInPeriod.forEach((x) => {
    x.order.items.forEach((line) => {
      const curr = prodAgg.get(line.productId) || {
        name: line.name,
        unitsSold: 0,
        revenue: 0,
      };
      curr.unitsSold += line.qty;
      curr.revenue += line.qty * line.unitPrice;
      prodAgg.set(line.productId, curr);
    });
  });

  const bestSellingProducts = Array.from(prodAgg.entries())
    .map(([productId, agg]) => {
      const catProd = db.products.find((p) => p.id === productId);
      return {
        productId,
        name: catProd?.name || agg.name,
        modelName: catProd?.modelName,
        category: catProd?.category || 'Furnitur IKEA',
        unitsSold: agg.unitsSold,
        revenue: agg.revenue,
        currentStock: catProd?.stock ?? 0,
      };
    })
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue);

  const topProd = bestSellingProducts[0];

  const prevOffsetMs = startMs - prevStartMs;
  const trendSeries = buckets.map((b) => {
    const bOrders = ordersInPeriod.filter((x) => x.ms >= b.startMs && x.ms <= b.endMs);
    const bPaid = bOrders.filter((x) => x.order.paymentStatus === 'Lunas');
    const bPrevPaid = ordersInPrev.filter(
      (x) =>
        x.ms >= b.startMs - prevOffsetMs &&
        x.ms <= b.endMs - prevOffsetMs &&
        x.order.paymentStatus === 'Lunas'
    );
    return {
      label: b.label,
      revenue: bPaid.reduce((s, x) => s + x.order.totalAmount, 0),
      prevRevenue: bPrevPaid.reduce((s, x) => s + x.order.totalAmount, 0),
      ordersCount: bOrders.length,
      paidOrdersCount: bPaid.length,
      unitsSold: bPaid.reduce(
        (s, x) => s + x.order.items.reduce((isum, i) => isum + i.qty, 0),
        0
      ),
    };
  });

  const palette = ['#0058A3', '#FFDB00', '#38BDF8', '#16A34A', '#F97316', '#A855F7', '#EC4899'];
  const productCompositionSlices = bestSellingProducts.map((p, idx) => ({
    key: String(p.productId),
    label: p.modelName ? `${p.modelName} · ${p.name}` : p.name,
    value: p.unitsSold,
    revenue: p.revenue,
    color: palette[idx % palette.length],
  }));

  const paymentCompositionSlices = [
    {
      key: 'lunas',
      label: 'Lunas',
      value: paidInPeriod.length,
      revenue: totalRevenue,
      color: '#16A34A',
    },
    {
      key: 'pending',
      label: 'Menunggu Pembayaran',
      value: pendingInPeriod.length,
      revenue: pendingInPeriod.reduce((s, x) => s + x.order.totalAmount, 0),
      color: '#D97706',
    },
    {
      key: 'canceled',
      label: 'Dibatalkan',
      value: canceledInPeriod.length,
      revenue: canceledInPeriod.reduce((s, x) => s + x.order.totalAmount, 0),
      color: '#DC2626',
    },
  ].filter((s) => s.value > 0);

  const recentOrders: ServerStoreOrder[] = ordersInPeriod
    .slice()
    .sort((a, b) => b.ms - a.ms)
    .map((x) => x.order);

  return {
    period,
    rangeLabel,
    startMs,
    endMs,
    summary: {
      totalUnitsSold,
      totalRevenue,
      prevRevenue,
      revenueDeltaPct,
      totalOrders: ordersInPeriod.length,
      paidOrders: paidInPeriod.length,
      pendingOrders: pendingInPeriod.length,
      canceledOrders: canceledInPeriod.length,
      bestSellingProductName: topProd ? topProd.name : 'Belum ada produk terjual',
      bestSellingUnits: topProd ? topProd.unitsSold : 0,
      dailySalesRevenue: dailyWin.revenue,
      dailyOrdersCount: dailyWin.ordersCount,
      weeklySalesRevenue: weeklyWin.revenue,
      weeklyOrdersCount: weeklyWin.ordersCount,
      monthlySalesRevenue: monthlyWin.revenue,
      monthlyOrdersCount: monthlyWin.ordersCount,
      yearlySalesRevenue: yearlyWin.revenue,
      yearlyOrdersCount: yearlyWin.ordersCount,
    },
    trendSeries,
    bestSellingProducts,
    productCompositionSlices,
    paymentCompositionSlices,
    recentOrders,
  };
}

export function computeAdminEmployeePerformance(
  db: ServerCrmDatabase,
  period: '7d' | '30d' | '1y' | 'custom',
  customStart = '',
  customEnd = '',
  selectedEmployee = 'ALL'
) {
  const nowMs = Date.now();
  const { startMs, endMs, prevStartMs, prevEndMs, buckets, rangeLabel } = buildRangeAndBuckets(
    period,
    customStart,
    customEnd,
    nowMs
  );

  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const weeksInPeriod = Math.max(1, (endMs - startMs) / (7 * 86400000));

  const staffList = db.users.filter((u) => u.role === 'staff');

  interface InternalWorkItem {
    id: string;
    ownerId: string;
    source: 'B2B' | 'B2C' | 'Pengaduan';
    title: string;
    detail: string;
    statusLabel: string;
    isCompleted: boolean;
    isInProgress: boolean;
    isOverdueOrNew: boolean;
    dateLabel: string;
    timestampMs: number;
  }

  const allWorkItems: InternalWorkItem[] = [];

  // 1. Real B2B activities recorded in CRM
  for (const comp of db.b2bCompanies) {
    if (comp.isArchived) continue;
    for (const act of comp.activities) {
      const ownerId = (act.createdBy || comp.assignedStaff || '').trim();
      if (!ownerId) continue;
      const ts = parseDateMs(act.createdAt, act.createdAtMs, nowMs);
      const isCompleted = Boolean(act.isFollowUpDone);
      const isOverdue =
        !isCompleted && Boolean(act.nextFollowUpDate && act.nextFollowUpDate < todayIso);
      const isInProgress = !isCompleted && !isOverdue;
      allWorkItems.push({
        id: `B2B-${comp.id}-${act.id}`,
        ownerId,
        source: 'B2B',
        title: `${comp.brandName || comp.ptName}: ${act.summary}`,
        detail: act.detail || act.channel,
        statusLabel: isCompleted ? 'Selesai' : isOverdue ? 'Terlewat / Belum Selesai' : 'Berjalan',
        isCompleted,
        isInProgress,
        isOverdueOrNew: isOverdue,
        dateLabel: act.createdAt,
        timestampMs: ts,
      });
    }
  }

  // 2. Real B2C customer activities recorded in CRM
  for (const cust of db.b2cCustomers) {
    for (const act of cust.activities) {
      const ownerId = (act.createdBy || '').trim();
      if (!ownerId) continue;
      const ts = parseDateMs(act.createdAt, act.createdAtMs, nowMs);
      const isCompleted = Boolean(act.isFollowUpDone);
      const isOverdue =
        !isCompleted && Boolean(act.followUpDate && act.followUpDate < todayIso);
      const isInProgress = !isCompleted && !isOverdue;
      allWorkItems.push({
        id: `B2C-${cust.id}-${act.id}`,
        ownerId,
        source: 'B2C',
        title: `${cust.fullName}: ${act.title}`,
        detail: act.description || act.channel,
        statusLabel: isCompleted ? 'Selesai' : isOverdue ? 'Terlewat / Belum Selesai' : 'Berjalan',
        isCompleted,
        isInProgress,
        isOverdueOrNew: isOverdue,
        dateLabel: act.createdAt,
        timestampMs: ts,
      });
    }
  }

  // 3. Real Complaints assigned to internal employees
  for (const cmp of db.complaints) {
    const ownerId = (cmp.assignedTo || '').trim();
    if (!ownerId) continue;
    const ts = cmp.createdAtMs || parseDateMs(cmp.createdAt, undefined, nowMs);
    const isCompleted = cmp.status === 'Selesai';
    const isInProgress =
      cmp.status === 'Sedang Diproses' || cmp.status === 'Menunggu Balasan Customer';
    const isOverdueOrNew = cmp.status === 'Baru';
    if (cmp.status === 'Ditolak') continue;
    allWorkItems.push({
      id: `CMP-${cmp.id}`,
      ownerId,
      source: 'Pengaduan',
      title: `${cmp.complaintNumber}: ${cmp.title}`,
      detail: cmp.category,
      statusLabel: cmp.status,
      isCompleted,
      isInProgress,
      isOverdueOrNew,
      dateLabel: cmp.createdAt,
      timestampMs: ts,
    });
  }

  const employeeMetrics = staffList.map((emp) => {
    const myItemsPeriod = allWorkItems.filter(
      (item) =>
        item.ownerId.toUpperCase() === emp.identifier.toUpperCase() &&
        item.timestampMs >= startMs &&
        item.timestampMs <= endMs
    );
    const myItemsPrev = allWorkItems.filter(
      (item) =>
        item.ownerId.toUpperCase() === emp.identifier.toUpperCase() &&
        item.timestampMs >= prevStartMs &&
        item.timestampMs <= prevEndMs
    );

    const completedTasks = myItemsPeriod.filter((i) => i.isCompleted).length;
    const inProgressTasks = myItemsPeriod.filter((i) => i.isInProgress).length;
    const overdueOrNewTasks = myItemsPeriod.filter((i) => i.isOverdueOrNew).length;
    const unfinishedTasks = inProgressTasks + overdueOrNewTasks;
    const totalTasks = completedTasks + unfinishedTasks;

    const completionRatePct =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
    const target = emp.monthlyTaskTarget > 0 ? emp.monthlyTaskTarget : 8;
    const targetAchievementPct = Math.round((completedTasks / target) * 100);
    const productivityPerWeek = Number((completedTasks / weeksInPeriod).toFixed(1));
    const prevCompletedTasks = myItemsPrev.filter((i) => i.isCompleted).length;

    return {
      employeeId: emp.id,
      employeeCode: emp.employeeCode,
      username: emp.identifier,
      fullName: emp.fullName,
      department: emp.department,
      position: emp.position,
      status: emp.status,
      monthlyTaskTarget: target,
      completedTasks,
      inProgressTasks,
      unfinishedTasks,
      overdueOrNewTasks,
      totalTasks,
      completionRatePct,
      targetAchievementPct,
      productivityPerWeek,
      activityTouchpoints: myItemsPeriod.length,
      prevCompletedTasks,
      completedDelta: completedTasks - prevCompletedTasks,
      activities: myItemsPeriod
        .slice()
        .sort((a, b) => b.timestampMs - a.timestampMs)
        .map((i) => ({
          id: i.id,
          source: i.source,
          title: i.title,
          detail: i.detail,
          statusLabel: i.statusLabel,
          isCompleted: i.isCompleted,
          isInProgress: i.isInProgress,
          dateLabel: i.dateLabel,
          timestampMs: i.timestampMs,
        })),
    };
  });

  const filteredEmployees =
    selectedEmployee && selectedEmployee !== 'ALL'
      ? employeeMetrics.filter(
          (e) => e.username.toUpperCase() === selectedEmployee.toUpperCase()
        )
      : employeeMetrics;

  const allowedUsernames = new Set(filteredEmployees.map((e) => e.username.toUpperCase()));
  const prevOffsetMs = startMs - prevStartMs;

  const trendSeries = buckets.map((b) => {
    const itemsInBucket = allWorkItems.filter(
      (i) =>
        allowedUsernames.has(i.ownerId.toUpperCase()) &&
        i.timestampMs >= b.startMs &&
        i.timestampMs <= b.endMs
    );
    const prevItemsInBucket = allWorkItems.filter(
      (i) =>
        allowedUsernames.has(i.ownerId.toUpperCase()) &&
        i.timestampMs >= b.startMs - prevOffsetMs &&
        i.timestampMs <= b.endMs - prevOffsetMs
    );

    return {
      label: b.label,
      completed: itemsInBucket.filter((i) => i.isCompleted).length,
      inProgress: itemsInBucket.filter((i) => i.isInProgress).length,
      unfinished: itemsInBucket.filter((i) => !i.isCompleted).length,
      prevCompleted: prevItemsInBucket.filter((i) => i.isCompleted).length,
    };
  });

  const totalCompletedTasks = filteredEmployees.reduce((s, e) => s + e.completedTasks, 0);
  const totalInProgressTasks = filteredEmployees.reduce((s, e) => s + e.inProgressTasks, 0);
  const totalUnfinishedTasks = filteredEmployees.reduce((s, e) => s + e.unfinishedTasks, 0);
  const totalTasksSum = totalCompletedTasks + totalUnfinishedTasks;

  const avgCompletionRatePct =
    totalTasksSum > 0 ? Math.round((totalCompletedTasks / totalTasksSum) * 100) : 0;

  const avgTargetAchievementPct =
    filteredEmployees.length > 0
      ? Math.round(
          filteredEmployees.reduce((s, e) => s + e.targetAchievementPct, 0) /
            filteredEmployees.length
        )
      : 0;

  return {
    period,
    rangeLabel,
    startMs,
    endMs,
    selectedEmployee,
    summary: {
      totalEmployees: filteredEmployees.length,
      activeEmployees: filteredEmployees.filter((e) => e.status === 'Active').length,
      totalCompletedTasks,
      totalInProgressTasks,
      totalUnfinishedTasks,
      avgCompletionRatePct,
      avgTargetAchievementPct,
      totalActivities: filteredEmployees.reduce((s, e) => s + e.activityTouchpoints, 0),
      prevTotalCompletedTasks: filteredEmployees.reduce((s, e) => s + e.prevCompletedTasks, 0),
    },
    employees: employeeMetrics,
    trendSeries,
  };
}
