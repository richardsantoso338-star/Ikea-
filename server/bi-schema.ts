export type DataOrigin = 'internal' | 'scraped' | 'csv_import' | 'demo';

export interface CompetitorRecord {
  id: string;
  code: string;
  name: string;
  baseUrl: string;
  countryCode: string;
  isActive: boolean;
  defaultRateLimitMs: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type ScrapingSourceType =
  | 'html_crawler'
  | 'json_api'
  | 'csv_import'
  | 'playwright_adapter';

export interface ScrapingSourceRecord {
  id: string;
  competitorId: string;
  connectorKey: string;
  sourceType: ScrapingSourceType;
  entryUrl: string;
  robotsTxtAllowed: boolean;
  lastRobotsCheckAt: string | null;
  rateLimitMs: number;
  cronSchedule: string | null;
  selectorConfig: Record<string, string>;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ScrapingTaskStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'partial_failed'
  | 'failed'
  | 'blocked_robots'
  | 'cancelled';

export interface ScrapingTaskRecord {
  id: string;
  sourceId: string;
  competitorId: string;
  triggeredBy: 'scheduler' | 'manual' | 'csv_upload';
  triggeredByUserId: string;
  status: ScrapingTaskStatus;
  itemsDiscovered: number;
  itemsSaved: number;
  itemsPriceChanged: number;
  itemsStockChanged: number;
  errorSummary: string | null;
  startedAt: string;
  finishedAt: string | null;
  createdAt: string;
}

export interface ScrapingLogRecord {
  id: string;
  taskId: string;
  level: 'info' | 'warn' | 'error';
  targetUrl: string | null;
  httpStatus: number | null;
  message: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ProductCategoryRecord {
  id: string;
  parentId: string | null;
  slug: string;
  name: string;
  level: number;
  createdAt: string;
}

export interface DimensionsCm {
  width?: number | null;
  depth?: number | null;
  height?: number | null;
}

export interface BiProductRecord {
  id: string;
  internalSku: string;
  brand: string;
  name: string;
  normalizedName: string;
  categoryId: string | null;
  categoryName: string;
  functionGroup: string | null;
  materialPrimary: string | null;
  designStyle: string | null;
  sizeTier: string | null;
  dimensionsCm: DimensionsCm | null;
  basePrice: number;
  currency: 'IDR';
  isActive: boolean;
  dataOrigin: 'internal' | 'demo';
  crmProductId?: number;
  createdAt: string;
  updatedAt: string;
}

export interface BiProductVariantRecord {
  id: string;
  productId: string;
  variantSku: string;
  color: string | null;
  finish: string | null;
  sizeLabel: string | null;
  price: number;
  stockQty: number;
  attributes: Record<string, string | number | boolean | null>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StockStatus =
  | 'in_stock'
  | 'low_stock'
  | 'out_of_stock'
  | 'preorder'
  | 'unknown';

export interface CompetitorPriceRecord {
  id: string;
  competitorId: string;
  sourceId: string | null;
  externalSku: string | null;
  externalUrl: string;
  urlHash: string;
  titleRaw: string;
  normalizedTitle: string;
  brandRaw: string | null;
  categoryRaw: string | null;
  attributes: {
    material?: string | null;
    designStyle?: string | null;
    dimensionsText?: string | null;
    sizeTier?: string | null;
    color?: string | null;
    [key: string]: unknown;
  };
  currentPrice: number;
  originalPrice: number | null;
  discountPct: number | null;
  currency: 'IDR';
  stockStatus: StockStatus;
  ratingAvg: number | null;
  reviewCount: number;
  dataOrigin: 'scraped' | 'csv_import' | 'demo';
  firstSeenAt: string;
  lastScrapedAt: string;
}

export type MatchStatus = 'auto_matched' | 'verified' | 'rejected' | 'needs_review';

export interface ProductMatchRecord {
  id: string;
  internalProductId: string;
  internalVariantId: string | null;
  competitorPriceId: string;
  similarityScore: number;
  matchSignals: {
    titleSimilarity: number;
    categoryMatch: number;
    materialMatch: number;
    dimensionMatch: number;
    brandMatch: number;
    priceProximity: number;
    weightsVersion: string;
  };
  matchStatus: MatchStatus;
  verifiedByUserId: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductPriceHistoryRecord {
  id: string;
  subjectType: 'competitor' | 'internal';
  competitorPriceId: string | null;
  internalProductId: string | null;
  price: number;
  originalPrice: number | null;
  priceDelta: number;
  changePct: number;
  taskId: string | null;
  recordedAt: string;
}

export interface ProductStockHistoryRecord {
  id: string;
  subjectType: 'competitor' | 'internal';
  competitorPriceId: string | null;
  internalVariantId: string | null;
  stockStatus: StockStatus;
  stockQty: number | null;
  taskId: string | null;
  recordedAt: string;
}

export type BiCustomerType =
  | 'anonymous_visitor'
  | 'registered_user'
  | 'confirmed_buyer'
  | 'b2b_client';

export interface BiCustomerRecord {
  id: string;
  anonymousCustomerId: string;
  customerType: BiCustomerType;
  crmCustomerRef: string | null;
  segmentRfm: string | null;
  isAnonymized: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface TrackingConsentRecord {
  id: string;
  anonymousCustomerId: string;
  analyticsAllowed: boolean;
  personalizationAllowed: boolean;
  policyVersion: string;
  consentedAt: string;
  revokedAt: string | null;
}

export interface CustomerSessionRecord {
  id: string;
  sessionTokenHash: string;
  anonymousCustomerId: string;
  deviceType: string;
  referrerDomain: string | null;
  utmSource: string | null;
  utmCampaign: string | null;
  startedAt: string;
  endedAt: string | null;
  pageViewsCount: number;
}

export type CustomerEventType =
  | 'page_view'
  | 'product_view'
  | 'product_search'
  | 'add_to_cart'
  | 'remove_from_cart'
  | 'add_to_wishlist'
  | 'begin_checkout'
  | 'purchase'
  | 'product_review';

export interface CustomerEventRecord {
  id: string;
  eventIdempotencyKey: string;
  anonymousCustomerId: string;
  sessionId: string;
  eventType: CustomerEventType;
  productId: string | null;
  variantId: string | null;
  searchQuery: string | null;
  quantity: number | null;
  priceSnapshot: number | null;
  dataOrigin: 'internal' | 'demo';
  metadata: Record<string, unknown>;
  occurredAt: string;
}

export type BiPaymentStatus = 'paid' | 'pending' | 'failed' | 'refunded';
export type BiOrderStatus = 'completed' | 'processing' | 'pending' | 'cancelled' | 'returned';

export interface BiOrderRecord {
  id: string;
  externalOrderNumber: string;
  anonymousCustomerId: string;
  channel: 'b2c_web' | 'b2b_contract' | 'direct_crm';
  paymentStatus: BiPaymentStatus;
  orderStatus: BiOrderStatus;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  currency: 'IDR';
  dataOrigin: 'internal' | 'demo';
  orderedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface BiOrderItemRecord {
  id: string;
  orderId: string;
  productId: string;
  variantId: string | null;
  categoryId: string | null;
  productNameSnapshot: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
}

export interface ProductReviewRecord {
  id: string;
  sourceScope: 'internal_customer' | 'competitor_scraped' | 'csv_import';
  productId: string | null;
  competitorPriceId: string | null;
  anonymousCustomerId: string | null;
  externalReviewHash: string;
  rating: number;
  reviewText: string;
  sentimentLabel: 'positive' | 'neutral' | 'negative';
  sentimentScore: number;
  topics: string[];
  verifiedPurchase: boolean;
  dataOrigin: DataOrigin;
  reviewedAt: string;
  createdAt: string;
}

export type AnalyticsSnapshotType =
  | 'sales_kpi'
  | 'rfm'
  | 'cohort'
  | 'market_basket'
  | 'funnel'
  | 'market_trend'
  | 'competitor_matrix'
  | 'review_intel'
  | 'segmentation';

export interface AnalyticsSnapshotRecord {
  id: string;
  snapshotType: AnalyticsSnapshotType;
  periodStart: string;
  periodEnd: string;
  sampleSize: number;
  dataSourcesUsed: string[];
  metricsPayload: Record<string, unknown>;
  limitations: string[];
  computedAt: string;
}

export interface AiInsightDataBasis {
  periodStart: string;
  periodEnd: string;
  sampleSize: number;
  dataSources: string[];
  method: string;
  limitations: string[];
}

export interface AiInsightRecord {
  id: string;
  snapshotId: string;
  insightScope: string;
  title: string;
  facts: string[];
  calculations: string[];
  aiInterpretation: string[];
  hypotheses: string[];
  recommendations: {
    action: string;
    priority: 'high' | 'medium' | 'low';
    rationale: string;
  }[];
  dataBasis: AiInsightDataBasis;
  providerSlotUsed: number | null;
  failoverTrace: {
    slot: number;
    outcome: 'skipped' | 'rate_limited' | 'error' | 'success';
    reason?: string;
  }[];
  isDeterministicFallback: boolean;
  generatedByUserId: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  actorUserId: string;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string | null;
  status: 'success' | 'blocked' | 'failed';
  details: Record<string, unknown>;
  createdAt: string;
}

export interface BiIntelligenceSettings {
  consentBannerEnabled: boolean;
  consentPolicyVersion: string;
  defaultScrapeIntervalHours: number;
  requireRobotsCompliance: boolean;
  autoMatchThreshold: number;
  reviewMatchThreshold: number;
  updatedAt: string;
}

export interface BiIntelligenceDatabase {
  schemaVersion: number;
  competitors: CompetitorRecord[];
  scrapingSources: ScrapingSourceRecord[];
  scrapingTasks: ScrapingTaskRecord[];
  scrapingLogs: ScrapingLogRecord[];
  productCategories: ProductCategoryRecord[];
  products: BiProductRecord[];
  productVariants: BiProductVariantRecord[];
  competitorPrices: CompetitorPriceRecord[];
  productMatches: ProductMatchRecord[];
  productPriceHistory: ProductPriceHistoryRecord[];
  productStockHistory: ProductStockHistoryRecord[];
  customers: BiCustomerRecord[];
  trackingConsents: TrackingConsentRecord[];
  customerSessions: CustomerSessionRecord[];
  customerEvents: CustomerEventRecord[];
  orders: BiOrderRecord[];
  orderItems: BiOrderItemRecord[];
  productReviews: ProductReviewRecord[];
  analyticsSnapshots: AnalyticsSnapshotRecord[];
  aiInsights: AiInsightRecord[];
  auditLogs: AuditLogRecord[];
  settings: BiIntelligenceSettings;
}
