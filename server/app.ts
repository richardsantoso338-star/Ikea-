import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  ANONYMOUS_CATEGORIES,
  appendAnonymousFeedback,
  getServerDb,
  hashPassword,
  issueSessionToken,
  listAnonymousFeedback,
  sanitizeDbForInternalClient,
  sanitizeUserDto,
  saveServerDb,
  updateAnonymousFeedbackStatus,
  verifyPassword,
  verifySessionToken,
} from './db.ts';
import type { AnonymousCategory, AnonymousStatus } from './db.ts';
import {
  computeAdminEmployeePerformance,
  computeAdminPurchaseInsights,
  computeAdminSalesAnalytics,
} from './analytics.ts';
import {
  buildWorkspaceZipBuffer,
  collectWorkspaceFiles,
  getGithubConfig,
  pushWorkspaceToGithub,
} from './github.ts';
import { buildInitialServerDb, syncOverdueWorkNotifications } from './seed.ts';
import type { ServerUserRecord } from './seed.ts';

interface AuthenticatedRequest extends Request {
  authUser?: ServerUserRecord;
}

const SESSION_COOKIE_NAME = 'ikea_session';

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

function isSecureRequest(req: Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return req.secure || forwardedProto === 'https';
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=86400${secureFlag}`
  );
}

function clearSessionCookie(req: Request, res: Response): void {
  const secureFlag = isSecureRequest(req) ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secureFlag}`
  );
}

function getBearerToken(req: Request): string {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    const bearer = header.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookieHeader(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || '';
}

function hasAuthorizationBearer(req: Request): boolean {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') && header.slice(7).trim().length > 0;
}

function isSameOriginCookieMutation(req: Request): boolean {
  if (hasAuthorizationBearer(req)) return true;
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (!expectedHost) return true;
  if (typeof origin === 'string' && origin) {
    try {
      return new URL(origin).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }
  if (typeof referer === 'string' && referer) {
    try {
      return new URL(referer).host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }
  return true;
}

function authenticateMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isSameOriginCookieMutation(req)) {
    res.status(403).json({ error: 'Permintaan lintas origin tidak diizinkan.' });
    return;
  }
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
    return;
  }
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah kedaluwarsa.' });
    return;
  }
  const db = getServerDb();
  const user = db.users.find((u) => u.id === payload.uid);
  if (!user || user.status !== 'Active') {
    res.status(401).json({ error: 'Akun tidak ditemukan atau sedang dinonaktifkan.' });
    return;
  }
  if ((user.tokenVersion || 1) !== payload.ver) {
    res.status(401).json({ error: 'Sesi dicabut setelah perubahan kredensial. Silakan login ulang.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireRole(roles: Array<'customer' | 'staff' | 'admin'>) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    authenticateMiddleware(req, res, () => {
      if (!req.authUser || !roles.includes(req.authUser.role)) {
        res.status(403).json({
          error: 'Akses ditolak. Peran Anda tidak memiliki izin untuk mengakses resource ini.',
        });
        return;
      }
      next();
    });
  };
}

function formatNowLabel(): string {
  return new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getEffectivePrice(price: number, promoDiscount: number): number {
  return promoDiscount > 0 ? Math.round(price * (1 - promoDiscount / 100)) : price;
}

function computeAutoLoyaltyTier(paidOrdersCount: number): 'Member Baru' | 'Bronze' | 'Silver' | 'Gold' {
  if (paidOrdersCount >= 31) return 'Gold';
  if (paidOrdersCount >= 11) return 'Silver';
  if (paidOrdersCount >= 1) return 'Bronze';
  return 'Member Baru';
}

export function createApiApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Guard for serverless runtimes (such as Vercel Node) that may pre-parse JSON req.body
  app.use((req, _res, next) => {
    const reqWithFlag = req as Request & { _body?: boolean };
    if (req.body !== undefined && typeof req.body === 'object' && req.body !== null) {
      reqWithFlag._body = true;
    }
    next();
  });

  app.use(express.json({ limit: '6mb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // =========================================================================
  // 1. AUTHENTICATION & BOOTSTRAP ROUTES
  // =========================================================================
  app.get('/api/auth/status', (_req, res) => {
    const db = getServerDb();
    const admin = db.users.find((u) => u.role === 'admin');
    const employeesNeedPassword = db.users
      .filter((u) => u.role === 'staff' && !u.passwordHash)
      .map((u) => u.identifier);
    const cust = db.users.find((u) => u.role === 'customer' && u.email === 'pelanggan@gmail.com');
    res.json({
      adminConfigured: Boolean(admin?.passwordHash),
      employeesNeedPassword,
      customerNeedsPassword: Boolean(cust && !cust.passwordHash),
    });
  });

  app.post('/api/auth/admin-setup', (req, res) => {
    const { adminPassword, initialEmployeePassword } = req.body || {};
    if (typeof adminPassword !== 'string' || adminPassword.trim().length < 6) {
      res.status(400).json({ error: 'Kata sandi Admin minimal 6 karakter.' });
      return;
    }

    const db = getServerDb();
    const admin = db.users.find((u) => u.role === 'admin');
    if (!admin) {
      res.status(500).json({ error: 'Akun Administrator tidak ditemukan.' });
      return;
    }
    if (admin.passwordHash) {
      res.status(409).json({ error: 'Kata sandi Admin sudah dikonfigurasi sebelumnya.' });
      return;
    }

    const adminHash = hashPassword(adminPassword.trim());
    admin.passwordSalt = adminHash.salt;
    admin.passwordHash = adminHash.hash;
    admin.updatedAt = new Date().toISOString().slice(0, 10);

    if (typeof initialEmployeePassword === 'string' && initialEmployeePassword.trim().length >= 6) {
      const empPlain = initialEmployeePassword.trim();
      for (const u of db.users) {
        if (u.role === 'staff' && !u.passwordHash) {
          const empHash = hashPassword(empPlain);
          u.passwordSalt = empHash.salt;
          u.passwordHash = empHash.hash;
          u.updatedAt = new Date().toISOString().slice(0, 10);
        }
      }
    }

    saveServerDb(db);
    const token = issueSessionToken(admin);
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUserDto(admin) });
  });

  app.post('/api/auth/claim-account', (req, res) => {
    const { identifier, password } = req.body || {};
    if (typeof identifier !== 'string' || !identifier.trim()) {
      res.status(400).json({ error: 'Masukkan username atau email akun.' });
      return;
    }
    if (typeof password !== 'string' || password.trim().length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }

    const cleanId = identifier.trim().toLowerCase();
    const db = getServerDb();
    const target = db.users.find(
      (u) =>
        (u.identifier.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId) &&
        u.role !== 'admin'
    );

    if (!target) {
      res.status(404).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    if (target.status !== 'Active') {
      res.status(403).json({ error: 'Akun sedang dinonaktifkan oleh Admin.' });
      return;
    }
    if (target.passwordHash) {
      res.status(409).json({
        error: 'Akun ini sudah memiliki kata sandi. Silakan login atau minta Admin reset kata sandi.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password.trim());
    target.passwordSalt = salt;
    target.passwordHash = hash;
    target.updatedAt = new Date().toISOString().slice(0, 10);
    saveServerDb(db);

    const token = issueSessionToken(target);
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUserDto(target) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body || {};
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username/email dan kata sandi wajib diisi.' });
      return;
    }
    const cleanId = identifier.trim().toLowerCase();
    const db = getServerDb();
    const user = db.users.find(
      (u) => u.identifier.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId
    );
    if (!user) {
      res.status(401).json({ error: 'Username / email atau kata sandi salah.' });
      return;
    }
    if (user.status !== 'Active') {
      res.status(403).json({ error: 'Akun Anda berstatus nonaktif. Hubungi Administrator.' });
      return;
    }
    if (!user.passwordHash) {
      res.status(409).json({
        code: user.role === 'admin' ? 'ADMIN_SETUP_REQUIRED' : 'PASSWORD_SETUP_REQUIRED',
        error:
          user.role === 'admin'
            ? 'Kata sandi Admin belum diatur. Lakukan pengaturan awal terlebih dahulu.'
            : 'Kata sandi akun ini belum diaktivasi. Buat kata sandi baru atau hubungi Admin.',
      });
      return;
    }

    const ok = verifyPassword(password, user.passwordSalt, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'Username / email atau kata sandi salah.' });
      return;
    }

    const token = issueSessionToken(user);
    setSessionCookie(req, res, token);
    res.json({ token, user: sanitizeUserDto(user) });
  });

  app.post('/api/auth/register', (req, res) => {
    const { fullName, email, phone, password } = req.body || {};
    if (
      typeof fullName !== 'string' ||
      typeof email !== 'string' ||
      typeof phone !== 'string' ||
      typeof password !== 'string' ||
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      password.trim().length < 6
    ) {
      res.status(400).json({
        error: 'Lengkapi nama, email, nomor HP, dan kata sandi minimal 6 karakter.',
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const db = getServerDb();
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail || u.identifier.toLowerCase() === cleanEmail)) {
      res.status(409).json({ error: 'Email tersebut sudah terdaftar.' });
      return;
    }

    const nextUserId = db.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    const nextCustId = db.b2cCustomers.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const { salt, hash } = hashPassword(password.trim());
    const todayIso = new Date().toISOString().slice(0, 10);

    const newUser: ServerUserRecord = {
      id: nextUserId,
      employeeCode: `CUST-${String(nextCustId).padStart(3, '0')}`,
      identifier: cleanEmail,
      fullName: fullName.trim(),
      email: cleanEmail,
      phone: phone.trim(),
      role: 'customer',
      department: 'Customer',
      position: 'IKEA Family Member',
      monthlyTaskTarget: 0,
      status: 'Active',
      passwordSalt: salt,
      passwordHash: hash,
      tokenVersion: 1,
      createdAt: todayIso,
      updatedAt: todayIso,
    };

    db.users.push(newUser);
    db.b2cCustomers.push({
      id: nextCustId,
      customerCode: `CUST-B2C-${String(nextCustId).padStart(4, '0')}`,
      fullName: fullName.trim(),
      email: cleanEmail,
      phone: phone.trim(),
      whatsapp: phone.trim(),
      address: '-',
      city: 'Jakarta',
      category: 'Member Baru',
      crmStatus: 'Active',
      manualLoyaltyTier: 'Member Baru',
      loyaltyHistory: [],
      internalNotes: 'Registrasi akun Customer Portal',
      activities: [],
      createdAt: 'Hari ini',
      createdAtMs: Date.now(),
    });

    saveServerDb(db);
    const token = issueSessionToken(newUser);
    setSessionCookie(req, res, token);
    res.status(201).json({ token, user: sanitizeUserDto(newUser) });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', authenticateMiddleware, (req: AuthenticatedRequest, res) => {
    const token = getBearerToken(req);
    res.json({ token, user: sanitizeUserDto(req.authUser!) });
  });

  // =========================================================================
  // 2. PUBLIC STOREFRONT ROUTES (STRICTLY NON-SENSITIVE CATALOG & CHECKOUT)
  // =========================================================================
  app.get('/api/store/bootstrap', (_req, res) => {
    const db = getServerDb();
    res.json({
      products: db.products,
      settings: db.settings,
    });
  });

  app.get('/api/store/orders/:orderNumber', (req, res) => {
    const orderNum = String(req.params.orderNumber || '').trim().toLowerCase();
    const db = getServerDb();
    const found = db.orders.find((o) => o.orderNumber.toLowerCase() === orderNum);
    if (!found) {
      res.status(404).json({ error: 'Nomor pesanan tidak ditemukan.' });
      return;
    }
    res.json({
      orderNumber: found.orderNumber,
      customerName: found.customerName,
      city: found.city,
      paymentMethod: found.paymentMethod,
      paymentStatus: found.paymentStatus,
      orderStatus: found.orderStatus,
      totalAmount: found.totalAmount,
      items: found.items,
      createdAt: found.createdAt,
    });
  });

  app.post('/api/store/orders', (req, res) => {
    const {
      customerName,
      customerEmail,
      customerPhone,
      address,
      city,
      notes,
      paymentMethod,
      items,
    } = req.body || {};

    if (
      typeof customerName !== 'string' ||
      typeof customerPhone !== 'string' ||
      typeof address !== 'string' ||
      !customerName.trim() ||
      !customerPhone.trim() ||
      !address.trim() ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      res.status(400).json({ error: 'Lengkapi data penerima dan daftar produk pesanan.' });
      return;
    }

    const db = getServerDb();
    const resolvedItems: { productId: number; name: string; qty: number; unitPrice: number }[] = [];
    for (const rawItem of items) {
      const pid = Number(rawItem?.productId);
      const qty = Math.floor(Number(rawItem?.qty));
      if (!Number.isFinite(pid) || !Number.isFinite(qty) || qty <= 0) {
        res.status(400).json({ error: 'Item pesanan tidak valid.' });
        return;
      }
      const prod = db.products.find((p) => p.id === pid);
      if (!prod) {
        res.status(404).json({ error: `Produk ID ${pid} tidak ditemukan.` });
        return;
      }
      if (prod.stock < qty) {
        res.status(400).json({ error: `Stok ${prod.name} tersisa ${prod.stock} unit.` });
        return;
      }
      resolvedItems.push({
        productId: prod.id,
        name: prod.name,
        qty,
        unitPrice: getEffectivePrice(prod.price, prod.promoDiscount),
      });
    }

    const subtotal = resolvedItems.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    const shippingCost = 15000;
    const totalAmount = subtotal + shippingCost;

    const maxOrderSeq = db.orders.reduce((max, o) => {
      const match = o.orderNumber.match(/(\d+)$/);
      return Math.max(max, match ? Number(match[1]) : 1000);
    }, 1000);
    const orderNumber = `ORD-2026-${maxOrderSeq + 1}`;
    const nowMs = Date.now();

    for (const line of resolvedItems) {
      const prod = db.products.find((p) => p.id === line.productId);
      if (prod) {
        prod.stock = Math.max(0, prod.stock - line.qty);
        prod.totalSold += line.qty;
      }
    }

    const cleanEmail = typeof customerEmail === 'string' ? customerEmail.trim().toLowerCase() : '';
    const cleanPhone = customerPhone.trim();
    const cleanName = customerName.trim();
    const cleanCity = typeof city === 'string' && city.trim() ? city.trim() : 'Jakarta';
    const cleanAddress = address.trim();
    const cleanPhoneDigits = cleanPhone.replace(/\D/g, '');

    let existingCust = db.b2cCustomers.find(
      (c) =>
        (cleanEmail && c.email.toLowerCase() === cleanEmail) ||
        (cleanPhoneDigits && c.phone.replace(/\D/g, '') === cleanPhoneDigits)
    );
    if (!existingCust) {
      existingCust = db.b2cCustomers.find(
        (c) => c.fullName.trim().toLowerCase() === cleanName.toLowerCase()
      );
    }

    let customerId = existingCust?.id;
    let linkedCustomer = existingCust;
    if (existingCust) {
      if (!existingCust.email && cleanEmail) existingCust.email = cleanEmail;
      if ((!existingCust.address || existingCust.address === '-') && cleanAddress) {
        existingCust.address = cleanAddress;
      }
      if ((!existingCust.city || existingCust.city === '-') && cleanCity) {
        existingCust.city = cleanCity;
      }
      if (!existingCust.phone && cleanPhone) {
        existingCust.phone = cleanPhone;
        existingCust.whatsapp = cleanPhone;
      }
    } else {
      const nextCustId = db.b2cCustomers.reduce((m, c) => Math.max(m, c.id), 0) + 1;
      customerId = nextCustId;
      linkedCustomer = {
        id: nextCustId,
        customerCode: `CUST-B2C-${String(nextCustId).padStart(4, '0')}`,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        whatsapp: cleanPhone,
        address: cleanAddress,
        city: cleanCity,
        category: 'Retail',
        crmStatus: 'Active',
        manualLoyaltyTier: 'Member Baru',
        loyaltyHistory: [],
        internalNotes: `Terdaftar otomatis saat checkout ${orderNumber}`,
        activities: [],
        createdAt: formatNowLabel(),
        createdAtMs: nowMs,
      };
      db.b2cCustomers.push(linkedCustomer);
    }

    const newOrder = {
      orderNumber,
      customerId,
      customerName: cleanName,
      customerEmail: cleanEmail,
      customerPhone: cleanPhone,
      address: cleanAddress,
      city: cleanCity,
      notes: typeof notes === 'string' ? notes.trim() : '',
      paymentMethod: typeof paymentMethod === 'string' && paymentMethod.trim() ? paymentMethod.trim() : 'QRIS Instant',
      paymentStatus: 'Menunggu Pembayaran' as const,
      orderStatus: 'Diproses' as const,
      totalAmount,
      items: resolvedItems,
      createdAt: formatNowLabel(),
      createdAtMs: nowMs,
    };

    db.orders.unshift(newOrder);
    saveServerDb(db);
    res.status(201).json({ order: newOrder, products: db.products, customer: linkedCustomer });
  });

  app.post('/api/store/orders/:orderNumber/verify-payment', (req, res) => {
    const orderNum = String(req.params.orderNumber || '').trim();
    const db = getServerDb();
    const order = db.orders.find((o) => o.orderNumber === orderNum);
    if (!order) {
      res.status(404).json({ error: 'Order tidak ditemukan.' });
      return;
    }

    order.paymentStatus = 'Lunas';
    if (order.orderStatus === 'Diproses') {
      order.orderStatus = 'Dikemas Gudang IKEA';
    }

    const ordPhoneDigits = (order.customerPhone || '').replace(/\D/g, '');
    const cust = db.b2cCustomers.find(
      (c) =>
        (order.customerId && c.id === order.customerId) ||
        (order.customerEmail && c.email.toLowerCase() === order.customerEmail.toLowerCase()) ||
        (ordPhoneDigits && c.phone.replace(/\D/g, '') === ordPhoneDigits)
    );
    if (cust) {
      const custPhoneDigits = (cust.phone || '').replace(/\D/g, '');
      const paidCount = db.orders.filter(
        (o) =>
          o.paymentStatus === 'Lunas' &&
          (o.customerId === cust.id ||
            (cust.email && o.customerEmail.toLowerCase() === cust.email.toLowerCase()) ||
            (custPhoneDigits && o.customerPhone.replace(/\D/g, '') === custPhoneDigits))
      ).length;
      const autoTier = computeAutoLoyaltyTier(paidCount);
      const tierRank = { 'Member Baru': 0, Bronze: 1, Silver: 2, Gold: 3 };
      const currTier = cust.manualLoyaltyTier || 'Member Baru';
      if (tierRank[autoTier] > tierRank[currTier]) {
        cust.manualLoyaltyTier = autoTier;
        cust.loyaltyHistory.unshift({
          from: currTier,
          to: autoTier,
          reason: `Transaksi ${order.orderNumber} berstatus Lunas (${paidCount} trx)`,
          changedBy: 'Verifikasi Pembayaran',
          changedAt: formatNowLabel(),
        });
      }
    }

    saveServerDb(db);
    res.json({ order, customer: cust || null });
  });

  // =========================================================================
  // 3. CUSTOMER PORTAL ROUTES (STRICTLY SCOPED TO AUTHENTICATED CUSTOMER)
  // =========================================================================
  app.get('/api/customer/portal', requireRole(['customer']), (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const db = getServerDb();
    const emailLower = user.email.toLowerCase();

    const customer =
      db.b2cCustomers.find(
        (c) => c.email.toLowerCase() === emailLower || (user.phone && c.phone === user.phone)
      ) || null;

    const myOrders = db.orders.filter(
      (o) =>
        (customer && o.customerId === customer.id) ||
        o.customerEmail.toLowerCase() === emailLower ||
        (user.phone && o.customerPhone === user.phone)
    );

    const myComplaints = db.complaints.filter(
      (c) =>
        (customer && c.customerId === customer.id) ||
        c.customerEmail.toLowerCase() === emailLower
    );

    const myNotifs = db.complaintNotifications.filter(
      (n) =>
        n.targetAudience === 'customer' &&
        (!n.targetCustomerEmail || n.targetCustomerEmail.toLowerCase() === emailLower)
    );

    res.json({
      customer,
      orders: myOrders,
      complaints: myComplaints,
      complaintCategories: db.complaintCategories,
      notifications: myNotifs,
      products: db.products,
      settings: db.settings,
    });
  });

  app.post('/api/customer/complaints', requireRole(['customer']), (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const { category, title, description, orderNumber, attachmentDataUrl, attachmentName } = req.body || {};
    if (typeof title !== 'string' || !title.trim() || typeof description !== 'string' || !description.trim()) {
      res.status(400).json({ error: 'Judul dan deskripsi pengaduan wajib diisi.' });
      return;
    }

    const db = getServerDb();
    const cust = db.b2cCustomers.find((c) => c.email.toLowerCase() === user.email.toLowerCase());
    const nextId = db.complaints.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const complaintNumber = `PNG-2026-${String(nextId).padStart(4, '0')}`;
    const nowLabel = formatNowLabel();
    const nowMs = Date.now();

    const created = {
      id: nextId,
      complaintNumber,
      customerId: cust?.id,
      customerName: cust?.fullName || user.fullName,
      customerEmail: user.email,
      customerPhone: cust?.phone || user.phone,
      category: typeof category === 'string' && category.trim() ? category.trim() : db.complaintCategories[0],
      title: title.trim(),
      description: description.trim(),
      orderNumber: typeof orderNumber === 'string' ? orderNumber : undefined,
      attachmentDataUrl: typeof attachmentDataUrl === 'string' ? attachmentDataUrl : undefined,
      attachmentName: typeof attachmentName === 'string' ? attachmentName : undefined,
      status: 'Baru' as const,
      priority: 'Sedang' as const,
      assignedTo: '',
      solution: '',
      messages: [],
      internalNotes: [],
      createdAt: nowLabel,
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
      resolvedAtMs: null,
    };

    db.complaints.unshift(created);
    const nextNotifId = db.complaintNotifications.reduce((m, n) => Math.max(m, n.id), 0) + 1;
    db.complaintNotifications.unshift({
      id: nextNotifId,
      complaintId: nextId,
      complaintNumber,
      targetAudience: 'internal',
      title: 'Pengaduan Baru Masuk',
      message: `${created.customerName} mengirim ${complaintNumber}: ${created.title}`,
      isRead: false,
      createdAt: nowLabel,
    });

    saveServerDb(db);
    res.status(201).json({ complaint: created });
  });

  app.post('/api/customer/complaints/:id/reply', requireRole(['customer']), (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const cid = Number(req.params.id);
    const { message, attachmentDataUrl } = req.body || {};
    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Pesan balasan wajib diisi.' });
      return;
    }

    const db = getServerDb();
    const cmp = db.complaints.find((c) => c.id === cid);
    if (!cmp || cmp.customerEmail.toLowerCase() !== user.email.toLowerCase()) {
      res.status(404).json({ error: 'Pengaduan tidak ditemukan.' });
      return;
    }

    const nowLabel = formatNowLabel();
    const nextMsgId = cmp.messages.reduce((m, msg) => Math.max(m, msg.id), 0) + 1;
    if (cmp.status === 'Menunggu Balasan Customer') {
      cmp.status = 'Sedang Diproses';
    }
    cmp.updatedAtMs = Date.now();
    cmp.messages.push({
      id: nextMsgId,
      senderRole: 'customer',
      senderName: user.fullName,
      message: message.trim(),
      attachmentDataUrl: typeof attachmentDataUrl === 'string' ? attachmentDataUrl : undefined,
      createdAt: nowLabel,
    });

    const nextNotifId = db.complaintNotifications.reduce((m, n) => Math.max(m, n.id), 0) + 1;
    db.complaintNotifications.unshift({
      id: nextNotifId,
      complaintId: cmp.id,
      complaintNumber: cmp.complaintNumber,
      targetAudience: 'internal',
      title: 'Balasan Pelanggan Baru',
      message: `${user.fullName} membalas ${cmp.complaintNumber}`,
      isRead: false,
      createdAt: nowLabel,
    });

    saveServerDb(db);
    res.json({ complaint: cmp });
  });

  app.post('/api/customer/notifications/read-all', requireRole(['customer']), (req: AuthenticatedRequest, res) => {
    const emailLower = req.authUser!.email.toLowerCase();
    const db = getServerDb();
    db.complaintNotifications.forEach((n) => {
      if (
        n.targetAudience === 'customer' &&
        (!n.targetCustomerEmail || n.targetCustomerEmail.toLowerCase() === emailLower)
      ) {
        n.isRead = true;
      }
    });
    saveServerDb(db);
    res.json({ ok: true });
  });

  app.patch('/api/customer/profile', requireRole(['customer']), (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const { fullName, phone, city, address } = req.body || {};
    const db = getServerDb();
    const userRecord = db.users.find((u) => u.id === authUser.id);
    if (!userRecord) {
      res.status(404).json({ error: 'Akun pelanggan tidak ditemukan.' });
      return;
    }

    const cleanName = typeof fullName === 'string' && fullName.trim() ? fullName.trim() : userRecord.fullName;
    const cleanPhone = typeof phone === 'string' && phone.trim() ? phone.trim() : userRecord.phone;
    const cleanCity = typeof city === 'string' && city.trim() ? city.trim() : 'Jakarta';
    const cleanAddress = typeof address === 'string' && address.trim() ? address.trim() : '-';

    userRecord.fullName = cleanName;
    userRecord.phone = cleanPhone;
    userRecord.updatedAt = new Date().toISOString().slice(0, 10);

    const emailLower = userRecord.email.toLowerCase();
    let customer = db.b2cCustomers.find(
      (c) => c.email.toLowerCase() === emailLower || (userRecord.phone && c.phone === userRecord.phone)
    );
    if (customer) {
      customer.fullName = cleanName;
      customer.phone = cleanPhone;
      customer.whatsapp = cleanPhone;
      customer.city = cleanCity;
      customer.address = cleanAddress;
    } else {
      const nextCustId = db.b2cCustomers.reduce((m, c) => Math.max(m, c.id), 0) + 1;
      customer = {
        id: nextCustId,
        customerCode: `CUST-B2C-${String(nextCustId).padStart(4, '0')}`,
        fullName: cleanName,
        email: emailLower,
        phone: cleanPhone,
        whatsapp: cleanPhone,
        address: cleanAddress,
        city: cleanCity,
        category: 'Member Baru',
        crmStatus: 'Active',
        manualLoyaltyTier: 'Member Baru',
        loyaltyHistory: [],
        internalNotes: 'Profil pelanggan diperbarui melalui Portal Pelanggan',
        activities: [],
        createdAt: formatNowLabel(),
        createdAtMs: Date.now(),
      };
      db.b2cCustomers.push(customer);
    }

    saveServerDb(db);
    res.json({ user: sanitizeUserDto(userRecord), customer });
  });

  // =========================================================================
  // 4. INTERNAL TEAM CRM & ANONYMOUS FEEDBACK ROUTES (ROLE: 'staff')
  // =========================================================================
  app.get('/api/internal/crm', requireRole(['staff']), (_req, res) => {
    const db = getServerDb();
    const synced = syncOverdueWorkNotifications(
      db.workSchedules || [],
      db.workNotifications || [],
      Date.now()
    );
    if (JSON.stringify(synced) !== JSON.stringify(db.workNotifications || [])) {
      db.workNotifications = synced;
      saveServerDb(db);
    }
    res.json({ db: sanitizeDbForInternalClient(db) });
  });

  app.put('/api/internal/crm', requireRole(['staff']), (req, res) => {
    const incoming = req.body?.db;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'Payload database CRM tidak valid.' });
      return;
    }
    const db = getServerDb();
    // Never allow staff sync to mutate users/roles/passwords
    if (Array.isArray(incoming.products)) db.products = incoming.products;
    if (Array.isArray(incoming.orders)) db.orders = incoming.orders;
    if (Array.isArray(incoming.b2bCompanies)) {
      db.b2bCompanies = incoming.b2bCompanies.map((comp: Record<string, unknown>) => {
        const isCust = Boolean(comp?.isCustomer);
        return {
          ...(comp as unknown as (typeof db.b2bCompanies)[number]),
          // Strict rule: prospects cannot store purchase orders until approved as official client
          orders: isCust && Array.isArray(comp?.orders) ? comp.orders : [],
        };
      });
    }
    if (Array.isArray(incoming.b2bDiscounts)) db.b2bDiscounts = incoming.b2bDiscounts;
    if (Array.isArray(incoming.b2cCustomers)) db.b2cCustomers = incoming.b2cCustomers;
    if (Array.isArray(incoming.complaints)) db.complaints = incoming.complaints;
    if (Array.isArray(incoming.complaintCategories)) db.complaintCategories = incoming.complaintCategories;
    if (Array.isArray(incoming.complaintNotifications)) {
      db.complaintNotifications = incoming.complaintNotifications;
    }
    if (Array.isArray(incoming.workSchedules)) {
      db.workSchedules = incoming.workSchedules;
    }
    if (incoming.settings && typeof incoming.settings === 'object') {
      db.settings = { ...db.settings, ...incoming.settings };
    }
    if ('b2bDraft' in incoming) {
      db.b2bDraft = incoming.b2bDraft;
    }

    db.workNotifications = syncOverdueWorkNotifications(
      db.workSchedules || [],
      db.workNotifications || [],
      Date.now()
    );

    saveServerDb(db);
    res.json({ db: sanitizeDbForInternalClient(db) });
  });

  app.post('/api/internal/reset', requireRole(['staff']), (_req, res) => {
    const currentDb = getServerDb();
    const freshOperational = buildInitialServerDb(Date.now());
    freshOperational.users = currentDb.users;
    saveServerDb(freshOperational);
    res.json({ db: sanitizeDbForInternalClient(freshOperational) });
  });

  app.post('/api/internal/feedback', requireRole(['staff']), (req, res) => {
    const { title, category, message } = req.body || {};
    if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 140) {
      res.status(400).json({ error: 'Judul masukan wajib diisi (3 - 140 karakter).' });
      return;
    }
    if (
      typeof category !== 'string' ||
      !(ANONYMOUS_CATEGORIES as readonly string[]).includes(category)
    ) {
      res.status(400).json({ error: 'Kategori masukan tidak valid.' });
      return;
    }
    if (typeof message !== 'string' || message.trim().length < 5 || message.trim().length > 4000) {
      res.status(400).json({ error: 'Isi pesan masukan wajib diisi (5 - 4000 karakter).' });
      return;
    }

    const created = appendAnonymousFeedback({
      title: title.trim(),
      category: category as AnonymousCategory,
      message: message.trim(),
    });

    res.status(201).json({
      ok: true,
      id: created.id,
      createdAt: created.createdAt,
      status: created.status,
    });
  });

  // =========================================================================
  // 5. ADMIN DASHBOARD ROUTES (STRICTLY 4 EXCLUSIVE FUNCTIONS, ROLE: 'admin')
  // =========================================================================
  app.get('/api/admin/sales', requireRole(['admin']), (req, res) => {
    const rawPeriod = String(req.query.period || 'all');
    const period = (['all', 'daily', 'weekly', 'monthly', 'yearly', 'custom'].includes(rawPeriod)
      ? rawPeriod
      : 'all') as 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
    const start = typeof req.query.start === 'string' ? req.query.start : '';
    const end = typeof req.query.end === 'string' ? req.query.end : '';

    const db = getServerDb();
    const analytics = computeAdminSalesAnalytics(db, period, start, end);
    res.json(analytics);
  });

  app.get('/api/admin/purchase-insights', requireRole(['admin']), (req, res) => {
    const rawPeriod = String(req.query.period || 'all');
    const period = (['all', 'daily', 'weekly', 'monthly', 'yearly', 'custom'].includes(rawPeriod)
      ? rawPeriod
      : 'all') as 'all' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
    const start = typeof req.query.start === 'string' ? req.query.start : '';
    const end = typeof req.query.end === 'string' ? req.query.end : '';

    const db = getServerDb();
    const insights = computeAdminPurchaseInsights(db, period, start, end);
    res.json(insights);
  });

  app.get('/api/admin/employees', requireRole(['admin']), (_req, res) => {
    const db = getServerDb();
    const employees = db.users
      .filter((u) => u.role === 'staff')
      .map((u) => ({
        id: u.id,
        employeeCode: u.employeeCode,
        username: u.identifier,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        department: u.department,
        position: u.position,
        monthlyTaskTarget: u.monthlyTaskTarget,
        status: u.status,
        hasPassword: Boolean(u.passwordHash),
        createdAt: u.createdAt,
        updatedAt: u.updatedAt,
      }));
    res.json({ employees });
  });

  app.post('/api/admin/employees', requireRole(['admin']), (req, res) => {
    const {
      username,
      fullName,
      email,
      phone,
      department,
      position,
      monthlyTaskTarget,
      password,
    } = req.body || {};

    if (typeof username !== 'string' || !username.trim()) {
      res.status(400).json({ error: 'Username karyawan wajib diisi.' });
      return;
    }
    if (typeof fullName !== 'string' || !fullName.trim()) {
      res.status(400).json({ error: 'Nama lengkap karyawan wajib diisi.' });
      return;
    }
    if (typeof password !== 'string' || password.trim().length < 6) {
      res.status(400).json({ error: 'Kata sandi awal minimal 6 karakter.' });
      return;
    }

    const cleanUsername = username.trim();
    const db = getServerDb();
    if (
      db.users.some(
        (u) =>
          u.identifier.toLowerCase() === cleanUsername.toLowerCase() ||
          (email && u.email.toLowerCase() === String(email).trim().toLowerCase())
      )
    ) {
      res.status(409).json({ error: 'Username atau email sudah digunakan akun lain.' });
      return;
    }

    const nextId = db.users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    const todayIso = new Date().toISOString().slice(0, 10);
    const { salt, hash } = hashPassword(password.trim());

    const created: ServerUserRecord = {
      id: nextId,
      employeeCode: `EMP-${cleanUsername.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || nextId}`,
      identifier: cleanUsername,
      fullName: fullName.trim(),
      email:
        typeof email === 'string' && email.trim()
          ? email.trim().toLowerCase()
          : `${cleanUsername.toLowerCase()}@ikea-crm.id`,
      phone: typeof phone === 'string' && phone.trim() ? phone.trim() : '-',
      role: 'staff',
      department: typeof department === 'string' && department.trim() ? department.trim() : 'Operasional CRM',
      position: typeof position === 'string' && position.trim() ? position.trim() : 'Staff Tim Internal',
      monthlyTaskTarget: Math.max(1, Math.round(Number(monthlyTaskTarget) || 8)),
      status: 'Active',
      passwordSalt: salt,
      passwordHash: hash,
      tokenVersion: 1,
      createdAt: todayIso,
      updatedAt: todayIso,
    };

    db.users.push(created);
    saveServerDb(db);

    res.status(201).json({
      employee: {
        id: created.id,
        employeeCode: created.employeeCode,
        username: created.identifier,
        fullName: created.fullName,
        email: created.email,
        phone: created.phone,
        department: created.department,
        position: created.position,
        monthlyTaskTarget: created.monthlyTaskTarget,
        status: created.status,
        hasPassword: true,
        createdAt: created.createdAt,
        updatedAt: created.updatedAt,
      },
    });
  });

  app.patch('/api/admin/employees/:id', requireRole(['admin']), (req, res) => {
    const empId = Number(req.params.id);
    const db = getServerDb();
    const emp = db.users.find((u) => u.id === empId && u.role === 'staff');
    if (!emp) {
      res.status(404).json({ error: 'Akun karyawan tidak ditemukan.' });
      return;
    }

    const { username, fullName, email, phone, department, position, monthlyTaskTarget, status } =
      req.body || {};

    if (typeof username === 'string' && username.trim()) {
      const nextUsername = username.trim();
      const duplicate = db.users.some(
        (u) => u.id !== emp.id && u.identifier.toLowerCase() === nextUsername.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({ error: 'Username sudah dipakai oleh pengguna lain.' });
        return;
      }
      emp.identifier = nextUsername;
    }
    if (typeof fullName === 'string' && fullName.trim()) emp.fullName = fullName.trim();
    if (typeof email === 'string' && email.trim()) emp.email = email.trim().toLowerCase();
    if (typeof phone === 'string') emp.phone = phone.trim() || '-';
    if (typeof department === 'string' && department.trim()) emp.department = department.trim();
    if (typeof position === 'string' && position.trim()) emp.position = position.trim();
    if (monthlyTaskTarget !== undefined) {
      emp.monthlyTaskTarget = Math.max(1, Math.round(Number(monthlyTaskTarget) || 8));
    }
    if (status === 'Active' || status === 'Inactive') {
      if (emp.status !== status) {
        emp.status = status;
        if (status === 'Inactive') {
          emp.tokenVersion = (emp.tokenVersion || 1) + 1;
        }
      }
    }
    emp.updatedAt = new Date().toISOString().slice(0, 10);

    saveServerDb(db);
    res.json({
      employee: {
        id: emp.id,
        employeeCode: emp.employeeCode,
        username: emp.identifier,
        fullName: emp.fullName,
        email: emp.email,
        phone: emp.phone,
        department: emp.department,
        position: emp.position,
        monthlyTaskTarget: emp.monthlyTaskTarget,
        status: emp.status,
        hasPassword: Boolean(emp.passwordHash),
        createdAt: emp.createdAt,
        updatedAt: emp.updatedAt,
      },
    });
  });

  app.post('/api/admin/employees/:id/reset-password', requireRole(['admin']), (req, res) => {
    const empId = Number(req.params.id);
    const { newPassword } = req.body || {};
    if (typeof newPassword !== 'string' || newPassword.trim().length < 6) {
      res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
      return;
    }

    const db = getServerDb();
    const emp = db.users.find((u) => u.id === empId && u.role === 'staff');
    if (!emp) {
      res.status(404).json({ error: 'Akun karyawan tidak ditemukan.' });
      return;
    }

    const { salt, hash } = hashPassword(newPassword.trim());
    emp.passwordSalt = salt;
    emp.passwordHash = hash;
    emp.tokenVersion = (emp.tokenVersion || 1) + 1;
    emp.updatedAt = new Date().toISOString().slice(0, 10);
    saveServerDb(db);

    res.json({ ok: true, username: emp.identifier });
  });

  app.get('/api/admin/performance', requireRole(['admin']), (req, res) => {
    const rawPeriod = String(req.query.period || '30d');
    const period = (['7d', '30d', '1y', 'custom'].includes(rawPeriod)
      ? rawPeriod
      : '30d') as '7d' | '30d' | '1y' | 'custom';
    const start = typeof req.query.start === 'string' ? req.query.start : '';
    const end = typeof req.query.end === 'string' ? req.query.end : '';
    const employee = typeof req.query.employee === 'string' ? req.query.employee : 'ALL';

    const db = getServerDb();
    const perf = computeAdminEmployeePerformance(db, period, start, end, employee);
    res.json(perf);
  });

  app.get('/api/admin/feedback', requireRole(['admin']), (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : 'ALL';
    const category = typeof req.query.category === 'string' ? req.query.category : 'ALL';
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const items = listAnonymousFeedback({ status, category, q });
    res.json({ items });
  });

  app.patch('/api/admin/feedback/:id', requireRole(['admin']), (req, res) => {
    const feedbackId = String(req.params.id || '').trim();
    const { status, followUpNote } = req.body || {};
    if (!['Baru', 'Diproses', 'Selesai'].includes(status)) {
      res.status(400).json({ error: 'Status masukan harus Baru, Diproses, atau Selesai.' });
      return;
    }
    const updated = updateAnonymousFeedbackStatus(feedbackId, {
      status: status as AnonymousStatus,
      followUpNote: typeof followUpNote === 'string' ? followUpNote : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Data masukan anonim tidak ditemukan.' });
      return;
    }
    res.json({ item: updated });
  });

  app.get('/api/admin/work-notifications', requireRole(['admin']), (_req, res) => {
    const db = getServerDb();
    const nowMs = Date.now();
    const synced = syncOverdueWorkNotifications(
      db.workSchedules || [],
      db.workNotifications || [],
      nowMs
    );
    if (JSON.stringify(synced) !== JSON.stringify(db.workNotifications || [])) {
      db.workNotifications = synced;
      saveServerDb(db);
    }

    const activeOverdue = synced.filter((n) => !n.isResolved);
    const unreadCount = activeOverdue.filter((n) => !n.isRead).length;
    const byPicMap = new Map<
      string,
      { picUsername: string; picFullName: string; overdueCount: number; unreadCount: number }
    >();

    for (const n of activeOverdue) {
      const prev = byPicMap.get(n.picUsername) || {
        picUsername: n.picUsername,
        picFullName: n.picFullName,
        overdueCount: 0,
        unreadCount: 0,
      };
      prev.overdueCount += 1;
      if (!n.isRead) prev.unreadCount += 1;
      byPicMap.set(n.picUsername, prev);
    }

    res.json({
      notifications: synced,
      overdueCount: activeOverdue.length,
      unreadCount,
      summaryByPic: Array.from(byPicMap.values()).sort(
        (a, b) => b.overdueCount - a.overdueCount
      ),
    });
  });

  app.post('/api/admin/work-notifications/:id/read', requireRole(['admin']), (req, res) => {
    const notifId = Number(req.params.id);
    const db = getServerDb();
    const target = (db.workNotifications || []).find((n) => n.id === notifId);
    if (!target) {
      res.status(404).json({ error: 'Notifikasi pekerjaan tidak ditemukan.' });
      return;
    }
    target.isRead = true;
    saveServerDb(db);
    res.json({ ok: true, notification: target });
  });

  app.post('/api/admin/work-notifications/read-all', requireRole(['admin']), (_req, res) => {
    const db = getServerDb();
    (db.workNotifications || []).forEach((n) => {
      n.isRead = true;
    });
    saveServerDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/work-schedules/:id/resolve', requireRole(['admin']), (req, res) => {
    const scheduleId = Number(req.params.id);
    const db = getServerDb();
    const sched = (db.workSchedules || []).find((s) => s.id === scheduleId);
    if (!sched) {
      res.status(404).json({ error: 'Jadwal kerja tidak ditemukan.' });
      return;
    }
    sched.status = 'Selesai';
    sched.completedAt = formatNowLabel();
    sched.completedAtMs = Date.now();
    (db.workNotifications || []).forEach((n) => {
      if (n.scheduleId === scheduleId) {
        n.isResolved = true;
        n.isRead = true;
      }
    });
    saveServerDb(db);
    res.json({ ok: true, schedule: sched });
  });

  // =========================================================================
  // 5. GITHUB SYNC & CODE BUNDLE EXPORT ROUTES
  // =========================================================================
  app.get('/api/github/status', (_req, res) => {
    const cfg = getGithubConfig();
    const files = collectWorkspaceFiles();
    res.json({
      ...cfg,
      localFileCount: files.length,
    });
  });

  app.post('/api/github/push', async (req, res) => {
    if (
      !isSameOriginCookieMutation(req) ||
      req.headers['x-requested-with'] !== 'XMLHttpRequest'
    ) {
      res.status(403).json({ error: 'Permintaan lintas origin tidak diizinkan.' });
      return;
    }
    try {
      const { branch, commitMessage } = req.body || {};
      const result = await pushWorkspaceToGithub({
        branch: typeof branch === 'string' ? branch : undefined,
        commitMessage: typeof commitMessage === 'string' ? commitMessage : undefined,
      });
      res.json(result);
    } catch (err) {
      const errorObj = err as Error & { status?: number };
      const status =
        typeof errorObj.status === 'number' && errorObj.status >= 400 && errorObj.status < 600
          ? errorObj.status
          : 500;
      res.status(status).json({
        error: errorObj.message || 'Gagal mengunggah kode ke GitHub.',
      });
    }
  });

  app.get('/api/github/bundle', (req, res) => {
    if (!isSameOriginCookieMutation(req)) {
      res.status(403).json({ error: 'Permintaan lintas origin tidak diizinkan.' });
      return;
    }
    const cfg = getGithubConfig();
    const zipBuffer = buildWorkspaceZipBuffer();
    const safeName = `${cfg.repo.replace(/[^A-Za-z0-9._-]/g, '_')}-updated.zip`;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    res.setHeader('Content-Length', String(zipBuffer.length));
    res.send(zipBuffer);
  });

  return app;
}
