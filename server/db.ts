import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  buildDefaultEarlyWarningThresholds,
  buildDefaultLoyaltyConfig,
  buildExpandedB2bCompanies,
  buildExpandedWorkSchedules,
  buildInitialServerDb,
  buildRuangrupaDiscounts,
  buildRuangrupaPackages,
  getCuratedWarehouseStock,
  inferCustomerSourceFromLeadSource,
  inferProvinceFromCity,
  syncOverdueWorkNotifications,
} from './seed.ts';
import type { ServerCrmDatabase, ServerUserRecord } from './seed.ts';

const IS_SERVERLESS_RO = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.NOW_REGION
);
const DATA_DIR = process.env.CRM_DATA_DIR?.trim()
  ? path.resolve(process.env.CRM_DATA_DIR.trim())
  : IS_SERVERLESS_RO
  ? path.join(os.tmpdir(), 'ruangrupa-crm-data')
  : path.resolve(process.cwd(), '.data');
const CRM_DB_FILE = path.join(DATA_DIR, 'crm-db.json');
// Completely isolated file for strictly anonymous company feedback — never stores caller identity
const ANONYMOUS_FEEDBACK_FILE = path.join(DATA_DIR, 'anonymous-feedback.json');

export const ANONYMOUS_CATEGORIES = [
  'Kritik',
  'Saran',
  'Ide dan inovasi',
  'Fasilitas kerja',
  'Lingkungan kerja',
  'Pelayanan',
  'Lainnya',
] as const;

export type AnonymousCategory = (typeof ANONYMOUS_CATEGORIES)[number];
export type AnonymousStatus = 'Baru' | 'Diproses' | 'Selesai';

export interface AnonymousFeedbackRecord {
  id: string;
  title: string;
  category: AnonymousCategory;
  message: string;
  status: AnonymousStatus;
  followUpNote: string;
  createdAt: string;
  createdAtMs: number;
  updatedAtMs: number;
  history: {
    status: AnonymousStatus;
    note: string;
    updatedAt: string;
    updatedAtMs: number;
  }[];
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

function ensureDataDir(): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  } catch {
    // Graceful fallback to in-memory store if filesystem is read-only
  }
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
  try {
    ensureDataDir();
    const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Keep cached state in memory on ephemeral/read-only environments
  }
}

export function hashPassword(plainPassword: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(plainPassword: string, salt: string, storedHash: string): boolean {
  if (!plainPassword || !salt || !storedHash) return false;
  try {
    const derived = crypto.scryptSync(plainPassword, salt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function timingSafeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface SignedTokenPayload {
  uid: number;
  role: 'customer' | 'staff' | 'admin';
  ver: number;
  exp: number;
}

export function issueSessionToken(user: ServerUserRecord, ttlHours = 24): string {
  const payload: SignedTokenPayload = {
    uid: user.id,
    role: user.role,
    ver: user.tokenVersion || 1,
    exp: Date.now() + ttlHours * 3600 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SignedTokenPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  if (!timingSafeEqualText(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as SignedTokenPayload;
    if (
      typeof decoded.uid !== 'number' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    if (decoded.role !== 'customer' && decoded.role !== 'staff' && decoded.role !== 'admin') {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

let cachedDb: ServerCrmDatabase | null = null;

function ensureInitialStaffSeed(db: ServerCrmDatabase): ServerCrmDatabase {
  const requiredEmployees: Array<{
    identifier: string;
    employeeCode: string;
    fullName: string;
    email: string;
    phone: string;
    department: string;
    position: string;
  }> = [
    {
      identifier: 'A',
      employeeCode: 'EMP-A',
      fullName: 'Karyawan A',
      email: 'a.team@ruangrupaproperti.id',
      phone: '081288990001',
      department: 'Advisory & Valuasi',
      position: 'Senior Property Consultant',
    },
    {
      identifier: 'S',
      employeeCode: 'EMP-S',
      fullName: 'Karyawan S',
      email: 's.team@ruangrupaproperti.id',
      phone: '081288990002',
      department: 'Client Relations',
      position: 'Client Relations Lead',
    },
    {
      identifier: 'C',
      employeeCode: 'EMP-C',
      fullName: 'Karyawan C',
      email: 'c.team@ruangrupaproperti.id',
      phone: '081288990003',
      department: 'Corporate Leasing',
      position: 'Commercial Leasing Advisor',
    },
    {
      identifier: 'G',
      employeeCode: 'EMP-G',
      fullName: 'Karyawan G',
      email: 'g.team@ruangrupaproperti.id',
      phone: '081288990004',
      department: 'Desain & Fit-Out',
      position: 'Commercial Interior Lead',
    },
    {
      identifier: 'F',
      employeeCode: 'EMP-F',
      fullName: 'Karyawan F',
      email: 'f.team@ruangrupaproperti.id',
      phone: '081288990005',
      department: 'Audit Teknis',
      position: 'Technical & MEP Specialist',
    },
  ];

  let changed = false;
  const isoToday = new Date().toISOString().slice(0, 10);
  const defaultStaffPass = process.env.STAFF_DEFAULT_PASSCODE?.trim() || 'internal';
  const defaultAdminPass = process.env.ADMIN_PASSCODE?.trim() || 'admin';
  const defaultCustomerPass = process.env.CUSTOMER_PASSCODE?.trim() || 'pelanggan';

  // Keep only active supported roles: customer, staff, admin
  const filteredUsers = (Array.isArray(db.users) ? db.users : []).filter(
    (u) =>
      (u.role as string) === 'admin' ||
      (u.role as string) === 'staff' ||
      (u.role as string) === 'customer'
  );
  if (filteredUsers.length !== (db.users || []).length) {
    db.users = filteredUsers;
    changed = true;
  }

  for (const emp of requiredEmployees) {
    const existing = db.users.find(
      (u) => u.role === 'staff' && u.identifier.toUpperCase() === emp.identifier
    );
    if (!existing) {
      const nextId = db.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
      const { salt, hash } = hashPassword(defaultStaffPass);
      db.users.push({
        id: nextId,
        employeeCode: emp.employeeCode,
        identifier: emp.identifier,
        fullName: emp.fullName,
        email: emp.email,
        phone: emp.phone,
        role: 'staff',
        department: emp.department,
        position: emp.position,
        monthlyTaskTarget: 8,
        status: 'Active',
        passwordHash: hash,
        passwordSalt: salt,
        tokenVersion: 1,
        createdAt: isoToday,
        updatedAt: isoToday,
      });
      changed = true;
    } else {
      if (!existing.passwordHash) {
        const { salt, hash } = hashPassword(defaultStaffPass);
        existing.passwordSalt = salt;
        existing.passwordHash = hash;
        existing.updatedAt = isoToday;
        changed = true;
      }
      if (existing.email.includes('ikea-crm.id') || existing.position.includes('B2B')) {
        existing.email = emp.email;
        existing.department = emp.department;
        existing.position = emp.position;
        existing.updatedAt = isoToday;
        changed = true;
      }
    }
  }

  // Ensure Pelanggan account exists with role 'customer'
  const existingCustomer = db.users.find(
    (u) => u.role === 'customer' && u.identifier.toLowerCase() === 'pelanggan'
  );
  if (!existingCustomer) {
    const nextId = db.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    const { salt, hash } = hashPassword(defaultCustomerPass);
    db.users.push({
      id: nextId,
      employeeCode: 'CUST-001',
      identifier: 'pelanggan',
      fullName: 'Pelanggan Ruangrupa',
      email: 'pelanggan@ruangrupaproperti.id',
      phone: '081200001122',
      role: 'customer',
      department: 'Pelanggan',
      position: 'Pelanggan Terdaftar',
      monthlyTaskTarget: 0,
      status: 'Active',
      passwordHash: hash,
      passwordSalt: salt,
      tokenVersion: 1,
      createdAt: isoToday,
      updatedAt: isoToday,
    });
    changed = true;
  } else if (!existingCustomer.passwordHash) {
    const { salt, hash } = hashPassword(defaultCustomerPass);
    existingCustomer.passwordSalt = salt;
    existingCustomer.passwordHash = hash;
    existingCustomer.updatedAt = isoToday;
    changed = true;
  }

  const adminUser = db.users.find((u) => u.role === 'admin');
  if (adminUser) {
    if (adminUser.identifier !== 'admin') {
      adminUser.identifier = 'admin';
      changed = true;
    }
    if (adminUser.email.includes('ikea-crm.id') || adminUser.fullName.includes('IKEA')) {
      adminUser.fullName = 'Administrator Ruangrupa';
      adminUser.email = 'admin@ruangrupaproperti.id';
      adminUser.position = 'Managing Partner / Admin';
      changed = true;
    }
    if (!adminUser.passwordHash || !db.authPasscodesNormalizedV2) {
      const { salt, hash } = hashPassword(defaultAdminPass);
      adminUser.passwordSalt = salt;
      adminUser.passwordHash = hash;
      adminUser.updatedAt = isoToday;
      changed = true;
    }
  }

  if (!db.authPasscodesNormalizedV2) {
    if (db.settings?.announcement?.includes('B2B')) {
      db.settings.announcement =
        'Platform CRM terpadu untuk konsultansi properti komersial, studi kelayakan lahan, masterplan kawasan, dan advisory interior.';
    }
    if (db.loyaltyConfig?.tierRules) {
      db.loyaltyConfig.tierRules = db.loyaltyConfig.tierRules.map((r) => ({
        ...r,
        benefitSummary: r.benefitSummary
          .replace(/\bB2B\b/gi, 'layanan')
          .replace(/\bPIC\b/gi, 'Consultant'),
      }));
    }
    if (Array.isArray(db.products)) {
      db.products = db.products.map((p) => ({
        ...p,
        flavor: p.flavor.replace(/\bB2B\b/gi, 'komersial'),
        description: p.description.replace(/\btransaksi B2B\b/gi, 'transaksi properti').replace(/\bB2B\b/gi, ''),
      }));
    }
    if (Array.isArray(db.workNotifications)) {
      db.workNotifications = db.workNotifications.map((n) => ({
        ...n,
        title: n.title.replace(/•\s*PIC\s+/g, '• Tim '),
      }));
    }
    if (Array.isArray(db.b2bCompanies)) {
      db.b2bCompanies = db.b2bCompanies.map((c) => ({
        ...c,
        cooperationNotes: c.cooperationNotes.replace(/\btermin B2B\b/gi, 'termin').replace(/\bB2B\b/gi, '').trim(),
        initialCommunicationNote: c.initialCommunicationNote.replace(/\bPIC\b/g, 'Kontak utama').replace(/\bB2B\b/gi, '').trim(),
        orders: (c.orders || []).map((o) => ({
          ...o,
          paymentStatus: o.paymentStatus === 'Termin B2B' ? 'Termin' : o.paymentStatus,
        })),
        pics: (c.pics || []).map((p) => ({
          ...p,
          relationshipNotes: p.relationshipNotes.replace(/\bPIC\b/g, 'Kontak').replace(/\bB2B\b/gi, '').trim(),
        })),
      }));
    }
    db.authPasscodesNormalizedV2 = true;
    changed = true;
  }

  if (ensureMinimumDemoEntities(db)) {
    changed = true;
  }

  if (changed) {
    writeJsonAtomic(CRM_DB_FILE, db);
  }
  return db;
}

function ensureMinimumDemoEntities(db: ServerCrmDatabase): boolean {
  let changed = false;
  const nowMs = Date.now();

  if (!Array.isArray(db.orders) || db.orders.length > 0) {
    db.orders = [];
    changed = true;
  }
  if (!Array.isArray(db.b2bCompanies)) {
    db.b2bCompanies = [];
    changed = true;
  }

  // Strip obsolete B2C/retail keys from persisted JSON if migrating from legacy IKEA build
  const rawRecord = db as unknown as Record<string, unknown>;
  for (const legacyKey of [
    'b2cCustomers',
    'tickets',
    'complaints',
    'complaintCategories',
    'complaintNotifications',
  ]) {
    if (legacyKey in rawRecord) {
      delete rawRecord[legacyKey];
      changed = true;
    }
  }

  // One-time rebrand migration for existing persisted .data/crm-db.json
  const hasLegacyIkeaProducts =
    Array.isArray(db.products) &&
    db.products.some(
      (p) =>
        (p.officialUrl || '').includes('ikea') ||
        (p.image || '').includes('/assets/ikea') ||
        ['BILLY', 'LACK', 'MALM', 'POÄNG', 'MICKE', 'ALEX', 'RANARP'].includes(
          p.modelName || ''
        )
    );

  if (!db.ruangrupaB2bRebrandApplied || hasLegacyIkeaProducts || !Array.isArray(db.products) || db.products.length === 0) {
    db.products = buildRuangrupaPackages();
    db.b2bDiscounts = buildRuangrupaDiscounts();
    db.settings = {
      companyName: 'Ruangrupa Properti',
      email: 'consultancy@ruangrupaproperti.id',
      whatsapp: '+62 811-9008-7766',
      address: 'Jl. Kemang Raya No. 48, Jakarta Selatan 12730',
      announcement:
        'Platform CRM terpadu untuk konsultansi properti komersial, studi kelayakan lahan, masterplan kawasan, dan advisory interior korporat.',
    };

    const rebrandedCompanies = buildExpandedB2bCompanies(nowMs);
    const rebrandedByPt = new Map(
      rebrandedCompanies.map((c) => [c.ptName.trim().toLowerCase(), c])
    );

    const existingCustomCompanies = db.b2bCompanies.filter(
      (c) => !rebrandedByPt.has((c.ptName || '').trim().toLowerCase())
    );
    db.b2bCompanies = [...rebrandedCompanies, ...existingCustomCompanies];

    const customPtSet = new Set(existingCustomCompanies.map((c) => c.ptName.trim().toLowerCase()));
    const freshSchedules = buildExpandedWorkSchedules(db.b2bCompanies, nowMs);
    const existingCustomSchedules = (Array.isArray(db.workSchedules) ? db.workSchedules : []).filter(
      (s) => customPtSet.has((s.ptName || '').trim().toLowerCase())
    );
    db.workSchedules = [...freshSchedules, ...existingCustomSchedules];
    db.workNotifications = [];
    db.stockCuratedWarehouseApplied = true;
    db.ruangrupaB2bRebrandApplied = true;
    changed = true;
  } else {
    const expandedCompanies = buildExpandedB2bCompanies(nowMs);
    for (const comp of expandedCompanies) {
      const ptLower = comp.ptName.trim().toLowerCase();
      const exists = db.b2bCompanies.some(
        (c) => (c.ptName || '').trim().toLowerCase() === ptLower
      );
      if (!exists) {
        const usedIds = new Set(db.b2bCompanies.map((c) => c.id));
        const nextId = usedIds.has(comp.id)
          ? db.b2bCompanies.reduce((m, c) => Math.max(m, c.id), 0) + 1
          : comp.id;
        db.b2bCompanies.push({ ...comp, id: nextId });
        changed = true;
      }
    }
  }

  if (!Array.isArray(db.b2bDiscounts)) {
    db.b2bDiscounts = buildRuangrupaDiscounts();
    changed = true;
  }

  if (!db.stockCuratedWarehouseApplied && Array.isArray(db.products)) {
    db.products = db.products.map((p) => ({
      ...p,
      stock: getCuratedWarehouseStock(p.id),
    }));
    db.stockCuratedWarehouseApplied = true;
    changed = true;
  }

  if (!Array.isArray(db.workSchedules) || db.workSchedules.length === 0) {
    db.workSchedules = buildExpandedWorkSchedules(db.b2bCompanies, nowMs);
    changed = true;
  }

  if (!Array.isArray(db.workNotifications)) {
    db.workNotifications = [];
    changed = true;
  }

  // Ensure every company has normalized province + customerSource fields
  for (const comp of db.b2bCompanies) {
    if (!comp.province) {
      comp.province = inferProvinceFromCity(comp.city);
      changed = true;
    }
    if (!comp.customerSource) {
      const inferred = inferCustomerSourceFromLeadSource(comp.leadSource);
      comp.customerSource = inferred;
      if (!comp.firstTouchAttribution) comp.firstTouchAttribution = inferred;
      if (!comp.lastTouchAttribution) comp.lastTouchAttribution = inferred;
      changed = true;
    }
    if (!Array.isArray(comp.sourceHistory)) {
      comp.sourceHistory = [];
      changed = true;
    }
  }

  // Ensure new CRM KPI & Module collections exist (empty by default — zero fabricated metrics)
  if (!Array.isArray(db.marketingCosts)) {
    db.marketingCosts = [];
    changed = true;
  }
  if (!db.loyaltyConfig) {
    db.loyaltyConfig = buildDefaultLoyaltyConfig();
    changed = true;
  }
  if (!Array.isArray(db.couponRedemptions)) {
    db.couponRedemptions = [];
    changed = true;
  }
  if (!Array.isArray(db.emailCampaigns)) {
    db.emailCampaigns = [];
    changed = true;
  }
  if (!Array.isArray(db.websitePromos)) {
    db.websitePromos = [];
    changed = true;
  }
  if (!Array.isArray(db.websiteEngagementEvents)) {
    db.websiteEngagementEvents = [];
    changed = true;
  }
  if (!Array.isArray(db.customerSurveys)) {
    db.customerSurveys = [];
    changed = true;
  }
  if (!Array.isArray(db.customerComplaints)) {
    db.customerComplaints = [];
    changed = true;
  }
  if (!db.earlyWarningThresholds) {
    db.earlyWarningThresholds = buildDefaultEarlyWarningThresholds();
    changed = true;
  }
  if (!Array.isArray(db.earlyWarningCases)) {
    db.earlyWarningCases = [];
    changed = true;
  }

  const syncedNotifs = syncOverdueWorkNotifications(
    db.workSchedules,
    db.workNotifications,
    nowMs
  );
  if (JSON.stringify(syncedNotifs) !== JSON.stringify(db.workNotifications)) {
    db.workNotifications = syncedNotifs;
    changed = true;
  }

  return changed;
}

export function getServerDb(): ServerCrmDatabase {
  if (cachedDb) return cachedDb;
  ensureDataDir();
  if (!fs.existsSync(CRM_DB_FILE)) {
    const fresh = buildInitialServerDb(Date.now());
    ensureInitialStaffSeed(fresh);
    writeJsonAtomic(CRM_DB_FILE, fresh);
    cachedDb = fresh;
    return cachedDb;
  }
  try {
    const raw = fs.readFileSync(CRM_DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as ServerCrmDatabase;
    cachedDb = ensureInitialStaffSeed(parsed);
    return cachedDb;
  } catch {
    const fresh = buildInitialServerDb(Date.now());
    ensureInitialStaffSeed(fresh);
    writeJsonAtomic(CRM_DB_FILE, fresh);
    cachedDb = fresh;
    return cachedDb;
  }
}

export function saveServerDb(nextDb: ServerCrmDatabase): ServerCrmDatabase {
  const synced: ServerCrmDatabase = {
    ...nextDb,
    orders: [],
    workSchedules: Array.isArray(nextDb.workSchedules) ? nextDb.workSchedules : [],
    workNotifications: syncOverdueWorkNotifications(
      Array.isArray(nextDb.workSchedules) ? nextDb.workSchedules : [],
      Array.isArray(nextDb.workNotifications) ? nextDb.workNotifications : [],
      Date.now()
    ),
  };
  cachedDb = synced;
  writeJsonAtomic(CRM_DB_FILE, synced);
  return cachedDb;
}

export function sanitizeUserDto(u: ServerUserRecord) {
  return {
    id: u.id,
    employeeCode: u.employeeCode,
    identifier: u.identifier,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    role: u.role,
    department: u.department,
    position: u.position,
    monthlyTaskTarget: u.monthlyTaskTarget,
    status: u.status,
    hasPassword: Boolean(u.passwordHash),
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export function sanitizeDbForInternalClient(db: ServerCrmDatabase) {
  return {
    ...db,
    users: db.users.map(sanitizeUserDto),
  };
}

// ============================================================================
// STRICTLY ANONYMOUS FEEDBACK STORAGE (ISOLATED FILE, ZERO IDENTITY FIELDS)
// ============================================================================
let cachedFeedback: AnonymousFeedbackRecord[] | null = null;

function readAnonymousFeedbackStore(): AnonymousFeedbackRecord[] {
  if (cachedFeedback) return cachedFeedback;
  ensureDataDir();
  if (!fs.existsSync(ANONYMOUS_FEEDBACK_FILE)) {
    writeJsonAtomic(ANONYMOUS_FEEDBACK_FILE, []);
    cachedFeedback = [];
    return cachedFeedback;
  }
  try {
    const raw = fs.readFileSync(ANONYMOUS_FEEDBACK_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    cachedFeedback = Array.isArray(parsed) ? parsed : [];
    return cachedFeedback;
  } catch {
    cachedFeedback = [];
    return cachedFeedback;
  }
}

function writeAnonymousFeedbackStore(list: AnonymousFeedbackRecord[]): void {
  cachedFeedback = list;
  writeJsonAtomic(ANONYMOUS_FEEDBACK_FILE, list);
}

/**
 * Intentionally accepts ONLY { title, category, message } — NO user/caller/request parameters exist.
 */
export function appendAnonymousFeedback(input: {
  title: string;
  category: AnonymousCategory;
  message: string;
}): AnonymousFeedbackRecord {
  const list = [...readAnonymousFeedbackStore()];
  const nowMs = Date.now();
  const createdAt = new Date(nowMs).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const nextSeq = list.length + 1;
  const record: AnonymousFeedbackRecord = {
    id: `MSK-${new Date(nowMs).getFullYear()}-${String(nextSeq).padStart(4, '0')}`,
    title: input.title,
    category: input.category,
    message: input.message,
    status: 'Baru',
    followUpNote: '',
    createdAt,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
    history: [
      {
        status: 'Baru',
        note: 'Masukan anonim diterima sistem.',
        updatedAt: createdAt,
        updatedAtMs: nowMs,
      },
    ],
  };
  const updated = [record, ...list];
  writeAnonymousFeedbackStore(updated);
  return record;
}

export function listAnonymousFeedback(filters?: {
  status?: string;
  category?: string;
  q?: string;
}): AnonymousFeedbackRecord[] {
  const list = readAnonymousFeedbackStore();
  const q = (filters?.q || '').trim().toLowerCase();
  return list.filter((item) => {
    if (filters?.status && filters.status !== 'ALL' && item.status !== filters.status) {
      return false;
    }
    if (filters?.category && filters.category !== 'ALL' && item.category !== filters.category) {
      return false;
    }
    if (q) {
      return (
        item.title.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q)
      );
    }
    return true;
  });
}

export function updateAnonymousFeedbackStatus(
  id: string,
  patch: { status: AnonymousStatus; followUpNote?: string }
): AnonymousFeedbackRecord | null {
  const list = [...readAnonymousFeedbackStore()];
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;

  const existing = list[idx];
  const nowMs = Date.now();
  const updatedAt = new Date(nowMs).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  const nextNote =
    typeof patch.followUpNote === 'string' ? patch.followUpNote.trim() : existing.followUpNote;

  const updatedRecord: AnonymousFeedbackRecord = {
    ...existing,
    status: patch.status,
    followUpNote: nextNote,
    updatedAtMs: nowMs,
    history: [
      {
        status: patch.status,
        note: nextNote || `Status diperbarui menjadi ${patch.status}.`,
        updatedAt,
        updatedAtMs: nowMs,
      },
      ...existing.history,
    ],
  };

  list[idx] = updatedRecord;
  writeAnonymousFeedbackStore(list);
  return updatedRecord;
}
