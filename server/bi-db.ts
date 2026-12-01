import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  AuditLogRecord,
  BiCustomerRecord,
  BiIntelligenceDatabase,
  BiOrderItemRecord,
  BiOrderRecord,
  BiProductRecord,
  BiProductVariantRecord,
  CompetitorPriceRecord,
  CustomerEventRecord,
  StockStatus,
} from './bi-schema.ts';
import { buildInitialBiDatabase } from './bi-seed.ts';
import {
  normalizeProductName,
  parseDimensionsCm,
  sha256Hex,
} from './bi-validation.ts';
import { getServerDb } from './db.ts';
import { parseDateMs } from './analytics.ts';
import type { ServerCrmDatabase } from './seed.ts';

const IS_SERVERLESS_RO = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.NOW_REGION
);
const DATA_DIR = process.env.CRM_DATA_DIR?.trim()
  ? path.resolve(process.env.CRM_DATA_DIR.trim())
  : IS_SERVERLESS_RO
  ? path.join(os.tmpdir(), 'ikea-crm-data')
  : path.resolve(process.cwd(), '.data');
const BI_DB_FILE = path.join(DATA_DIR, 'bi-intelligence-db.json');

let cachedBiDb: BiIntelligenceDatabase | null = null;

function ensureDataDir(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch {
    // Fallback to memory on read-only environments
  }
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
  try {
    ensureDataDir();
    const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Keep cached state in memory
  }
}

function inferCategoryId(categoryName: string): string | null {
  const s = categoryName.toLowerCase();
  if (s.includes('sofa') || s.includes('kursi') || s.includes('bangku')) return 'cat-seating';
  if (s.includes('lemari') || s.includes('rak') || s.includes('penyimpanan')) return 'cat-storage';
  if (s.includes('meja') || s.includes('kerja')) return 'cat-table';
  if (s.includes('tidur') || s.includes('kasur') || s.includes('dipan')) return 'cat-bed';
  if (s.includes('lampu') || s.includes('dekor')) return 'cat-decor';
  return null;
}

function inferMaterialFromText(text: string): string | null {
  const s = text.toLowerCase();
  if (s.includes('jati')) return 'Kayu Jati Solid';
  if (s.includes('kayu solid') || s.includes('pinus') || s.includes('birch') || s.includes('oak')) return 'Kayu / Veneer';
  if (s.includes('particle') || s.includes('mdf') || s.includes('serbuk kayu')) return 'Particle Board / MDF';
  if (s.includes('baja') || s.includes('besi') || s.includes('metal') || s.includes('logam')) return 'Besi / Baja';
  if (s.includes('kain') || s.includes('linen') || s.includes('fabric') || s.includes('woven')) return 'Kain / Fabric';
  if (s.includes('kulit')) return 'Kulit / Kulit Sintetis';
  if (s.includes('kaca')) return 'Kaca Tempered';
  return null;
}

function inferDesignStyleFromText(text: string): string | null {
  const s = text.toLowerCase();
  if (s.includes('japandi')) return 'Japandi Minimalis';
  if (s.includes('skandinavia') || s.includes('scandinavian') || s.includes('ikea')) return 'Skandinavia';
  if (s.includes('minimalis')) return 'Minimalis';
  if (s.includes('ergonomis')) return 'Ergonomis Modern';
  if (s.includes('industrial')) return 'Industrial';
  if (s.includes('klasik') || s.includes('tropis')) return 'Klasik';
  return null;
}

function inferSizeTierFromPriceAndText(text: string, price: number): string | null {
  const dims = parseDimensionsCm(text);
  if (dims?.width) {
    if (dims.width >= 150) return 'Large';
    if (dims.width >= 75) return 'Medium';
    return 'Small';
  }
  const s = text.toLowerCase();
  if (s.includes('3 dudukan') || s.includes('3 pintu') || s.includes('queen') || s.includes('king')) return 'Large';
  if (s.includes('lampu') || s.includes('bantal') || s.includes('cermin')) return 'Small';
  if (price >= 3500000) return 'Large';
  return null;
}

export function syncCrmToBiDb(biDb: BiIntelligenceDatabase, crmDb: ServerCrmDatabase): BiIntelligenceDatabase {
  const nowIso = new Date().toISOString();

  // 1. Sync Internal Products & Variants from CRM store catalog
  const existingInternalByCrmId = new Map<number, BiProductRecord>();
  for (const p of biDb.products) {
    if (p.crmProductId !== undefined) {
      existingInternalByCrmId.set(p.crmProductId, p);
    }
  }

  for (const sp of crmDb.products) {
    const prodId = `int-prod-${sp.id}`;
    const fullText = `${sp.modelName || ''} ${sp.name} ${sp.category} ${sp.flavor || ''} ${sp.description || ''}`;
    const effPrice = sp.promoDiscount > 0 ? Math.round(sp.price * (1 - sp.promoDiscount / 100)) : sp.price;
    const prev = existingInternalByCrmId.get(sp.id);

    const record: BiProductRecord = {
      id: prev?.id || prodId,
      internalSku: sp.sku,
      brand: 'IKEA Indonesia',
      name: sp.modelName ? `${sp.modelName} ${sp.name}` : sp.name,
      normalizedName: normalizeProductName(`${sp.modelName || ''} ${sp.name}`),
      categoryId: inferCategoryId(sp.category),
      categoryName: sp.category,
      functionGroup: sp.category || null,
      materialPrimary: prev?.materialPrimary ?? inferMaterialFromText(fullText),
      designStyle: prev?.designStyle ?? inferDesignStyleFromText(fullText) ?? 'Skandinavia',
      sizeTier: prev?.sizeTier ?? inferSizeTierFromPriceAndText(fullText, effPrice),
      dimensionsCm: prev?.dimensionsCm ?? parseDimensionsCm(fullText),
      basePrice: effPrice,
      currency: 'IDR',
      isActive: true,
      dataOrigin: 'internal',
      crmProductId: sp.id,
      createdAt: prev?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    if (prev) {
      Object.assign(prev, record);
    } else {
      biDb.products.push(record);
    }

    const varId = `int-var-${sp.id}`;
    let variant = biDb.productVariants.find((v) => v.id === varId);
    const variantData: BiProductVariantRecord = {
      id: varId,
      productId: record.id,
      variantSku: `${sp.sku}-DEF`,
      color: sp.flavor || null,
      finish: null,
      sizeLabel: record.sizeTier,
      price: effPrice,
      stockQty: sp.stock,
      attributes: {
        promoDiscount: sp.promoDiscount,
        originalPrice: sp.price,
      },
      isActive: true,
      createdAt: variant?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    if (variant) {
      Object.assign(variant, variantData);
    } else {
      biDb.productVariants.push(variantData);
    }
  }

  // 2. Sync Customers (anonymized customer ID bridge — NO PII stored in biDb.customers!)
  const custByCrmRef = new Map<string, BiCustomerRecord>();
  for (const c of biDb.customers) {
    if (c.crmCustomerRef) custByCrmRef.set(c.crmCustomerRef, c);
  }

  for (const b2c of crmDb.b2cCustomers) {
    const crmRef = `b2c:${b2c.id}`;
    const existing = custByCrmRef.get(crmRef);
    const anonId = existing?.anonymousCustomerId || `anon-b2c-${sha256Hex(crmRef).slice(0, 16)}`;
    if (!existing) {
      const created: BiCustomerRecord = {
        id: `bi-cust-b2c-${b2c.id}`,
        anonymousCustomerId: anonId,
        customerType: 'registered_user',
        crmCustomerRef: crmRef,
        segmentRfm: null,
        isAnonymized: false,
        firstSeenAt: new Date(b2c.createdAtMs || Date.now()).toISOString(),
        lastSeenAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      biDb.customers.push(created);
      custByCrmRef.set(crmRef, created);
    }
  }

  // 3. Sync Internal B2C Store Orders (strictly preserving paid vs pending vs cancelled)
  const existingOrderByNum = new Map<string, BiOrderRecord>();
  for (const o of biDb.orders) {
    existingOrderByNum.set(o.externalOrderNumber, o);
  }

  for (const ord of crmDb.orders) {
    const custRef = ord.customerId
      ? `b2c:${ord.customerId}`
      : `anon-order:${sha256Hex(ord.customerEmail || ord.customerPhone || ord.customerName).slice(0, 14)}`;
    let linkedCust = custByCrmRef.get(custRef);
    if (!linkedCust) {
      const anonId = `anon-${sha256Hex(custRef).slice(0, 16)}`;
      linkedCust = {
        id: `bi-cust-${sha256Hex(custRef).slice(0, 12)}`,
        anonymousCustomerId: anonId,
        customerType: ord.paymentStatus === 'Lunas' ? 'confirmed_buyer' : 'anonymous_visitor',
        crmCustomerRef: custRef,
        segmentRfm: null,
        isAnonymized: false,
        firstSeenAt: new Date(parseDateMs(ord.createdAt, ord.createdAtMs)).toISOString(),
        lastSeenAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      biDb.customers.push(linkedCust);
      custByCrmRef.set(custRef, linkedCust);
    } else if (ord.paymentStatus === 'Lunas') {
      linkedCust.customerType = 'confirmed_buyer';
    }

    const paymentStatus: BiOrderRecord['paymentStatus'] =
      ord.paymentStatus === 'Lunas'
        ? 'paid'
        : ord.paymentStatus === 'Dibatalkan'
        ? 'failed'
        : 'pending';
    const orderStatus: BiOrderRecord['orderStatus'] =
      ord.orderStatus === 'Dibatalkan'
        ? 'cancelled'
        : ord.orderStatus === 'Terkirim'
        ? 'completed'
        : ord.paymentStatus === 'Lunas'
        ? 'processing'
        : 'pending';

    const ordMs = parseDateMs(ord.createdAt, ord.createdAtMs);
    const orderedAt = new Date(ordMs).toISOString();
    const subtotal = ord.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);

    const existingOrder = existingOrderByNum.get(ord.orderNumber);
    const orderId = existingOrder?.id || `bi-ord-${sha256Hex(ord.orderNumber).slice(0, 14)}`;
    const nextOrder: BiOrderRecord = {
      id: orderId,
      externalOrderNumber: ord.orderNumber,
      anonymousCustomerId: linkedCust.anonymousCustomerId,
      channel: 'b2c_web',
      paymentStatus,
      orderStatus,
      subtotalAmount: subtotal,
      discountAmount: 0,
      totalAmount: ord.totalAmount,
      currency: 'IDR',
      dataOrigin: 'internal',
      orderedAt,
      createdAt: existingOrder?.createdAt || orderedAt,
      updatedAt: nowIso,
    };

    if (existingOrder) {
      Object.assign(existingOrder, nextOrder);
    } else {
      biDb.orders.push(nextOrder);
      existingOrderByNum.set(ord.orderNumber, nextOrder);
      ord.items.forEach((line, idx) => {
        const biProd = biDb.products.find((p) => p.crmProductId === line.productId);
        const itemRow: BiOrderItemRecord = {
          id: `bi-oi-${orderId}-${idx}`,
          orderId,
          productId: biProd?.id || `int-prod-${line.productId}`,
          variantId: `int-var-${line.productId}`,
          categoryId: biProd?.categoryId || null,
          productNameSnapshot: line.name,
          quantity: line.qty,
          unitPrice: line.unitPrice,
          discountAmount: 0,
          lineTotal: line.qty * line.unitPrice,
        };
        biDb.orderItems.push(itemRow);
      });
    }
  }

  // 4. Sync Approved B2B Client Orders (anonymized company ref)
  for (const comp of crmDb.b2bCompanies) {
    if (comp.isArchived || !comp.isCustomer || !Array.isArray(comp.orders)) continue;
    const compRef = `b2b:${comp.id}`;
    let b2bCust = custByCrmRef.get(compRef);
    if (!b2bCust) {
      b2bCust = {
        id: `bi-cust-b2b-${comp.id}`,
        anonymousCustomerId: `anon-b2b-${sha256Hex(compRef).slice(0, 14)}`,
        customerType: 'b2b_client',
        crmCustomerRef: compRef,
        segmentRfm: null,
        isAnonymized: false,
        firstSeenAt: new Date(comp.approvedAtMs || comp.createdAtMs || Date.now()).toISOString(),
        lastSeenAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      biDb.customers.push(b2bCust);
      custByCrmRef.set(compRef, b2bCust);
    }

    for (const b2bOrd of comp.orders) {
      const extNum = `B2B-${comp.id}-${b2bOrd.orderNumber}`;
      const existingOrder = existingOrderByNum.get(extNum);
      const ordDateIso = new Date(
        parseDateMs(b2bOrd.orderDate || b2bOrd.createdAt, b2bOrd.orderDateMs)
      ).toISOString();
      const paymentStatus: BiOrderRecord['paymentStatus'] =
        b2bOrd.paymentStatus === 'Lunas' || b2bOrd.paymentStatus === 'Termin B2B'
          ? 'paid'
          : 'pending';
      const orderStatus: BiOrderRecord['orderStatus'] =
        paymentStatus === 'paid' ? 'completed' : 'pending';
      const orderId = existingOrder?.id || `bi-ord-${sha256Hex(extNum).slice(0, 14)}`;
      const nextOrder: BiOrderRecord = {
        id: orderId,
        externalOrderNumber: extNum,
        anonymousCustomerId: b2bCust.anonymousCustomerId,
        channel: 'b2b_contract',
        paymentStatus,
        orderStatus,
        subtotalAmount: b2bOrd.grossAmountIdr,
        discountAmount: Math.max(0, b2bOrd.grossAmountIdr - b2bOrd.netAmountIdr),
        totalAmount: b2bOrd.netAmountIdr,
        currency: 'IDR',
        dataOrigin: 'internal',
        orderedAt: ordDateIso,
        createdAt: existingOrder?.createdAt || ordDateIso,
        updatedAt: nowIso,
      };
      if (existingOrder) {
        Object.assign(existingOrder, nextOrder);
      } else {
        biDb.orders.push(nextOrder);
        existingOrderByNum.set(extNum, nextOrder);
        const biProd = b2bOrd.productId
          ? biDb.products.find((p) => p.crmProductId === b2bOrd.productId)
          : biDb.products.find((p) => normalizeProductName(p.name) === normalizeProductName(b2bOrd.productName));
        biDb.orderItems.push({
          id: `bi-oi-${orderId}-0`,
          orderId,
          productId: biProd?.id || `b2b-item-${b2bOrd.id}`,
          variantId: biProd ? `int-var-${biProd.crmProductId}` : null,
          categoryId: biProd?.categoryId || null,
          productNameSnapshot: b2bOrd.productName,
          quantity: b2bOrd.qty,
          unitPrice: b2bOrd.qty > 0 ? Math.round(b2bOrd.netAmountIdr / b2bOrd.qty) : b2bOrd.netAmountIdr,
          discountAmount: Math.max(0, b2bOrd.grossAmountIdr - b2bOrd.netAmountIdr),
          lineTotal: b2bOrd.netAmountIdr,
        });
      }
    }
  }

  return biDb;
}

export function getBiDb(): BiIntelligenceDatabase {
  if (!cachedBiDb) {
    ensureDataDir();
    if (fs.existsSync(BI_DB_FILE)) {
      try {
        const raw = fs.readFileSync(BI_DB_FILE, 'utf8');
        cachedBiDb = JSON.parse(raw) as BiIntelligenceDatabase;
      } catch {
        cachedBiDb = buildInitialBiDatabase();
      }
    } else {
      cachedBiDb = buildInitialBiDatabase();
    }
  }
  syncCrmToBiDb(cachedBiDb, getServerDb());
  return cachedBiDb;
}

export function saveBiDb(nextDb: BiIntelligenceDatabase): BiIntelligenceDatabase {
  cachedBiDb = nextDb;
  writeJsonAtomic(BI_DB_FILE, nextDb);
  return cachedBiDb;
}

export function appendBiAuditLog(
  biDb: BiIntelligenceDatabase,
  entry: Omit<AuditLogRecord, 'id' | 'createdAt'>
): AuditLogRecord {
  const record: AuditLogRecord = {
    id: `audit-${crypto.randomUUID()}`,
    ...entry,
    createdAt: new Date().toISOString(),
  };
  biDb.auditLogs.unshift(record);
  if (biDb.auditLogs.length > 2000) {
    biDb.auditLogs = biDb.auditLogs.slice(0, 2000);
  }
  return record;
}

export function upsertCompetitorPriceWithHistory(
  biDb: BiIntelligenceDatabase,
  input: {
    competitorId: string;
    sourceId: string | null;
    taskId: string | null;
    externalSku: string | null;
    externalUrl: string;
    titleRaw: string;
    brandRaw: string | null;
    categoryRaw: string | null;
    attributes: CompetitorPriceRecord['attributes'];
    currentPrice: number;
    originalPrice: number | null;
    stockStatus: StockStatus;
    ratingAvg: number | null;
    reviewCount: number;
    dataOrigin: 'scraped' | 'csv_import' | 'demo';
  }
): {
  record: CompetitorPriceRecord;
  priceChanged: boolean;
  stockChanged: boolean;
} {
  const nowIso = new Date().toISOString();
  const urlHash = sha256Hex(input.externalUrl);
  const existing = biDb.competitorPrices.find(
    (c) => c.competitorId === input.competitorId && c.urlHash === urlHash
  );

  const discountPct =
    input.originalPrice && input.originalPrice > input.currentPrice
      ? Math.round(((input.originalPrice - input.currentPrice) / input.originalPrice) * 1000) / 10
      : null;

  if (!existing) {
    const created: CompetitorPriceRecord = {
      id: `cp-${crypto.randomUUID().slice(0, 12)}`,
      competitorId: input.competitorId,
      sourceId: input.sourceId,
      externalSku: input.externalSku,
      externalUrl: input.externalUrl,
      urlHash,
      titleRaw: input.titleRaw,
      normalizedTitle: normalizeProductName(input.titleRaw),
      brandRaw: input.brandRaw,
      categoryRaw: input.categoryRaw,
      attributes: input.attributes || {},
      currentPrice: input.currentPrice,
      originalPrice: input.originalPrice,
      discountPct,
      currency: 'IDR',
      stockStatus: input.stockStatus,
      ratingAvg: input.ratingAvg,
      reviewCount: input.reviewCount,
      dataOrigin: input.dataOrigin,
      firstSeenAt: nowIso,
      lastScrapedAt: nowIso,
    };
    biDb.competitorPrices.unshift(created);
    biDb.productPriceHistory.push({
      id: `ph-${crypto.randomUUID().slice(0, 12)}`,
      subjectType: 'competitor',
      competitorPriceId: created.id,
      internalProductId: null,
      price: created.currentPrice,
      originalPrice: created.originalPrice,
      priceDelta: 0,
      changePct: 0,
      taskId: input.taskId,
      recordedAt: nowIso,
    });
    biDb.productStockHistory.push({
      id: `sh-${crypto.randomUUID().slice(0, 12)}`,
      subjectType: 'competitor',
      competitorPriceId: created.id,
      internalVariantId: null,
      stockStatus: created.stockStatus,
      stockQty: null,
      taskId: input.taskId,
      recordedAt: nowIso,
    });
    return { record: created, priceChanged: true, stockChanged: true };
  }

  const prevPrice = existing.currentPrice;
  const prevStock = existing.stockStatus;
  const priceChanged = prevPrice !== input.currentPrice;
  const stockChanged = prevStock !== input.stockStatus;

  existing.sourceId = input.sourceId ?? existing.sourceId;
  existing.externalSku = input.externalSku ?? existing.externalSku;
  existing.titleRaw = input.titleRaw;
  existing.normalizedTitle = normalizeProductName(input.titleRaw);
  existing.brandRaw = input.brandRaw ?? existing.brandRaw;
  existing.categoryRaw = input.categoryRaw ?? existing.categoryRaw;
  existing.attributes = { ...existing.attributes, ...input.attributes };
  existing.currentPrice = input.currentPrice;
  existing.originalPrice = input.originalPrice;
  existing.discountPct = discountPct;
  existing.stockStatus = input.stockStatus;
  existing.ratingAvg = input.ratingAvg ?? existing.ratingAvg;
  existing.reviewCount = Math.max(existing.reviewCount, input.reviewCount);
  existing.dataOrigin = input.dataOrigin;
  existing.lastScrapedAt = nowIso;

  if (priceChanged) {
    const delta = input.currentPrice - prevPrice;
    const changePct = prevPrice > 0 ? Math.round((delta / prevPrice) * 1000) / 10 : 0;
    biDb.productPriceHistory.push({
      id: `ph-${crypto.randomUUID().slice(0, 12)}`,
      subjectType: 'competitor',
      competitorPriceId: existing.id,
      internalProductId: null,
      price: input.currentPrice,
      originalPrice: input.originalPrice,
      priceDelta: delta,
      changePct,
      taskId: input.taskId,
      recordedAt: nowIso,
    });
  }

  if (stockChanged) {
    biDb.productStockHistory.push({
      id: `sh-${crypto.randomUUID().slice(0, 12)}`,
      subjectType: 'competitor',
      competitorPriceId: existing.id,
      internalVariantId: null,
      stockStatus: input.stockStatus,
      stockQty: null,
      taskId: input.taskId,
      recordedAt: nowIso,
    });
  }

  return { record: existing, priceChanged, stockChanged };
}

export function appendTrackedCustomerEvent(
  biDb: BiIntelligenceDatabase,
  input: Omit<CustomerEventRecord, 'id' | 'occurredAt'>
): { inserted: boolean; event?: CustomerEventRecord } {
  // Enforce deduplication via eventIdempotencyKey
  if (biDb.customerEvents.some((e) => e.eventIdempotencyKey === input.eventIdempotencyKey)) {
    return { inserted: false };
  }
  const nowIso = new Date().toISOString();
  const created: CustomerEventRecord = {
    id: `evt-${crypto.randomUUID().slice(0, 12)}`,
    ...input,
    occurredAt: nowIso,
  };
  biDb.customerEvents.unshift(created);
  if (biDb.customerEvents.length > 25000) {
    biDb.customerEvents = biDb.customerEvents.slice(0, 25000);
  }
  return { inserted: true, event: created };
}

export function anonymizeCustomerBehaviorData(
  biDb: BiIntelligenceDatabase,
  anonymousCustomerId: string
): { eventsRedacted: number; consentsRevoked: number } {
  const nowIso = new Date().toISOString();
  const replacementId = `redacted-${sha256Hex(anonymousCustomerId + nowIso).slice(0, 14)}`;
  let eventsRedacted = 0;
  let consentsRevoked = 0;

  biDb.trackingConsents.forEach((c) => {
    if (c.anonymousCustomerId === anonymousCustomerId && !c.revokedAt) {
      c.analyticsAllowed = false;
      c.personalizationAllowed = false;
      c.revokedAt = nowIso;
      consentsRevoked += 1;
    }
  });

  biDb.customers.forEach((cust) => {
    if (cust.anonymousCustomerId === anonymousCustomerId) {
      cust.isAnonymized = true;
      cust.crmCustomerRef = null;
      cust.anonymousCustomerId = replacementId;
      cust.updatedAt = nowIso;
    }
  });

  biDb.customerSessions.forEach((s) => {
    if (s.anonymousCustomerId === anonymousCustomerId) {
      s.anonymousCustomerId = replacementId;
      s.referrerDomain = null;
      s.utmSource = null;
      s.utmCampaign = null;
    }
  });

  biDb.customerEvents.forEach((e) => {
    if (e.anonymousCustomerId === anonymousCustomerId) {
      e.anonymousCustomerId = replacementId;
      e.metadata = {};
      eventsRedacted += 1;
    }
  });

  return { eventsRedacted, consentsRevoked };
}
