import crypto from 'crypto';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  calculateRefundPreview,
  computeBreakEven,
  computeCharterCost,
  computeFareEstimate,
  runIllustrativeDesignNoteFixture,
  validateFlightReadiness,
} from './finance.ts';
import {
  blindIndex,
  checkRateLimit,
  decryptField,
  encryptField,
  hasPermission,
  hashPassword,
  maskCnic,
  maskPhone,
  normalizeCnic,
  normalizePakistanPhone,
  ROLE_PERMISSIONS,
  sha256Hex,
  verifyPassword,
  type PermissionCode,
} from './security.ts';
import {
  createDefaultReadinessChecks,
  store,
  type InternalSession,
  type InternalStaffUser,
} from './store.ts';
import type {
  CostBasis,
  OpportunityStatus,
  PaymentStatus,
  ReservationRecord,
  RoleCode,
} from '../types/domain.ts';

declare module 'express-serve-static-core' {
  interface Request {
    requestId: string;
    staffUser?: InternalStaffUser;
    staffSession?: InternalSession;
  }
}

const SESSION_COOKIE = 'taa_sid';
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes (SDS §10.2)
const ABSOLUTE_TIMEOUT_MS = 12 * 60 * 60 * 1000; // 12 hours

function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown,
) {
  return res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      requestId: res.req.requestId,
    },
  });
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || '127.0.0.1';
}

function sanitizeUser(u: InternalStaffUser) {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    status: u.status,
    mfaEnabled: u.mfaEnabled,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
  };
}

function derivePaymentBalance(reservation: ReservationRecord) {
  const db = store.get();
  const relPayments = db.payments.filter((p) => p.reservationId === reservation.id);
  const netPaid = relPayments.reduce((sum, p) => sum + p.amount, 0);
  const relRefunds = db.refunds.filter(
    (r) => r.reservationId === reservation.id && r.status === 'executed',
  );
  const refunded = relRefunds.reduce((sum, r) => sum + (r.amountApproved ?? 0), 0);
  let status: PaymentStatus = 'pending';
  if (relRefunds.some((r) => r.type === 'rollover')) {
    status = 'rolled_over';
  } else if (refunded > 0 && refunded >= netPaid) {
    status = 'refunded';
  } else if (refunded > 0) {
    status = 'partially_refunded';
  } else if (reservation.fareAmount > 0 && netPaid >= reservation.fareAmount) {
    status = 'paid';
  } else if (netPaid > 0) {
    status = 'partially_paid';
  } else if (reservation.status === 'awaiting_payment') {
    status = 'awaiting_payment';
  }
  return { netPaid, refunded, paymentStatus: status };
}

function requireStaff(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token || typeof token !== 'string') {
    return sendError(res, 401, 'UNAUTHENTICATED', 'Staff sign-in is required.');
  }
  const tokenHash = sha256Hex(token);
  const db = store.get();
  const session = db.sessions.find((s) => s.tokenHash === tokenHash && !s.revokedAt);
  if (!session) {
    return sendError(res, 401, 'UNAUTHENTICATED', 'Session is invalid or has been revoked.');
  }
  const now = Date.now();
  if (
    now > new Date(session.expiresAt).getTime() ||
    now - new Date(session.lastSeenAt).getTime() > IDLE_TIMEOUT_MS
  ) {
    session.revokedAt = new Date().toISOString();
    store.save();
    return sendError(res, 401, 'UNAUTHENTICATED', 'Session expired due to inactivity. Please sign in again.');
  }
  const user = db.users.find((u) => u.id === session.userId);
  if (!user || user.status !== 'active') {
    session.revokedAt = new Date().toISOString();
    store.save();
    return sendError(res, 401, 'UNAUTHENTICATED', 'Account is deactivated or unavailable.');
  }

  // CSRF check for unsafe methods (SDS §6.1)
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const csrfHeader = req.headers['x-csrf-token'];
    if (!csrfHeader || csrfHeader !== session.csrfToken) {
      return sendError(res, 403, 'FORBIDDEN', 'Missing or invalid CSRF token.');
    }
  }

  session.lastSeenAt = new Date().toISOString();
  req.staffUser = user;
  req.staffSession = session;
  return next();
}

function requirePermission(permission: PermissionCode) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.staffUser) {
      return sendError(res, 401, 'UNAUTHENTICATED', 'Authentication required.');
    }
    if (!hasPermission(req.staffUser.role, permission)) {
      store.appendAudit({
        actorUserId: req.staffUser.id,
        actorEmail: req.staffUser.email,
        actorRole: req.staffUser.role,
        actorIp: getClientIp(req),
        action: 'ACCESS_DENIED',
        entityType: 'permission',
        entityId: permission,
        after: { path: req.path, method: req.method },
        requestId: req.requestId,
      });
      return sendError(
        res,
        403,
        'FORBIDDEN',
        `Your role (${req.staffUser.role}) does not have permission '${permission}'.`,
      );
    }
    return next();
  };
}

export function createApiRouter() {
  const router = express.Router();

  // Attach request ID & security headers
  router.use((req, res, next) => {
    req.requestId = crypto.randomUUID().slice(0, 12).toUpperCase();
    res.setHeader('X-Request-Id', req.requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // =========================================================================
  // 1. PUBLIC ENDPOINTS (NO LOGIN — SDS §6.2.2)
  // =========================================================================

  router.get('/public/site-config', (_req, res) => {
    const db = store.get();
    const s = db.settings;
    return res.json({
      data: {
        brandName: 'Thar Air Access',
        legalEntityName: s.legalEntityName,
        companyRegistrationStatus: s.companyRegistrationStatus,
        disclosureStrip: s.disclosureStrip,
        interestBanner: s.interestBanner,
        whatsappNumber: s.whatsappNumber,
        supportPhone: s.supportPhone,
        supportEmail: s.supportEmail,
        supportHours: s.supportHours,
        languages: [
          { code: 'en', label: 'English', nativeLabel: 'English', dir: 'ltr' },
          { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', dir: 'rtl' },
          { code: 'sd', label: 'Sindhi', nativeLabel: 'سنڌي', dir: 'rtl' },
        ],
        dhatkiNote:
          'Dhatki support is available via WhatsApp and phone call-back while written script and community reviewers are confirmed (OQ-05).',
        routes: db.routes
          .filter((r) => r.active)
          .map((r) => {
            const orig = db.airports.find((a) => a.id === r.originAirportId);
            const dest = db.airports.find((a) => a.id === r.destinationAirportId);
            return {
              id: r.id,
              code: `${orig?.iata ?? 'IKT'}-${dest?.iata ?? 'KHI'}`,
              label: r.label,
              origin: orig?.name ?? 'Islamkot',
              destination: dest?.name ?? 'Karachi',
            };
          }),
        featureFlags: {
          publicSalesEnabled: s.publicSalesEnabled,
          modeCEnabled: s.modeCEnabled,
          paymentCollectionEnabled: s.paymentCollectionEnabled,
          publicOpportunitiesEnabled: s.publicOpportunitiesEnabled,
        },
        privacyNoticeVersion: s.privacyNoticeVersion,
      },
    });
  });

  // Strict schema: rejects unknown fields like `cnic` (TC-04 / FR-PAX-02)
  const PublicInterestSchema = z
    .object({
      fullName: z.string().trim().min(2, 'Please enter your full name (2–120 characters).').max(120),
      phone: z.string().trim().min(10, 'Enter a valid Pakistani mobile number (+92 3XX or 03XX).').max(25),
      routeId: z.string().min(1, 'Please select a preferred route.'),
      purpose: z.string().trim().min(2, 'Please select or enter a travel purpose.').max(120),
      segment: z
        .enum([
          'energy_project',
          'ngo_health_dev',
          'patients_families',
          'professionals_students',
          'festival_event',
          'other',
        ])
        .optional(),
      preferredFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
      preferredTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format.'),
      travellerCount: z.number().int().min(1, 'At least 1 traveller is required.').max(20, 'Maximum 20 travellers per interest registration.'),
      institution: z.string().trim().max(160).nullable().optional(),
      language: z.enum(['en', 'ur', 'sd']).default('en'),
      consent: z.literal(true, { message: 'Privacy consent is required before submitting.' }),
    })
    .strict();

  router.post('/public/interests', (req, res) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`pub_int:${ip}`, 10, 60 * 1000);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return sendError(res, 429, 'RATE_LIMITED', 'Too many submissions. Please try again in a minute.');
    }

    // Explicit guard for CNIC field (FR-PAX-02, TC-04)
    if (req.body && typeof req.body === 'object' && ('cnic' in req.body || 'CNIC' in req.body)) {
      return sendError(
        res,
        400,
        'VALIDATION_FAILED',
        'CNIC must not be submitted at interest registration (data minimisation policy FR-PAX-02).',
        [{ field: 'cnic', issue: 'Field not accepted on interest registration' }],
      );
    }

    const idempotencyKey = String(req.headers['idempotency-key'] || '').trim() || crypto.randomUUID();
    const db = store.get();
    if (db.idempotencyCache[idempotencyKey]) {
      return res.status(201).json(db.idempotencyCache[idempotencyKey].response);
    }

    const parsed = PublicInterestSchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_FAILED',
        'Please correct the highlighted fields.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.') || 'body', issue: i.message })),
      );
    }

    const data = parsed.data;
    if (data.preferredTo < data.preferredFrom) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'End date must be on or after start date.', [
        { field: 'preferredTo', issue: 'End date must be on or after start date.' },
      ]);
    }

    const phoneE164 = normalizePakistanPhone(data.phone);
    if (!phoneE164) {
      return sendError(
        res,
        400,
        'VALIDATION_FAILED',
        'Please enter a valid Pakistani mobile number (e.g. 0300-1234567 or +923001234567).',
        [{ field: 'phone', issue: 'Invalid Pakistani mobile format' }],
      );
    }

    const route = db.routes.find((r) => r.id === data.routeId) ?? db.routes[0];
    const pHash = blindIndex(phoneE164);

    // Silent duplicate detection (FR-PAX-04, TC-02) — NEVER disclosed in public response!
    const existingDup = db.interests.find((i) => i.phoneHash === pHash && i.status !== 'withdrawn');

    const inferredSegment =
      data.segment ??
      (/medical|hospital|patient|doctor/i.test(data.purpose)
        ? 'patients_families'
        : /energy|coal|mining|site|project/i.test(data.purpose)
          ? 'energy_project'
          : /ngo|health|development|donor/i.test(data.purpose)
            ? 'ngo_health_dev'
            : /eid|holi|diwali|wedding|festival/i.test(data.purpose)
              ? 'festival_event'
              : /court|bank|exam|student|work|office/i.test(data.purpose)
                ? 'professionals_students'
                : 'other');

    const reference = store.nextReference('interest');
    const now = new Date().toISOString();
    const recordId = store.nextId('int');

    db.interests.unshift({
      id: recordId,
      reference,
      fullName: data.fullName,
      phoneEnc: encryptField(phoneE164),
      phoneHash: pHash,
      phoneLast4: phoneE164.slice(-4),
      phoneMasked: maskPhone(phoneE164),
      routeId: route.id,
      routeLabel: route.label,
      travelPurpose: data.purpose,
      segment: inferredSegment,
      preferredFrom: data.preferredFrom,
      preferredTo: data.preferredTo,
      travellerCount: data.travellerCount,
      institutionText: data.institution || null,
      language: data.language,
      status: 'registered',
      verifiedAt: null,
      possibleDuplicateOf: existingDup ? existingDup.reference : null,
      duplicateResolved: false,
      consentVersion: db.settings.privacyNoticeVersion,
      consentGivenAt: now,
      idempotencyKey,
      createdAt: now,
    });

    const responsePayload = {
      data: {
        reference,
        message: 'Interest recorded. This is not a reservation. No payment is due.',
        consentVersion: db.settings.privacyNoticeVersion,
        disclosure: db.settings.disclosureStrip,
      },
    };

    db.idempotencyCache[idempotencyKey] = {
      route: '/public/interests',
      response: responsePayload,
      createdAt: now,
    };

    store.appendAudit({
      actorUserId: null,
      actorEmail: 'public-visitor',
      actorRole: 'PUBLIC',
      actorIp: ip,
      action: 'INTEREST_REGISTERED',
      entityType: 'passenger_interests',
      entityId: recordId,
      after: { reference, routeId: route.id, travellerCount: data.travellerCount, possibleDuplicateFlagged: Boolean(existingDup) },
      requestId: req.requestId,
    });

    return res.status(201).json(responsePayload);
  });

  // Public Interest Withdrawal (UC-01 / FR-PAX-09)
  router.post('/public/interests/:ref/withdraw', (req, res) => {
    const schema = z.object({
      phoneLast4: z.string().regex(/^\d{4}$/, 'Enter the last 4 digits of the phone number used.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Please provide the last 4 digits of your phone number.');
    }
    const db = store.get();
    const interest = db.interests.find(
      (i) => i.reference.toUpperCase() === req.params.ref.toUpperCase(),
    );
    if (!interest || interest.phoneLast4 !== parsed.data.phoneLast4) {
      return sendError(
        res,
        404,
        'NOT_FOUND',
        'No matching active interest record was found for that reference and phone last 4 digits.',
      );
    }
    const prev = interest.status;
    interest.status = 'withdrawn';
    store.appendAudit({
      actorUserId: null,
      actorEmail: 'public-visitor',
      actorRole: 'PUBLIC',
      actorIp: getClientIp(req),
      action: 'INTEREST_WITHDRAWN',
      entityType: 'passenger_interests',
      entityId: interest.id,
      before: { status: prev },
      after: { status: 'withdrawn' },
      requestId: req.requestId,
    });
    return res.json({
      data: {
        reference: interest.reference,
        status: 'withdrawn',
        message: 'Your interest registration has been withdrawn.',
      },
    });
  });

  // Public Institutional Charter Inquiry (UC-02 / FR-CH-01..02)
  const PublicInquirySchema = z.object({
    organizationName: z.string().trim().min(2).max(160),
    organizationCategory: z.enum([
      'energy_company',
      'ngo_development',
      'hospital_health',
      'educational',
      'corporate',
      'government',
      'community_association',
      'other',
    ]),
    city: z.string().trim().min(2).max(80).default('Mithi / Islamkot'),
    contactName: z.string().trim().min(2).max(120),
    contactDesignation: z.string().trim().min(2).max(100),
    contactEmail: z.string().trim().email('Enter a valid work email address.'),
    contactPhone: z.string().trim().min(10).max(25),
    originText: z.string().trim().min(2).max(120),
    destinationText: z.string().trim().min(2).max(120),
    dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    tripType: z.enum(['one_way', 'return']),
    paxEstimate: z.number().int().min(1).max(500),
    paxCategory: z.string().trim().min(2).max(120),
    baggageNotes: z.string().trim().max(400).optional().default('Standard passenger baggage'),
    assistanceNotes: z.string().trim().max(400).optional().default('None specified'),
    additionalInfo: z.string().trim().max(1000).optional().default(''),
    consent: z.literal(true),
  });

  router.post('/public/charter-inquiries', (req, res) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`pub_inq:${ip}`, 10, 60 * 1000);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return sendError(res, 429, 'RATE_LIMITED', 'Too many inquiries submitted. Please try again shortly.');
    }

    const idempotencyKey = String(req.headers['idempotency-key'] || '').trim() || crypto.randomUUID();
    const db = store.get();
    if (db.idempotencyCache[idempotencyKey]) {
      return res.status(201).json(db.idempotencyCache[idempotencyKey].response);
    }

    const parsed = PublicInquirySchema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(
        res,
        400,
        'VALIDATION_FAILED',
        'Please review the inquiry form fields.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), issue: i.message })),
      );
    }

    const data = parsed.data;
    if (data.dateTo < data.dateFrom) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'End date must be on or after start date.');
    }

    const phoneE164 = normalizePakistanPhone(data.contactPhone);
    if (!phoneE164) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Please provide a valid Pakistani mobile number (+92 3XX or 03XX).');
    }

    const now = new Date().toISOString();
    let org = db.organizations.find(
      (o) => o.name.toLowerCase() === data.organizationName.toLowerCase(),
    );
    if (!org) {
      org = {
        id: store.nextId('org'),
        name: data.organizationName,
        category: data.organizationCategory,
        ntn: null,
        address: data.city,
        city: data.city,
        status: 'prospect',
        statusReason: 'Created automatically from public institutional charter inquiry.',
        travelNotes: `${data.originText} → ${data.destinationText} (${data.paxEstimate} pax est.)`,
        contacts: [
          {
            id: store.nextId('oc'),
            name: data.contactName,
            designation: data.contactDesignation,
            phoneMasked: maskPhone(phoneE164),
            email: data.contactEmail,
            language: 'en',
            channel: 'email',
            isPrimary: true,
          },
        ],
        agreements: [],
        createdAt: now,
      };
      db.organizations.unshift(org);
    }

    const reference = store.nextReference('inquiry');
    const inqId = store.nextId('inq');
    db.inquiries.unshift({
      id: inqId,
      reference,
      organizationId: org.id,
      organizationName: org.name,
      organizationCategory: org.category,
      contactName: data.contactName,
      contactDesignation: data.contactDesignation,
      contactEmail: data.contactEmail,
      contactPhoneMasked: maskPhone(phoneE164),
      originText: data.originText,
      destinationText: data.destinationText,
      dateFrom: data.dateFrom,
      dateTo: data.dateTo,
      tripType: data.tripType,
      paxEstimate: data.paxEstimate,
      paxCategory: data.paxCategory,
      baggageNotes: data.baggageNotes,
      assistanceNotes: data.assistanceNotes,
      additionalInfo: data.additionalInfo,
      source: 'public_web',
      status: 'new',
      decisionReason: null,
      createdAt: now,
      updatedAt: now,
    });

    const responsePayload = {
      data: {
        reference,
        message:
          'Institutional charter inquiry received. This submission is not a booking and carries no price or flight date commitment. Our Charter Coordinator will review and contact you.',
        disclosure: db.settings.disclosureStrip,
      },
    };

    db.idempotencyCache[idempotencyKey] = {
      route: '/public/charter-inquiries',
      response: responsePayload,
      createdAt: now,
    };

    store.appendAudit({
      actorUserId: null,
      actorEmail: data.contactEmail,
      actorRole: 'PUBLIC',
      actorIp: ip,
      action: 'CHARTER_INQUIRY_SUBMITTED',
      entityType: 'charter_inquiries',
      entityId: inqId,
      after: { reference, organizationName: org.name, paxEstimate: data.paxEstimate },
      requestId: req.requestId,
    });

    return res.status(201).json(responsePayload);
  });

  // Public Contact Form -> Support Ticket (FR-COM-08)
  router.post('/public/contact', (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      contact: z.string().trim().min(5).max(120),
      category: z.string().trim().min(2).max(80).default('General Inquiry'),
      language: z.enum(['en', 'ur', 'sd']).default('en'),
      subject: z.string().trim().min(3).max(160),
      message: z.string().trim().min(5).max(1500),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Please complete all required contact fields.');
    }
    const db = store.get();
    const now = new Date().toISOString();
    const reference = store.nextReference('ticket');
    const id = store.nextId('tkt');
    const normalizedPhone = normalizePakistanPhone(parsed.data.contact);
    const maskedContact = normalizedPhone ? maskPhone(normalizedPhone) : parsed.data.contact;

    db.tickets.unshift({
      id,
      reference,
      channel: 'web',
      category: parsed.data.category,
      language: parsed.data.language,
      senderName: parsed.data.name,
      senderContactMasked: maskedContact,
      subject: parsed.data.subject,
      status: 'open',
      assigneeName: 'Bhawani Shankar (Customer Support)',
      messages: [
        {
          id: store.nextId('msg'),
          sender: 'customer',
          body: parsed.data.message,
          sentAt: now,
        },
      ],
      createdAt: now,
    });

    store.appendAudit({
      actorUserId: null,
      actorEmail: 'public-visitor',
      actorRole: 'PUBLIC',
      actorIp: getClientIp(req),
      action: 'SUPPORT_TICKET_CREATED',
      entityType: 'support_tickets',
      entityId: id,
      after: { reference, category: parsed.data.category },
      requestId: req.requestId,
    });

    return res.status(201).json({
      data: {
        reference,
        message: 'Thank you. Your message has been logged with our support team.',
      },
    });
  });

  // =========================================================================
  // 2. AUTHENTICATION ENDPOINTS (FR-AUTH)
  // =========================================================================

  router.post('/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec));
      return sendError(res, 429, 'RATE_LIMITED', 'Too many sign-in attempts. Try again later.');
    }

    const schema = z.object({
      email: z.string().trim().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Valid email and password are required.');
    }

    const db = store.get();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === parsed.data.email.toLowerCase(),
    );

    if (!user || user.status !== 'active') {
      store.appendAudit({
        actorUserId: null,
        actorEmail: parsed.data.email,
        actorRole: 'PUBLIC',
        actorIp: ip,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'users',
        entityId: parsed.data.email,
        requestId: req.requestId,
      });
      return sendError(res, 401, 'UNAUTHENTICATED', 'Invalid email or password.');
    }

    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      return sendError(res, 429, 'RATE_LIMITED', 'Account temporarily locked after repeated failed attempts.');
    }

    if (!verifyPassword(parsed.data.password, user.passwordHash)) {
      user.failedAttempts += 1;
      if (user.failedAttempts >= 5) {
        user.lockedUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      }
      store.save();
      store.appendAudit({
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        actorIp: ip,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'users',
        entityId: user.id,
        requestId: req.requestId,
      });
      return sendError(res, 401, 'UNAUTHENTICATED', 'Invalid email or password.');
    }

    user.failedAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = new Date().toISOString();

    const rawToken = crypto.randomBytes(32).toString('hex');
    const csrfToken = crypto.randomBytes(24).toString('hex');
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + ABSOLUTE_TIMEOUT_MS).toISOString();

    db.sessions.push({
      tokenHash: sha256Hex(rawToken),
      userId: user.id,
      csrfToken,
      createdAt: now,
      lastSeenAt: now,
      expiresAt,
      ip,
      userAgent: String(req.headers['user-agent'] || '').slice(0, 120),
      revokedAt: null,
    });

    res.cookie(SESSION_COOKIE, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: ABSOLUTE_TIMEOUT_MS,
      path: '/',
    });

    store.appendAudit({
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      actorIp: ip,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'users',
      entityId: user.id,
      requestId: req.requestId,
    });

    return res.json({
      data: {
        user: sanitizeUser(user),
        permissions: ROLE_PERMISSIONS[user.role],
        csrfToken,
      },
    });
  });

  router.get('/auth/me', requireStaff, (req, res) => {
    return res.json({
      data: {
        user: sanitizeUser(req.staffUser!),
        permissions: ROLE_PERMISSIONS[req.staffUser!.role],
        csrfToken: req.staffSession!.csrfToken,
      },
    });
  });

  router.post('/auth/logout', requireStaff, (req, res) => {
    req.staffSession!.revokedAt = new Date().toISOString();
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'AUTH_LOGOUT',
      entityType: 'users',
      entityId: req.staffUser!.id,
      requestId: req.requestId,
    });
    return res.json({ data: { loggedOut: true } });
  });

  // =========================================================================
  // 3. DASHBOARD OVERVIEW (ADMIN SCREEN 1)
  // =========================================================================

  router.get('/dashboard', requireStaff, (req, res) => {
    const db = store.get();
    const activeInterests = db.interests.filter((i) => i.status !== 'withdrawn');
    const totalInterestPax = activeInterests.reduce((s, i) => s + i.travellerCount, 0);
    const verifiedInterestPax = activeInterests
      .filter((i) => i.status === 'verified' || i.status === 'converted')
      .reduce((s, i) => s + i.travellerCount, 0);

    const bySegment: Record<string, number> = {};
    for (const i of activeInterests) {
      bySegment[i.segment] = (bySegment[i.segment] || 0) + i.travellerCount;
    }

    const byRoute: Record<string, number> = {};
    for (const i of activeInterests) {
      byRoute[i.routeLabel] = (byRoute[i.routeLabel] || 0) + i.travellerCount;
    }

    return res.json({
      data: {
        asOf: new Date().toISOString(),
        kpis: {
          newInquiries: db.inquiries.filter((i) => i.status === 'new' || i.status === 'under_review').length,
          totalInquiries: db.inquiries.length,
          quotationsAwaiting: db.charterRequests.reduce(
            (sum, cr) => sum + cr.rfqs.filter((r) => r.status === 'sent').length,
            0,
          ),
          totalQuotations: db.quotations.length,
          activeOpportunities: db.opportunities.filter((o) => !['cancelled', 'completed'].includes(o.status)).length,
          confirmedOpportunities: db.opportunities.filter((o) => o.status === 'confirmed').length,
          interestRecords: activeInterests.length,
          totalInterestPax,
          verifiedInterestPax,
          duplicateFlagsOpen: db.interests.filter((i) => i.possibleDuplicateOf && !i.duplicateResolved).length,
          openTickets: db.tickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length,
          pendingRefunds: db.refunds.filter((r) => r.status === 'requested').length,
        },
        demandBySegment: Object.entries(bySegment).map(([segment, pax]) => ({ segment, pax })),
        demandByRoute: Object.entries(byRoute).map(([route, pax]) => ({ route, pax })),
        opportunitiesSummary: db.opportunities.map((o) => ({
          id: o.id,
          reference: o.reference,
          routeLabel: o.routeLabel,
          status: o.status,
          proposedDepartureAt: o.proposedDepartureAt,
          capacity: o.capacity,
          reservationMode: o.reservationMode,
          operatorName: o.operatorName,
        })),
        complianceStatus: {
          modeCEnabled: db.settings.modeCEnabled,
          paymentCollectionEnabled: db.settings.paymentCollectionEnabled,
          publicSalesEnabled: db.settings.publicSalesEnabled,
          activeClearances: db.clearances.filter((c) => c.active).length,
          islamkotHoursConfirmed: db.airports.find((a) => a.icao === 'OPIS')?.hoursConfirmed ?? false,
        },
      },
    });
  });

  // =========================================================================
  // 4. ORGANIZATIONS & OPERATORS (ADMIN SCREENS 3, 4, 5)
  // =========================================================================

  router.get('/organizations', requireStaff, requirePermission('organizations.view'), (_req, res) => {
    return res.json({ data: store.get().organizations });
  });

  router.post('/organizations', requireStaff, requirePermission('organizations.manage'), (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(160),
      category: z.enum([
        'energy_company',
        'ngo_development',
        'hospital_health',
        'educational',
        'corporate',
        'government',
        'community_association',
        'other',
      ]),
      ntn: z.string().trim().max(40).nullable().optional(),
      address: z.string().trim().max(240).default(''),
      city: z.string().trim().min(2).max(80),
      travelNotes: z.string().trim().max(600).default(''),
      contactName: z.string().trim().min(2).max(120),
      contactDesignation: z.string().trim().max(100).default('Representative'),
      contactEmail: z.string().trim().email(),
      contactPhone: z.string().trim().min(10).max(25),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid organization details.');
    }
    const d = parsed.data;
    const phoneE164 = normalizePakistanPhone(d.contactPhone);
    const db = store.get();
    const duplicateMatch = db.organizations.find(
      (o) => o.name.toLowerCase() === d.name.toLowerCase(),
    );
    const now = new Date().toISOString();
    const org = {
      id: store.nextId('org'),
      name: d.name,
      category: d.category,
      ntn: d.ntn || null,
      address: d.address,
      city: d.city,
      status: 'prospect' as const,
      statusReason: 'Registered by staff',
      travelNotes: d.travelNotes,
      contacts: [
        {
          id: store.nextId('oc'),
          name: d.contactName,
          designation: d.contactDesignation,
          phoneMasked: phoneE164 ? maskPhone(phoneE164) : d.contactPhone,
          email: d.contactEmail,
          language: 'en' as const,
          channel: 'email' as const,
          isPrimary: true,
        },
      ],
      agreements: [],
      createdAt: now,
    };
    db.organizations.unshift(org);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'ORGANIZATION_CREATED',
      entityType: 'organizations',
      entityId: org.id,
      after: { name: org.name, category: org.category },
      requestId: req.requestId,
    });
    return res.status(201).json({
      data: org,
      warning: duplicateMatch ? `Possible duplicate of existing organization: ${duplicateMatch.name}` : null,
    });
  });

  router.get('/operators', requireStaff, requirePermission('operators.view'), (_req, res) => {
    return res.json({ data: store.get().operators, airports: store.get().airports });
  });

  router.post('/operators', requireStaff, requirePermission('operators.manage'), (req, res) => {
    const schema = z.object({
      legalName: z.string().trim().min(2).max(160),
      tradingName: z.string().trim().min(2).max(120),
      notes: z.string().trim().max(600).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid operator details.');
    }
    const db = store.get();
    const op = {
      id: store.nextId('op'),
      legalName: parsed.data.legalName,
      tradingName: parsed.data.tradingName,
      status: 'prospect' as const,
      statusReason: 'Added by staff',
      exclusivityClauseNote: null,
      notes: parsed.data.notes,
      contacts: [],
      aircraft: [],
      documents: [],
      communications: [],
      createdAt: new Date().toISOString(),
    };
    db.operators.unshift(op);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'OPERATOR_CREATED',
      entityType: 'aircraft_operators',
      entityId: op.id,
      after: { tradingName: op.tradingName },
      requestId: req.requestId,
    });
    return res.status(201).json({ data: op });
  });

  router.patch('/operators/:id/status', requireStaff, requirePermission('operators.manage'), (req, res) => {
    const schema = z.object({
      status: z.enum([
        'prospect',
        'approached',
        'responded',
        'approved_for_quoting',
        'active',
        'suspended',
        'do_not_use',
      ]),
      reason: z.string().trim().min(5, 'A reason is required for operator status changes.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Provide a valid status and reason (min 5 chars).');
    }
    const op = store.get().operators.find((o) => o.id === req.params.id);
    if (!op) return sendError(res, 404, 'NOT_FOUND', 'Operator not found.');
    const before = { status: op.status };
    op.status = parsed.data.status;
    op.statusReason = parsed.data.reason;
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'OPERATOR_STATUS_CHANGED',
      entityType: 'aircraft_operators',
      entityId: op.id,
      before,
      after: { status: op.status, reason: op.statusReason },
      requestId: req.requestId,
    });
    return res.json({ data: op });
  });

  router.post('/operators/:id/aircraft', requireStaff, requirePermission('operators.manage'), (req, res) => {
    const schema = z.object({
      type: z.string().trim().min(2).max(120),
      registration: z.string().trim().max(40).nullable().optional(),
      seats: z.number().int().min(1).max(300),
      capabilityNotes: z.string().trim().max(400).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid aircraft specifications.');
    }
    const op = store.get().operators.find((o) => o.id === req.params.id);
    if (!op) return sendError(res, 404, 'NOT_FOUND', 'Operator not found.');
    const ac = {
      id: store.nextId('ac'),
      operatorId: op.id,
      type: parsed.data.type,
      registration: parsed.data.registration || null,
      seats: parsed.data.seats,
      capabilityNotes: parsed.data.capabilityNotes,
      provenance: 'operator_provided' as const,
      verifiedBy: null,
      verifiedAt: null,
      evidenceNote: null,
    };
    op.aircraft.push(ac);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'AIRCRAFT_ADDED',
      entityType: 'aircraft',
      entityId: ac.id,
      after: { operator: op.tradingName, type: ac.type, seats: ac.seats, provenance: 'operator_provided' },
      requestId: req.requestId,
    });
    return res.status(201).json({ data: ac });
  });

  router.post('/operators/:id/verify', requireStaff, requirePermission('operators.verify'), (req, res) => {
    const schema = z.object({
      itemType: z.enum(['aircraft', 'document']),
      itemId: z.string().min(1),
      evidenceNote: z.string().trim().min(5, 'Evidence note is required for independent verification.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Provide itemType, itemId, and evidenceNote.');
    }
    const op = store.get().operators.find((o) => o.id === req.params.id);
    if (!op) return sendError(res, 404, 'NOT_FOUND', 'Operator not found.');
    const now = new Date().toISOString();
    if (parsed.data.itemType === 'aircraft') {
      const ac = op.aircraft.find((a) => a.id === parsed.data.itemId);
      if (!ac) return sendError(res, 404, 'NOT_FOUND', 'Aircraft not found.');
      ac.provenance = 'verified';
      ac.verifiedBy = req.staffUser!.fullName;
      ac.verifiedAt = now;
      ac.evidenceNote = parsed.data.evidenceNote;
    } else {
      const doc = op.documents.find((d) => d.id === parsed.data.itemId);
      if (!doc) return sendError(res, 404, 'NOT_FOUND', 'Document not found.');
      doc.provenance = 'verified';
      doc.verifiedBy = req.staffUser!.fullName;
      doc.verifiedAt = now;
    }
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'OPERATOR_ITEM_VERIFIED',
      entityType: parsed.data.itemType,
      entityId: parsed.data.itemId,
      after: { provenance: 'verified', evidenceNote: parsed.data.evidenceNote },
      requestId: req.requestId,
    });
    return res.json({ data: op });
  });

  router.post('/operators/:id/communications', requireStaff, requirePermission('operators.manage'), (req, res) => {
    const schema = z.object({
      channel: z.enum(['email', 'phone', 'meeting', 'whatsapp']),
      direction: z.enum(['outbound', 'inbound']),
      summary: z.string().trim().min(5).max(800),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Summary is required.');
    const op = store.get().operators.find((o) => o.id === req.params.id);
    if (!op) return sendError(res, 404, 'NOT_FOUND', 'Operator not found.');
    const entry = {
      id: store.nextId('comm'),
      operatorId: op.id,
      channel: parsed.data.channel,
      direction: parsed.data.direction,
      summary: parsed.data.summary,
      occurredAt: new Date().toISOString(),
      recordedBy: req.staffUser!.fullName,
    };
    op.communications.unshift(entry);
    store.save();
    return res.status(201).json({ data: entry });
  });

  // =========================================================================
  // 5. CHARTER INQUIRIES, REQUESTS & QUOTATION COMPARISON (SCREENS 2, 6, 7)
  // =========================================================================

  router.get('/charter-inquiries', requireStaff, requirePermission('inquiries.view'), (_req, res) => {
    return res.json({ data: store.get().inquiries });
  });

  router.post('/charter-inquiries/:id/decision', requireStaff, requirePermission('inquiries.manage'), (req, res) => {
    const schema = z.object({
      decision: z.enum(['under_review', 'information_requested', 'approved_for_quotation', 'rejected', 'closed']),
      reason: z.string().trim().max(500).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid decision.');
    if (parsed.data.decision === 'rejected' && parsed.data.reason.length < 5) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'A written reason (min 5 chars) is mandatory when rejecting an inquiry.');
    }
    const inq = store.get().inquiries.find((i) => i.id === req.params.id);
    if (!inq) return sendError(res, 404, 'NOT_FOUND', 'Inquiry not found.');
    const before = { status: inq.status };
    inq.status = parsed.data.decision;
    inq.decisionReason = parsed.data.reason || null;
    inq.updatedAt = new Date().toISOString();
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'INQUIRY_DECISION',
      entityType: 'charter_inquiries',
      entityId: inq.id,
      before,
      after: { status: inq.status, reason: inq.decisionReason },
      requestId: req.requestId,
    });
    return res.json({ data: inq });
  });

  router.get('/charter-requests', requireStaff, requirePermission('quotations.view'), (_req, res) => {
    const db = store.get();
    return res.json({ data: db.charterRequests, quotations: db.quotations });
  });

  router.post('/charter-requests', requireStaff, requirePermission('inquiries.manage'), (req, res) => {
    const schema = z.object({
      inquiryIds: z.array(z.string()).min(1),
      routeId: z.string().default('rt_round_trip'),
      windowFrom: z.string(),
      windowTo: z.string(),
      paxEstimate: z.number().int().min(1).max(500),
      requirements: z.string().trim().min(5).max(800),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid charter request details.');
    const db = store.get();
    const linked = db.inquiries.filter((i) => parsed.data.inquiryIds.includes(i.id));
    if (linked.some((i) => i.status !== 'approved_for_quotation')) {
      return sendError(
        res,
        422,
        'BUSINESS_RULE_VIOLATION',
        'All linked inquiries must be Approved for Quotation before converting to a Charter Request.',
      );
    }
    const ref = store.nextReference('request');
    const cr = {
      id: store.nextId('cr'),
      reference: ref,
      inquiryIds: parsed.data.inquiryIds,
      routeId: parsed.data.routeId,
      windowFrom: parsed.data.windowFrom,
      windowTo: parsed.data.windowTo,
      paxEstimate: parsed.data.paxEstimate,
      requirements: parsed.data.requirements,
      status: 'open' as const,
      rfqs: [],
      createdAt: new Date().toISOString(),
    };
    linked.forEach((i) => {
      i.status = 'converted';
      i.updatedAt = new Date().toISOString();
    });
    db.charterRequests.unshift(cr);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'CHARTER_REQUEST_CREATED',
      entityType: 'charter_requests',
      entityId: cr.id,
      after: { reference: cr.reference, inquiryIds: cr.inquiryIds },
      requestId: req.requestId,
    });
    return res.status(201).json({ data: cr });
  });

  router.post(
    '/charter-requests/:id/quotation-requests',
    requireStaff,
    requirePermission('quotations.manage'),
    (req, res) => {
      const schema = z.object({
        operatorIds: z.array(z.string()).min(1),
        channel: z.enum(['email', 'phone']).default('email'),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Select at least one operator.');
      const db = store.get();
      const cr = db.charterRequests.find((c) => c.id === req.params.id);
      if (!cr) return sendError(res, 404, 'NOT_FOUND', 'Charter request not found.');

      const now = new Date().toISOString();
      const reminderAt = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toISOString();
      const created = [];

      for (const opId of parsed.data.operatorIds) {
        const op = db.operators.find((o) => o.id === opId);
        if (!op) continue;
        if (['suspended', 'do_not_use'].includes(op.status)) {
          return sendError(
            res,
            422,
            'BUSINESS_RULE_VIOLATION',
            `Cannot send RFQ to ${op.tradingName} because status is ${op.status}.`,
          );
        }
        if (cr.rfqs.some((r) => r.operatorId === opId)) continue;
        const rfqText = `RFQ ${cr.reference} — Thar Air Access (Charter Facilitation): Requesting itemized charter quotation for ${cr.paxEstimate} est. passengers (${cr.windowFrom} to ${cr.windowTo}), daytime window only. Requirements: ${cr.requirements}. Please confirm aircraft type, seat capacity, inclusions/exclusions (landing, handling, taxes), validity date, cancellation & payment terms. [Contains zero personal passenger data per FR-QUO-01]`;
        const rfq = {
          id: store.nextId('rfq'),
          operatorId: op.id,
          operatorName: op.tradingName,
          sentAt: now,
          channel: parsed.data.channel,
          status: 'sent' as const,
          reminderAt,
          rfqText,
        };
        cr.rfqs.push(rfq);
        created.push(rfq);
      }

      cr.status = 'rfq_sent';
      store.appendAudit({
        actorUserId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        actorIp: getClientIp(req),
        action: 'RFQ_SENT',
        entityType: 'charter_requests',
        entityId: cr.id,
        after: { operators: created.map((c) => c.operatorName) },
        requestId: req.requestId,
      });

      return res.status(201).json({ data: cr });
    },
  );

  // Record a new or revised operator quotation (FR-QUO-02..09)
  router.post('/quotations', requireStaff, requirePermission('quotations.manage'), (req, res) => {
    const schema = z.object({
      charterRequestId: z.string().min(1),
      operatorId: z.string().min(1),
      aircraftType: z.string().trim().min(2).max(120),
      seatsOffered: z.number().int().min(1).max(300),
      totalAmount: z.number().positive('Quoted price must be greater than zero.'),
      currency: z.string().default('PKR'),
      proposedDeparture: z.string().min(8),
      proposedReturn: z.string().nullable().optional(),
      availabilityNotes: z.string().trim().max(400).default('Subject to slot confirmation'),
      validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      cancellationTerms: z.string().trim().min(3).max(500),
      paymentTerms: z.string().trim().min(3).max(500),
      inclusions: z.array(z.string()).default([]),
      exclusions: z.array(z.string()).default([]),
      exclusivityProposed: z.boolean().default(false),
      supersedesId: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', 'Please complete all required quotation fields.');
    }
    const db = store.get();
    const cr = db.charterRequests.find((c) => c.id === parsed.data.charterRequestId);
    const op = db.operators.find((o) => o.id === parsed.data.operatorId);
    if (!cr || !op) return sendError(res, 404, 'NOT_FOUND', 'Charter request or operator not found.');

    const prevVersions = db.quotations.filter(
      (q) => q.charterRequestId === cr.id && q.operatorId === op.id,
    );
    const version = prevVersions.length + 1;
    const matchedAc = op.aircraft.find(
      (a) => a.type.toLowerCase() === parsed.data.aircraftType.toLowerCase(),
    );

    const quote = {
      id: store.nextId('q'),
      charterRequestId: cr.id,
      operatorId: op.id,
      operatorName: op.tradingName,
      aircraftId: matchedAc?.id ?? null,
      aircraftType: parsed.data.aircraftType,
      aircraftProvenance: matchedAc?.provenance ?? ('operator_provided' as const),
      version,
      supersedesId: parsed.data.supersedesId ?? null,
      status: 'received' as const,
      currency: parsed.data.currency,
      totalAmount: parsed.data.totalAmount,
      seatsOffered: parsed.data.seatsOffered,
      proposedDeparture: parsed.data.proposedDeparture,
      proposedReturn: parsed.data.proposedReturn ?? null,
      availabilityNotes: parsed.data.availabilityNotes,
      validUntil: parsed.data.validUntil,
      cancellationTerms: parsed.data.cancellationTerms,
      paymentTerms: parsed.data.paymentTerms,
      inclusions: parsed.data.inclusions,
      exclusions: parsed.data.exclusions,
      items: [
        {
          id: store.nextId('qi'),
          itemType: 'charter' as const,
          description: `${parsed.data.aircraftType} charter total (${parsed.data.seatsOffered} seats)`,
          amount: parsed.data.totalAmount,
          included: true,
          isTax: false,
        },
      ],
      exclusivityProposed: parsed.data.exclusivityProposed,
      receivedAt: new Date().toISOString(),
      selectedBy: null,
      selectionRationale: null,
    };

    db.quotations.unshift(quote);
    const rfq = cr.rfqs.find((r) => r.operatorId === op.id);
    if (rfq) rfq.status = 'responded';
    cr.status = 'quoted';

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'QUOTATION_RECORDED',
      entityType: 'operator_quotations',
      entityId: quote.id,
      after: {
        operator: op.tradingName,
        version,
        totalAmount: quote.totalAmount,
        seatsOffered: quote.seatsOffered,
        validUntil: quote.validUntil,
      },
      requestId: req.requestId,
    });

    return res.status(201).json({ data: quote });
  });

  // Side-by-side comparison (FR-QUO-05..08, TC-05)
  router.get(
    '/charter-requests/:id/quotations/compare',
    requireStaff,
    requirePermission('quotations.view'),
    (req, res) => {
      const db = store.get();
      const cr = db.charterRequests.find((c) => c.id === req.params.id);
      if (!cr) return sendError(res, 404, 'NOT_FOUND', 'Charter request not found.');

      const paxCountsParam = String(req.query.passengerCounts || '35,50,70');
      const paxCounts = paxCountsParam
        .split(',')
        .map((n) => parseInt(n.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0);
      const counts = paxCounts.length > 0 ? paxCounts : [35, 50, 70];

      const quotes = db.quotations.filter((q) => q.charterRequestId === cr.id);
      const now = new Date();
      let lowestId: string | null = null;
      let lowestVal = Infinity;

      const compared = quotes.map((q) => {
        const flags: string[] = [];
        const isExpired = new Date(q.validUntil) < now;
        if (isExpired) flags.push('EXPIRED');
        if (q.exclusions.some((e) => /tax/i.test(e))) flags.push('TAXES_EXCLUDED');
        if (q.exclusions.some((e) => /handl/i.test(e))) flags.push('HANDLING_EXCLUDED');
        if (q.exclusions.some((e) => /landing|airport/i.test(e))) flags.push('LANDING_EXCLUDED');
        if (q.seatsOffered > cr.paxEstimate * 1.4) flags.push('AIRCRAFT_LARGER_THAN_DEMAND');
        if (q.seatsOffered < cr.paxEstimate) flags.push('CAPACITY_BELOW_DEMAND');
        if (q.exclusivityProposed && quotes.length < 2) flags.push('EXCLUSIVITY_BEFORE_COMPARISON');

        if (!isExpired && q.totalAmount < lowestVal) {
          lowestVal = q.totalAmount;
          lowestId = q.id;
        }

        const perSeat: Record<string, number | null> = {};
        for (const p of counts) {
          // One-way seat sales across 2 legs for round trips (Design Note §9.2)
          const legs = q.proposedReturn ? 2 : 1;
          perSeat[String(p)] = p <= q.seatsOffered ? Math.round(q.totalAmount / (p * legs)) : null;
        }

        return {
          ...q,
          perSeat,
          flags,
          isExpired,
        };
      });

      return res.json({
        data: {
          charterRequestId: cr.id,
          charterRequestRef: cr.reference,
          paxEstimate: cr.paxEstimate,
          passengerCounts: counts,
          asOf: now.toISOString(),
          quotations: compared,
          lowestTotalQuotationId: lowestId,
          autoSelected: null, // NEVER auto-selected (FR-QUO-06, TC-05)
          note: 'Lowest quoted price is informational only. Operator selection is always a deliberate human decision with written rationale.',
        },
      });
    },
  );

  // Select preferred operator quotation with mandatory rationale >= 30 chars (FR-QUO-06, TC-06)
  router.post('/quotations/:id/select', requireStaff, requirePermission('quotations.select'), (req, res) => {
    const schema = z.object({
      rationale: z
        .string()
        .trim()
        .min(30, 'Written selection rationale must be at least 30 characters covering suitability, capacity, availability and terms.'),
      opportunityId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return sendError(res, 400, 'VALIDATION_FAILED', parsed.error.issues[0]?.message || 'Rationale required.');
    }

    const db = store.get();
    const q = db.quotations.find((item) => item.id === req.params.id);
    if (!q) return sendError(res, 404, 'NOT_FOUND', 'Quotation not found.');
    if (new Date(q.validUntil) < new Date()) {
      return sendError(res, 422, 'BUSINESS_RULE_VIOLATION', 'Cannot select an expired quotation without revalidation.', [
        { rule: 'QUOTATION_EXPIRED' },
      ]);
    }
    const op = db.operators.find((o) => o.id === q.operatorId);
    if (!op || ['suspended', 'do_not_use'].includes(op.status)) {
      return sendError(res, 422, 'BUSINESS_RULE_VIOLATION', 'Operator is suspended or not eligible for selection.', [
        { rule: 'OPERATOR_NOT_ELIGIBLE' },
      ]);
    }

    const siblings = db.quotations.filter((x) => x.charterRequestId === q.charterRequestId);
    const exclusivityWarning =
      q.exclusivityProposed && siblings.length < 2
        ? 'Warning (FR-QUO-11): Exclusivity/route-development clause noted before two quotations were compared.'
        : null;

    siblings.forEach((s) => {
      if (s.id === q.id) {
        s.status = 'selected';
        s.selectedBy = req.staffUser!.fullName;
        s.selectionRationale = parsed.data.rationale;
      } else if (s.status !== 'expired' && s.status !== 'withdrawn') {
        s.status = 'rejected';
      }
    });

    const cr = db.charterRequests.find((c) => c.id === q.charterRequestId);
    if (cr) cr.status = 'selected';

    // Link quoted cost line (basis: 'quoted') to matching flight opportunity if present
    const opp =
      (parsed.data.opportunityId && db.opportunities.find((o) => o.id === parsed.data.opportunityId)) ||
      db.opportunities.find((o) => o.charterRequestId === q.charterRequestId);

    if (opp) {
      opp.operatorId = op.id;
      opp.operatorName = op.tradingName;
      opp.selectedQuotationId = q.id;
      opp.aircraftType = q.aircraftType;
      opp.capacity = q.seatsOffered;
      const nextVer =
        opp.costLines.filter((c) => c.component === 'charter').reduce((m, c) => Math.max(m, c.version), 0) + 1;
      opp.costLines.push({
        id: store.nextId('cl'),
        component: 'charter',
        amount: q.totalAmount,
        basis: 'quoted',
        sourceQuotationId: q.id,
        version: nextVer,
        note: `Imported from selected ${op.tradingName} quotation v${q.version} (valid until ${q.validUntil}).`,
        updatedAt: new Date().toISOString(),
      });
    }

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'QUOTATION_SELECTED',
      entityType: 'operator_quotations',
      entityId: q.id,
      after: {
        operator: op.tradingName,
        totalAmount: q.totalAmount,
        rationale: parsed.data.rationale,
        linkedOpportunity: opp?.reference ?? null,
      },
      requestId: req.requestId,
    });

    return res.json({
      data: {
        quotationId: q.id,
        status: 'selected',
        opportunityCostBasis: 'quoted',
        linkedOpportunityRef: opp?.reference ?? null,
        exclusivityWarning,
      },
    });
  });

  // =========================================================================
  // 6. FLIGHT OPPORTUNITIES, ECONOMICS & READINESS (SCREEN 8)
  // =========================================================================

  router.get('/flight-opportunities', requireStaff, requirePermission('opportunities.view'), (_req, res) => {
    const db = store.get();
    const enriched = db.opportunities.map((opp) => {
      const reservations = db.reservations.filter(
        (r) => r.opportunityId === opp.id && ['held', 'awaiting_payment', 'confirmed'].includes(r.status),
      );
      const confirmedOutbound = reservations.filter((r) => r.leg === 'outbound').length;
      const cost = computeCharterCost(opp);
      const selectedQ = db.quotations.find((q) => q.id === opp.selectedQuotationId) ?? null;
      const operator = db.operators.find((o) => o.id === opp.operatorId) ?? null;
      const originAirport = db.airports.find((a) => a.icao === 'OPIS') ?? null;
      const readiness = validateFlightReadiness({
        opportunity: opp,
        selectedQuotation: selectedQ,
        operator,
        originAirport,
        activeClearances: db.clearances,
        confirmedPaxCount: confirmedOutbound,
        settings: db.settings,
      });
      return {
        ...opp,
        isConfirmedSchedule: opp.status === 'confirmed' || opp.status === 'completed',
        publicStatusLabel: opp.status === 'confirmed' ? 'Confirmed Charter' : opp.status === 'completed' ? 'Completed' : 'Proposed: not confirmed (Not a schedule)',
        confirmedOutboundCount: confirmedOutbound,
        costSummary: cost,
        readinessSummary: readiness,
      };
    });
    return res.json({ data: enriched });
  });

  router.post('/flight-opportunities', requireStaff, requirePermission('opportunities.manage'), (req, res) => {
    const schema = z.object({
      routeId: z.string().default('rt_round_trip'),
      tripType: z.enum(['one_way', 'return']).default('return'),
      proposedDepartureAt: z.string().min(8),
      proposedReturnAt: z.string().nullable().optional(),
      capacity: z.number().int().min(1).max(300),
      reservationMode: z.enum(['A', 'B', 'C']).default('A'),
      charterRequestId: z.string().nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid opportunity data.');
    const db = store.get();
    if (parsed.data.reservationMode === 'C' && !db.settings.modeCEnabled) {
      return sendError(
        res,
        403,
        'FEATURE_DISABLED',
        'Reservation Mode C is disabled until a Super Admin records a regulatory clearance (FR-RES-02).',
      );
    }
    const route = db.routes.find((r) => r.id === parsed.data.routeId) ?? db.routes[0];
    const now = new Date().toISOString();
    const opp = {
      id: store.nextId('fo'),
      reference: store.nextReference('opportunity'),
      routeId: route.id,
      routeLabel: route.label,
      charterRequestId: parsed.data.charterRequestId ?? null,
      operatorId: null,
      operatorName: null,
      selectedQuotationId: null,
      aircraftType: 'Pending operator quotation selection',
      pairedOpportunityId: null,
      tripType: parsed.data.tripType,
      proposedDepartureAt: parsed.data.proposedDepartureAt,
      proposedReturnAt: parsed.data.proposedReturnAt ?? null,
      capacity: parsed.data.capacity,
      status: 'draft' as OpportunityStatus,
      reservationMode: parsed.data.reservationMode,
      institutionContractRef: null,
      partnerAgreementRef: null,
      feeType: 'fixed' as const,
      feeValue: 0,
      pricingApproved: false,
      pricingApprovedBy: null,
      leadTimeDaysRequired: db.settings.minLeadTimeDays,
      leadTimeOverrideReason: null,
      manifestDeadlineHours: db.settings.manifestDeadlineHours,
      costLines: [], // Zero default commercial prices (FR-PAY-05)
      readinessChecks: createDefaultReadinessChecks(),
      confirmedAt: null,
      confirmedBy: null,
      approverNote: null,
      cancelledReason: null,
      clearanceId: null,
      statusHistory: [
        {
          fromStatus: 'none',
          toStatus: 'draft',
          reason: 'Created internal planning opportunity (Not a schedule).',
          changedBy: req.staffUser!.fullName,
          changedAt: now,
        },
      ],
      createdAt: now,
    };
    db.opportunities.unshift(opp);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'OPPORTUNITY_CREATED',
      entityType: 'flight_opportunities',
      entityId: opp.id,
      after: { reference: opp.reference, mode: opp.reservationMode, capacity: opp.capacity },
      requestId: req.requestId,
    });
    return res.status(201).json({ data: opp });
  });

  router.post(
    '/flight-opportunities/:id/transitions',
    requireStaff,
    requirePermission('opportunities.manage'),
    (req, res) => {
      const schema = z.object({
        to: z.enum([
          'draft',
          'inquiry',
          'quotation_requested',
          'under_negotiation',
          'proposed',
          'demand_collection',
          'awaiting_confirmation',
          'completed',
        ]),
        reason: z.string().trim().min(3),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return sendError(
          res,
          400,
          'VALIDATION_FAILED',
          'Use dedicated /confirm or /cancel endpoints for Confirmed or Cancelled states.',
        );
      }
      const opp = store.get().opportunities.find((o) => o.id === req.params.id);
      if (!opp) return sendError(res, 404, 'NOT_FOUND', 'Opportunity not found.');
      const from = opp.status;
      opp.status = parsed.data.to;
      opp.statusHistory.push({
        fromStatus: from,
        toStatus: parsed.data.to,
        reason: parsed.data.reason,
        changedBy: req.staffUser!.fullName,
        changedAt: new Date().toISOString(),
      });
      store.appendAudit({
        actorUserId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        actorIp: getClientIp(req),
        action: 'OPPORTUNITY_STATUS_CHANGED',
        entityType: 'flight_opportunities',
        entityId: opp.id,
        before: { status: from },
        after: { status: opp.status, reason: parsed.data.reason },
        requestId: req.requestId,
      });
      return res.json({ data: opp });
    },
  );

  router.put(
    '/flight-opportunities/:id/cost-lines',
    requireStaff,
    (req, res, next) => {
      if (hasPermission(req.staffUser!.role, 'opportunities.manage') || hasPermission(req.staffUser!.role, 'payments.manage')) {
        return next();
      }
      return sendError(res, 403, 'FORBIDDEN', 'Requires Charter Coordinator, Finance Manager, or Admin permissions.');
    },
    (req, res) => {
      const schema = z.object({
        component: z.enum(['charter', 'airport_handling', 'admin', 'ground', 'other']),
        amount: z.number().nonnegative(),
        basis: z.enum(['estimate', 'quoted', 'actual']),
        note: z.string().trim().max(300).default(''),
        feeType: z.enum(['fixed', 'percent']).optional(),
        feeValue: z.number().nonnegative().optional(),
        institutionContractRef: z.string().trim().max(120).optional(),
        partnerAgreementRef: z.string().trim().max(120).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid cost line input.');
      const opp = store.get().opportunities.find((o) => o.id === req.params.id);
      if (!opp) return sendError(res, 404, 'NOT_FOUND', 'Opportunity not found.');

      const nextVer =
        opp.costLines.filter((c) => c.component === parsed.data.component).reduce((m, c) => Math.max(m, c.version), 0) + 1;
      opp.costLines.push({
        id: store.nextId('cl'),
        component: parsed.data.component,
        amount: parsed.data.amount,
        basis: parsed.data.basis as CostBasis,
        sourceQuotationId: null,
        version: nextVer,
        note: parsed.data.note,
        updatedAt: new Date().toISOString(),
      });
      if (parsed.data.feeType) opp.feeType = parsed.data.feeType;
      if (parsed.data.feeValue !== undefined) opp.feeValue = parsed.data.feeValue;
      if (parsed.data.institutionContractRef !== undefined) {
        opp.institutionContractRef = parsed.data.institutionContractRef || null;
      }
      if (parsed.data.partnerAgreementRef !== undefined) {
        opp.partnerAgreementRef = parsed.data.partnerAgreementRef || null;
      }
      // Reset pricing approval when inputs change before Confirmed
      if (opp.status !== 'confirmed') {
        opp.pricingApproved = false;
      }

      store.appendAudit({
        actorUserId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        actorIp: getClientIp(req),
        action: 'OPPORTUNITY_COST_LINE_ADDED',
        entityType: 'opportunity_cost_lines',
        entityId: opp.id,
        after: {
          component: parsed.data.component,
          amount: parsed.data.amount,
          basis: parsed.data.basis,
          version: nextVer,
        },
        requestId: req.requestId,
      });

      return res.json({ data: opp });
    },
  );

  router.post(
    '/flight-opportunities/:id/approve-pricing',
    requireStaff,
    (req, res) => {
      if (!['FM', 'CA'].includes(req.staffUser!.role)) {
        return sendError(res, 403, 'FORBIDDEN', 'Only Finance Manager or Company Admin can approve pricing inputs.');
      }
      const opp = store.get().opportunities.find((o) => o.id === req.params.id);
      if (!opp) return sendError(res, 404, 'NOT_FOUND', 'Opportunity not found.');
      const cost = computeCharterCost(opp);
      if (!cost.complete) {
        return sendError(
          res,
          422,
          'BUSINESS_RULE_VIOLATION',
          `Cannot approve pricing while required cost lines are missing: ${cost.missingComponents.join(', ')}.`,
        );
      }
      opp.pricingApproved = true;
      opp.pricingApprovedBy = req.staffUser!.fullName;
      store.appendAudit({
        actorUserId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        actorIp: getClientIp(req),
        action: 'OPPORTUNITY_PRICING_APPROVED',
        entityType: 'flight_opportunities',
        entityId: opp.id,
        after: { totalCost: cost.total, basis: cost.basis },
        requestId: req.requestId,
      });
      return res.json({ data: opp });
    },
  );

  router.get('/flight-opportunities/:id/economics', requireStaff, requirePermission('opportunities.view'), (req, res) => {
    const opp = store.get().opportunities.find((o) => o.id === req.params.id);
    if (!opp) return sendError(res, 404, 'NOT_FOUND', 'Opportunity not found.');
    const seatsPerLeg = parseInt(String(req.query.seatsPerLeg || Math.ceil(opp.capacity * 0.75)), 10);
    const fareScenario = parseFloat(String(req.query.fareScenario || '0'));

    const cost = computeCharterCost(opp);
    const fare = computeFareEstimate(opp, Number.isFinite(seatsPerLeg) && seatsPerLeg > 0 ? seatsPerLeg : 35);
    const activeFare = fareScenario > 0 ? fareScenario : fare.fullFare ?? 0;
    const breakEven = activeFare > 0 ? computeBreakEven(opp, activeFare) : { complete: false, reason: 'NO_FARE' };

    return res.json({
      data: {
        opportunityId: opp.id,
        reference: opp.reference,
        asOf: new Date().toISOString(),
        cost,
        fareEstimate: fare,
        breakEven,
        illustrativeRegressionFixture: runIllustrativeDesignNoteFixture(),
        note: 'All figures carry their weakest input basis (Estimate < Quoted < Actual). Satisfying break-even never auto-confirms a flight.',
      },
    });
  });

  router.put(
    '/flight-opportunities/:id/readiness',
    requireStaff,
    requirePermission('opportunities.confirm'),
    (req, res) => {
      const schema = z.object({
        code: z.enum([
          'OPERATOR_CONFIRMATION',
          'AIRCRAFT_CAPACITY',
          'AIRPORT_READINESS',
          'MODE_CLEARANCE',
          'PAYMENT_ARRANGEMENT',
          'MANIFEST_PLAN',
          'RETURN_ARRANGEMENT',
          'GROUND_TRANSPORT',
        ]),
        status: z.enum(['pending', 'passed', 'failed', 'waived']),
        evidenceNote: z.string().trim().max(400).default(''),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid readiness check update.');
      const opp = store.get().opportunities.find((o) => o.id === req.params.id);
      if (!opp) return sendError(res, 404, 'NOT_FOUND', 'Opportunity not found.');
      const item = opp.readinessChecks.find((c) => c.code === parsed.data.code);
      if (!item) return sendError(res, 404, 'NOT_FOUND', 'Readiness check item not found.');

      const before = { status: item.status };
      item.status = parsed.data.status;
      item.evidenceNote = parsed.data.evidenceNote;
      item.checkedBy = req.staffUser!.fullName;
      item.checkedAt = new Date().toISOString();

      store.appendAudit({
        actorUserId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        actorIp: getClientIp(req),
        action: 'READINESS_CHECK_UPDATED',
        entityType: 'readiness_checks',
        entityId: `${opp.id}:${item.code}`,
        before,
        after: { status: item.status, evidenceNote: item.evidenceNote },
        requestId: req.requestId,
      });

      return res.json({ data: opp });
    },
  );

  // Confirm Flight Opportunity — strictly enforces validateFlightReadiness() (TC-08, TC-09, TC-10)
  router.post(
    '/flight-opportunities/:id/confirm',
    requireStaff,
    requirePermission('opportunities.confirm'),
    (req, res) => {
      const schema = z.object({
        approverNote: z.string().trim().min(10, 'Provide an approver confirmation note (min 10 chars).'),
        leadTimeOverrideReason: z.string().trim().max(300).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', parsed.error.issues[0]?.message || 'Approver note required.');

      const db = store.get();
      const opp = db.opportunities.find((o) => o.id === req.params.id);
      if (!opp) return sendError(res, 404, 'NOT_FOUND', 'Opportunity not found.');
      if (parsed.data.leadTimeOverrideReason) {
        opp.leadTimeOverrideReason = parsed.data.leadTimeOverrideReason;
      }

      const confirmedOutbound = db.reservations.filter(
        (r) => r.opportunityId === opp.id && r.leg === 'outbound' && ['held', 'awaiting_payment', 'confirmed'].includes(r.status),
      ).length;

      const selectedQ = db.quotations.find((q) => q.id === opp.selectedQuotationId) ?? null;
      const operator = db.operators.find((o) => o.id === opp.operatorId) ?? null;
      const originAirport = db.airports.find((a) => a.icao === 'OPIS') ?? null;

      const validation = validateFlightReadiness({
        opportunity: opp,
        selectedQuotation: selectedQ,
        operator,
        originAirport,
        activeClearances: db.clearances,
        confirmedPaxCount: confirmedOutbound,
        settings: db.settings,
      });

      if (!validation.canRequestApproval) {
        return sendError(
          res,
          422,
          'BUSINESS_RULE_VIOLATION',
          'Flight cannot be confirmed: readiness checklist or prerequisites incomplete.',
          validation.block,
        );
      }

      const before = { status: opp.status };
      const now = new Date().toISOString();
      opp.status = 'confirmed';
      opp.confirmedAt = now;
      opp.confirmedBy = req.staffUser!.fullName;
      opp.approverNote = parsed.data.approverNote;
      opp.statusHistory.push({
        fromStatus: before.status,
        toStatus: 'confirmed',
        reason: parsed.data.approverNote,
        changedBy: req.staffUser!.fullName,
        changedAt: now,
      });

      store.appendAudit({
        actorUserId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        actorIp: getClientIp(req),
        action: 'FLIGHT_OPPORTUNITY_CONFIRMED',
        entityType: 'flight_opportunities',
        entityId: opp.id,
        before,
        after: {
          status: 'confirmed',
          operatorName: opp.operatorName,
          approverNote: opp.approverNote,
          manifestDeadlineAt: validation.manifestDeadlineAt,
        },
        requestId: req.requestId,
      });

      return res.json({
        data: {
          status: 'confirmed',
          confirmedAt: now,
          confirmedBy: opp.confirmedBy,
          manifestDeadlineAt: validation.manifestDeadlineAt,
        },
      });
    },
  );

  // Cancel Flight Opportunity — triggers refund requests & notifications (UC-15, TC-19)
  router.post(
    '/flight-opportunities/:id/cancel',
    requireStaff,
    requirePermission('opportunities.confirm'),
    (req, res) => {
      const schema = z.object({
        trigger: z.enum([
          'MIN_NOT_REACHED',
          'CANCELLED_BY_COMPANY',
          'CANCELLED_BY_OPERATOR',
          'WEATHER',
          'AIRPORT_LIMITATION',
        ]),
        reason: z.string().trim().min(5),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Trigger and reason required.');

      const db = store.get();
      const opp = db.opportunities.find((o) => o.id === req.params.id);
      if (!opp) return sendError(res, 404, 'NOT_FOUND', 'Opportunity not found.');

      const before = { status: opp.status };
      const now = new Date().toISOString();
      opp.status = 'cancelled';
      opp.cancelledReason = `${parsed.data.trigger}: ${parsed.data.reason}`;
      opp.statusHistory.push({
        fromStatus: before.status,
        toStatus: 'cancelled',
        reason: opp.cancelledReason,
        changedBy: req.staffUser!.fullName,
        changedAt: now,
      });

      // Cancel reservations and generate refund/rollover requests where funds were paid
      const affectedRes = db.reservations.filter(
        (r) => r.opportunityId === opp.id && !['cancelled', 'completed'].includes(r.status),
      );
      let refundsCreated = 0;
      for (const r of affectedRes) {
        r.status = 'cancelled';
        const bal = derivePaymentBalance(r);
        if (bal.netPaid - bal.refunded > 0) {
          const preview = calculateRefundPreview({
            netPaid: bal.netPaid - bal.refunded,
            trigger: parsed.data.trigger,
            daysBeforeDeparture: 5,
          });
          db.refunds.unshift({
            id: store.nextId('ref'),
            reservationId: r.id,
            reservationRef: r.reference,
            type: 'refund',
            trigger: parsed.data.trigger,
            amountCalculated: preview.refundable,
            amountApproved: null,
            reason: `Auto-generated from flight cancellation (${opp.reference}): ${parsed.data.reason}`,
            status: 'requested',
            approvedBy: null,
            executedAt: null,
            payoutReference: null,
            rolloverOpportunityId: null,
            createdAt: now,
          });
          refundsCreated += 1;
        }
      }

      // Mark transfers cancelled/needs replanning & log notification
      db.transfers
        .filter((t) => t.opportunityId === opp.id)
        .forEach((t) => {
          t.status = 'cancelled';
        });

      db.notifications.unshift({
        id: store.nextId('ntf'),
        templateCode: 'FLIGHT_CANCELLED',
        language: 'en',
        channel: 'email',
        recipientLabel: `${affectedRes.length} affected reservation holder(s) & ground team`,
        subject: `Flight Opportunity ${opp.reference} Cancelled`,
        bodyPreview: `Reason: ${opp.cancelledReason}. Refund/rollover requests created: ${refundsCreated}.`,
        status: 'logged',
        sentAt: now,
        sentBy: req.staffUser!.fullName,
      });

      store.appendAudit({
        actorUserId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        actorIp: getClientIp(req),
        action: 'FLIGHT_OPPORTUNITY_CANCELLED',
        entityType: 'flight_opportunities',
        entityId: opp.id,
        before,
        after: { status: 'cancelled', reason: opp.cancelledReason, affectedReservations: affectedRes.length, refundsCreated },
        requestId: req.requestId,
      });

      return res.json({
        data: {
          status: 'cancelled',
          affectedReservations: affectedRes.length,
          refundsCreated,
        },
      });
    },
  );

  // =========================================================================
  // 7. INTERESTS, PASSENGERS & GROUPS (SCREENS 9 & 10)
  // =========================================================================

  router.get('/interests', requireStaff, requirePermission('interests.view'), (_req, res) => {
    // Return masked records only (never raw phoneEnc)
    const list = store.get().interests.map(({ phoneEnc: _e, phoneHash: _h, phoneLast4: _l, idempotencyKey: _k, ...pub }) => pub);
    return res.json({ data: list });
  });

  router.post('/interests/:id/verify', requireStaff, requirePermission('interests.manage'), (req, res) => {
    const db = store.get();
    const interest = db.interests.find((i) => i.id === req.params.id);
    if (!interest) return sendError(res, 404, 'NOT_FOUND', 'Interest record not found.');
    const before = { status: interest.status };
    interest.status = 'verified';
    interest.verifiedAt = new Date().toISOString();
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'INTEREST_VERIFIED_CALLBACK',
      entityType: 'passenger_interests',
      entityId: interest.id,
      before,
      after: { status: 'verified', method: 'staff_call_back' },
      requestId: req.requestId,
    });
    return res.json({ data: { id: interest.id, status: interest.status, verifiedAt: interest.verifiedAt } });
  });

  router.post('/interests/:id/resolve-duplicate', requireStaff, requirePermission('interests.manage'), (req, res) => {
    const schema = z.object({ action: z.enum(['dismiss', 'mark_withdrawn']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Action required.');
    const interest = store.get().interests.find((i) => i.id === req.params.id);
    if (!interest) return sendError(res, 404, 'NOT_FOUND', 'Interest record not found.');
    interest.duplicateResolved = true;
    if (parsed.data.action === 'mark_withdrawn') interest.status = 'withdrawn';
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'INTEREST_DUPLICATE_RESOLVED',
      entityType: 'passenger_interests',
      entityId: interest.id,
      after: { action: parsed.data.action },
      requestId: req.requestId,
    });
    return res.json({ data: { id: interest.id, duplicateResolved: true, status: interest.status } });
  });

  router.get('/passengers', requireStaff, requirePermission('passengers.view'), (req, res) => {
    const list = store.get().passengers.map(({ cnicEnc: _ce, cnicHash: _ch, phoneEnc: _pe, phoneHash: _ph, ...pub }) => pub);
    return res.json({
      data: list,
      canRevealSensitive: hasPermission(req.staffUser!.role, 'sensitive.reveal'),
    });
  });

  router.post('/passengers', requireStaff, requirePermission('passengers.manage'), (req, res) => {
    const schema = z.object({
      interestId: z.string().nullable().optional(),
      fullName: z.string().trim().min(2).max(120),
      dob: z.string().nullable().optional(),
      sex: z.enum(['M', 'F', 'Other']).nullable().optional(),
      idType: z.enum(['CNIC', 'Passport', 'B-Form']).nullable().optional(),
      cnic: z.string().trim().nullable().optional(),
      phone: z.string().trim().min(10).max(25),
      email: z.string().trim().email().nullable().optional(),
      specialAssistance: z.string().trim().max(300).nullable().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid passenger fields.');

    const d = parsed.data;
    const phoneE164 = normalizePakistanPhone(d.phone);
    if (!phoneE164) return sendError(res, 400, 'VALIDATION_FAILED', 'Enter a valid Pakistani mobile number.');

    let cnicDigits: string | null = null;
    if (d.cnic && d.cnic.trim()) {
      cnicDigits = normalizeCnic(d.cnic);
      if (!cnicDigits) {
        return sendError(
          res,
          400,
          'VALIDATION_FAILED',
          'CNIC must be 13 digits (format check only; no government verification API is used per FR-SEC-12).',
        );
      }
    }

    const db = store.get();
    const pax = {
      id: store.nextId('pax'),
      interestId: d.interestId ?? null,
      fullName: d.fullName,
      dob: d.dob || null,
      sex: d.sex ?? null,
      idType: d.idType ?? (cnicDigits ? 'CNIC' : null),
      cnicEnc: cnicDigits ? encryptField(cnicDigits) : null,
      cnicHash: cnicDigits ? blindIndex(cnicDigits) : null,
      cnicMasked: maskCnic(cnicDigits),
      phoneEnc: encryptField(phoneE164),
      phoneHash: blindIndex(phoneE164),
      phoneMasked: maskPhone(phoneE164),
      email: d.email || null,
      specialAssistance: d.specialAssistance || null,
      erasedAt: null,
      createdAt: new Date().toISOString(),
    };
    db.passengers.unshift(pax);

    if (d.interestId) {
      const interest = db.interests.find((i) => i.id === d.interestId);
      if (interest) interest.status = 'converted';
    }

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'PASSENGER_CREATED',
      entityType: 'passengers',
      entityId: pax.id,
      after: { fullName: pax.fullName, hasCnic: Boolean(cnicDigits), interestId: pax.interestId },
      requestId: req.requestId,
    });

    const { cnicEnc: _ce, cnicHash: _ch, phoneEnc: _pe, phoneHash: _ph, ...safe } = pax;
    return res.status(201).json({ data: safe });
  });

  // Audit-logged sensitive reveal (FR-SEC-04, SDS Table 40)
  router.post('/passengers/:id/reveal', requireStaff, requirePermission('sensitive.reveal'), (req, res) => {
    const schema = z.object({
      field: z.enum(['cnic', 'phone']),
      reason: z.string().trim().min(10, 'Provide a specific operational reason (min 10 chars) to reveal sensitive data.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', parsed.error.issues[0]?.message || 'Reason required.');
    const pax = store.get().passengers.find((p) => p.id === req.params.id);
    if (!pax) return sendError(res, 404, 'NOT_FOUND', 'Passenger not found.');

    const value =
      parsed.data.field === 'cnic'
        ? pax.cnicEnc
          ? decryptField(pax.cnicEnc)
          : 'Not recorded'
        : decryptField(pax.phoneEnc);

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'SENSITIVE_FIELD_REVEALED',
      entityType: 'passengers',
      entityId: pax.id,
      after: { field: parsed.data.field, reason: parsed.data.reason },
      requestId: req.requestId,
    });

    return res.json({
      data: {
        passengerId: pax.id,
        field: parsed.data.field,
        value,
        notice: 'This access has been permanently recorded in the append-only audit log.',
      },
    });
  });

  router.get('/groups', requireStaff, requirePermission('groups.view'), (_req, res) => {
    return res.json({ data: store.get().groups });
  });

  router.post('/groups', requireStaff, requirePermission('groups.manage'), (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(120),
      type: z.enum(['institution', 'event', 'community', 'sponsor']),
      opportunityId: z.string().nullable().optional(),
      leadContactName: z.string().trim().min(2).max(120),
      targetSize: z.number().int().min(1).max(300),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid group details.');
    const grp = {
      id: store.nextId('grp'),
      name: parsed.data.name,
      type: parsed.data.type,
      organizationId: null,
      opportunityId: parsed.data.opportunityId ?? null,
      leadContactName: parsed.data.leadContactName,
      targetSize: parsed.data.targetSize,
      status: 'forming' as const,
      members: [],
      sponsoredSeats: [],
      createdAt: new Date().toISOString(),
    };
    store.get().groups.unshift(grp);
    store.save();
    return res.status(201).json({ data: grp });
  });

  router.post('/groups/:id/members', requireStaff, requirePermission('groups.manage'), (req, res) => {
    const schema = z.object({
      passengerId: z.string().min(1),
      legNeed: z.enum(['outbound', 'return', 'both']).default('both'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Passenger ID required.');
    const db = store.get();
    const grp = db.groups.find((g) => g.id === req.params.id);
    const pax = db.passengers.find((p) => p.id === parsed.data.passengerId);
    if (!grp || !pax) return sendError(res, 404, 'NOT_FOUND', 'Group or passenger not found.');
    if (grp.members.some((m) => m.passengerId === pax.id)) {
      return sendError(res, 409, 'DUPLICATE', 'Passenger is already in this group.');
    }
    grp.members.push({
      passengerId: pax.id,
      passengerName: pax.fullName,
      legNeed: parsed.data.legNeed,
      status: 'confirmed',
    });
    store.save();
    return res.json({ data: grp });
  });

  // =========================================================================
  // 8. MODE-GATED RESERVATIONS, APPEND-ONLY PAYMENTS & REFUNDS (SCREENS 11, 12)
  // =========================================================================

  router.get('/reservations', requireStaff, requirePermission('reservations.view'), (_req, res) => {
    const db = store.get();
    const list = db.reservations.map((r) => {
      const bal = derivePaymentBalance(r);
      return { ...r, amountPaid: bal.netPaid, amountRefunded: bal.refunded, paymentStatus: bal.paymentStatus };
    });
    return res.json({ data: list });
  });

  router.post('/reservations', requireStaff, requirePermission('reservations.manage'), (req, res) => {
    const schema = z.object({
      opportunityId: z.string().min(1),
      passengerId: z.string().min(1),
      groupId: z.string().nullable().optional(),
      leg: z.enum(['outbound', 'return']),
      fareCategory: z.enum(['full', 'community', 'sponsored']).default('full'),
      fareAmount: z.number().nonnegative().default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid reservation fields.');

    const db = store.get();
    const opp = db.opportunities.find((o) => o.id === parsed.data.opportunityId);
    const pax = db.passengers.find((p) => p.id === parsed.data.passengerId);
    if (!opp || !pax) return sendError(res, 404, 'NOT_FOUND', 'Opportunity or passenger not found.');

    if (!['demand_collection', 'awaiting_confirmation', 'confirmed'].includes(opp.status)) {
      return sendError(
        res,
        422,
        'BUSINESS_RULE_VIOLATION',
        'Reservations can only be created when an opportunity is in Demand Collection or later (FR-RES-07).',
      );
    }

    // Mode C feature gating (FR-RES-02, TC-11)
    if (opp.reservationMode === 'C') {
      const hasClearance = db.clearances.some((c) => c.scope === 'mode_c' && c.active);
      if (!db.settings.modeCEnabled || !hasClearance) {
        return sendError(
          res,
          403,
          'FEATURE_DISABLED',
          'Reservations under Mode C (company-collected bookings) are disabled until a Super Admin records an active regulatory clearance (FR-RES-02).',
        );
      }
    }

    // Duplicate passenger-leg guard
    const dup = db.reservations.find(
      (r) =>
        r.opportunityId === opp.id &&
        r.passengerId === pax.id &&
        r.leg === parsed.data.leg &&
        r.status !== 'cancelled',
    );
    if (dup) {
      return sendError(res, 409, 'DUPLICATE', 'Passenger already holds a reservation for this leg.');
    }

    // Capacity guard (FR-RES-09, TC-07)
    const activeCount = db.reservations.filter(
      (r) =>
        r.opportunityId === opp.id &&
        r.leg === parsed.data.leg &&
        ['held', 'awaiting_payment', 'confirmed'].includes(r.status),
    ).length;
    if (activeCount >= opp.capacity) {
      return sendError(
        res,
        409,
        'CAPACITY_EXCEEDED',
        `Aircraft capacity (${opp.capacity} seats) reached for ${parsed.data.leg} leg.`,
      );
    }

    const now = new Date().toISOString();
    const initialStatus = opp.reservationMode === 'A' ? 'confirmed' : 'awaiting_payment';
    const reservation: ReservationRecord = {
      id: store.nextId('res'),
      reference: store.nextReference('reservation'),
      opportunityId: opp.id,
      opportunityRef: opp.reference,
      operatingAirline: opp.operatorName || 'Pending licensed operating airline confirmation',
      conditionsOfCarriageRef: opp.operatorName
        ? `${opp.operatorName} Standard Conditions of Carriage`
        : 'Operating airline Conditions of Carriage apply upon confirmation',
      passengerId: pax.id,
      passengerName: pax.fullName,
      groupId: parsed.data.groupId ?? null,
      leg: parsed.data.leg,
      fareCategory: parsed.data.fareCategory,
      status: initialStatus,
      mode: opp.reservationMode,
      fareAmount: opp.reservationMode === 'A' ? 0 : parsed.data.fareAmount,
      amountPaid: 0,
      amountRefunded: 0,
      paymentStatus: opp.reservationMode === 'A' ? 'pending' : 'awaiting_payment',
      heldUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      createdAt: now,
    };

    db.reservations.unshift(reservation);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'RESERVATION_CREATED',
      entityType: 'reservations',
      entityId: reservation.id,
      after: {
        reference: reservation.reference,
        mode: reservation.mode,
        leg: reservation.leg,
        operatingAirline: reservation.operatingAirline,
      },
      requestId: req.requestId,
    });

    return res.status(201).json({ data: reservation });
  });

  // Append-only Payments & Reversals (FR-PAY-08..10, TC-12)
  router.get('/payments', requireStaff, requirePermission('payments.view'), (_req, res) => {
    const db = store.get();
    return res.json({
      data: db.payments,
      refunds: db.refunds,
      paymentCollectionEnabled: db.settings.paymentCollectionEnabled,
    });
  });

  router.post('/payments', requireStaff, requirePermission('payments.manage'), (req, res) => {
    const schema = z.object({
      reservationId: z.string().min(1),
      amount: z.number().positive('Receipt amount must be positive. Use reversal for corrections.'),
      method: z.enum(['bank_transfer', 'cash_office', 'institution_direct', 'partner_agency']),
      reference: z.string().trim().min(3).max(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid payment receipt fields.');

    const db = store.get();
    const reservation = db.reservations.find((r) => r.id === parsed.data.reservationId);
    if (!reservation) return sendError(res, 404, 'NOT_FOUND', 'Reservation not found.');

    // Mode gating: Mode A does not collect individual passenger payments; Mode C requires active payment_collection clearance
    if (reservation.mode === 'A' && parsed.data.method !== 'institution_direct') {
      return sendError(
        res,
        403,
        'FEATURE_DISABLED',
        'Payment collection is not enabled for Mode A flights (institution contracts and pays the airline directly).',
      );
    }
    if (reservation.mode === 'C') {
      const cleared =
        db.settings.paymentCollectionEnabled &&
        db.clearances.some((c) => c.scope === 'payment_collection' && c.active);
      if (!cleared) {
        return sendError(
          res,
          403,
          'FEATURE_DISABLED',
          'Company payment collection is disabled until an active regulatory clearance is recorded (FR-RES-02, TC-11).',
        );
      }
    }

    const payment = {
      id: store.nextId('pay'),
      reservationId: reservation.id,
      reservationRef: reservation.reference,
      opportunityId: reservation.opportunityId,
      amount: parsed.data.amount,
      method: parsed.data.method,
      reference: parsed.data.reference,
      receivedAt: new Date().toISOString(),
      recordedBy: req.staffUser!.fullName,
      reversesPaymentId: null,
      reversalReason: null,
      reconciledAt: null,
      reconciledBy: null,
      statementRef: null,
    };

    db.payments.unshift(payment);
    const bal = derivePaymentBalance(reservation);
    if (bal.paymentStatus === 'paid') reservation.status = 'confirmed';

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'PAYMENT_RECORDED',
      entityType: 'payments',
      entityId: payment.id,
      after: { reservationRef: reservation.reference, amount: payment.amount, method: payment.method, reference: payment.reference },
      requestId: req.requestId,
    });

    return res.status(201).json({ data: payment });
  });

  router.post('/payments/:id/reverse', requireStaff, requirePermission('payments.manage'), (req, res) => {
    const schema = z.object({ reason: z.string().trim().min(5) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Reversal reason is required.');
    const db = store.get();
    const orig = db.payments.find((p) => p.id === req.params.id);
    if (!orig || orig.amount <= 0) return sendError(res, 404, 'NOT_FOUND', 'Original positive payment not found.');
    if (db.payments.some((p) => p.reversesPaymentId === orig.id)) {
      return sendError(res, 409, 'CONFLICT', 'This payment has already been reversed.');
    }

    const reversal = {
      id: store.nextId('pay'),
      reservationId: orig.reservationId,
      reservationRef: orig.reservationRef,
      opportunityId: orig.opportunityId,
      amount: -orig.amount,
      method: orig.method,
      reference: `REV-${orig.reference}`,
      receivedAt: new Date().toISOString(),
      recordedBy: req.staffUser!.fullName,
      reversesPaymentId: orig.id,
      reversalReason: parsed.data.reason,
      reconciledAt: null,
      reconciledBy: null,
      statementRef: null,
    };
    db.payments.unshift(reversal);
    const resRec = db.reservations.find((r) => r.id === orig.reservationId);
    if (resRec && resRec.mode !== 'A') resRec.status = 'awaiting_payment';

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'PAYMENT_REVERSED',
      entityType: 'payments',
      entityId: reversal.id,
      after: { reversesPaymentId: orig.id, amount: reversal.amount, reason: parsed.data.reason },
      requestId: req.requestId,
    });
    return res.status(201).json({ data: reversal });
  });

  router.post('/payments/:id/reconcile', requireStaff, requirePermission('payments.manage'), (req, res) => {
    const schema = z.object({ statementRef: z.string().trim().min(3) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Bank statement reference is required.');
    const pay = store.get().payments.find((p) => p.id === req.params.id);
    if (!pay) return sendError(res, 404, 'NOT_FOUND', 'Payment not found.');
    pay.reconciledAt = new Date().toISOString();
    pay.reconciledBy = req.staffUser!.fullName;
    pay.statementRef = parsed.data.statementRef;
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'PAYMENT_RECONCILED',
      entityType: 'payments',
      entityId: pay.id,
      after: { statementRef: pay.statementRef },
      requestId: req.requestId,
    });
    return res.json({ data: pay });
  });

  router.post('/refunds/preview', requireStaff, requirePermission('refunds.manage'), (req, res) => {
    const schema = z.object({
      reservationId: z.string().min(1),
      trigger: z.enum([
        'MIN_NOT_REACHED',
        'CANCELLED_BY_COMPANY',
        'CANCELLED_BY_OPERATOR',
        'PASSENGER_CANCELLED',
        'WEATHER',
        'AIRPORT_LIMITATION',
      ]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Reservation and trigger required.');
    const db = store.get();
    const r = db.reservations.find((x) => x.id === parsed.data.reservationId);
    if (!r) return sendError(res, 404, 'NOT_FOUND', 'Reservation not found.');
    const opp = db.opportunities.find((o) => o.id === r.opportunityId);
    const daysBefore = opp
      ? (new Date(opp.proposedDepartureAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      : 7;
    const bal = derivePaymentBalance(r);
    const preview = calculateRefundPreview({
      netPaid: Math.max(0, bal.netPaid - bal.refunded),
      trigger: parsed.data.trigger,
      daysBeforeDeparture: daysBefore,
    });
    return res.json({ data: preview });
  });

  router.post('/refunds/:id/approve', requireStaff, requirePermission('refunds.manage'), (req, res) => {
    const schema = z.object({
      amountApproved: z.number().nonnegative(),
      payoutReference: z.string().trim().min(3).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Approved amount required.');
    const db = store.get();
    const ref = db.refunds.find((r) => r.id === req.params.id);
    if (!ref) return sendError(res, 404, 'NOT_FOUND', 'Refund request not found.');
    const reservation = db.reservations.find((r) => r.id === ref.reservationId);
    if (!reservation) return sendError(res, 404, 'NOT_FOUND', 'Reservation not found.');
    const bal = derivePaymentBalance(reservation);
    const remainingNetPaid = Math.max(0, bal.netPaid - bal.refunded);

    // Refund cap guard (TC-13)
    if (parsed.data.amountApproved > remainingNetPaid) {
      return sendError(
        res,
        422,
        'BUSINESS_RULE_VIOLATION',
        `Approved refund (PKR ${parsed.data.amountApproved}) cannot exceed remaining net paid (PKR ${remainingNetPaid}).`,
      );
    }

    ref.amountApproved = parsed.data.amountApproved;
    ref.approvedBy = req.staffUser!.fullName;
    ref.status = parsed.data.payoutReference ? 'executed' : 'approved';
    if (parsed.data.payoutReference) {
      ref.payoutReference = parsed.data.payoutReference;
      ref.executedAt = new Date().toISOString();
    }

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: ref.status === 'executed' ? 'REFUND_EXECUTED' : 'REFUND_APPROVED',
      entityType: 'refunds',
      entityId: ref.id,
      after: { amountApproved: ref.amountApproved, payoutReference: ref.payoutReference },
      requestId: req.requestId,
    });
    return res.json({ data: ref });
  });

  // =========================================================================
  // 9. VERSIONED PASSENGER MANIFESTS (SCREEN 13 — TC-16, TC-17, TC-18)
  // =========================================================================

  router.get('/manifests', requireStaff, requirePermission('manifests.view'), (req, res) => {
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'MANIFESTS_VIEWED',
      entityType: 'manifests',
      entityId: 'list',
      requestId: req.requestId,
    });
    return res.json({
      data: store.get().manifests,
      canExport: hasPermission(req.staffUser!.role, 'manifests.export'),
    });
  });

  router.post(
    '/flight-opportunities/:id/manifests',
    requireStaff,
    requirePermission('manifests.manage'),
    (req, res) => {
      const db = store.get();
      const opp = db.opportunities.find((o) => o.id === req.params.id);
      if (!opp) return sendError(res, 404, 'NOT_FOUND', 'Flight opportunity not found.');

      const existing = db.manifests.filter((m) => m.opportunityId === opp.id);
      existing.forEach((m) => {
        if (m.status !== 'superseded') m.status = 'superseded';
      });
      const version = existing.length + 1;

      const fieldProfile = ['fullName', 'dob', 'sex', 'idType', 'cnic', 'phone'];
      const resList = db.reservations.filter(
        (r) => r.opportunityId === opp.id && ['confirmed', 'held', 'awaiting_payment'].includes(r.status),
      );

      const snapshotPassengers = resList.map((r) => {
        const pax = db.passengers.find((p) => p.id === r.passengerId);
        const issues: string[] = [];
        if (!pax?.dob) issues.push('Missing date of birth');
        if (!pax?.sex) issues.push('Missing sex');
        if (!pax?.cnicMasked) issues.push('Missing ID/CNIC number');
        return {
          passengerId: r.passengerId,
          fullName: pax?.fullName ?? r.passengerName,
          dob: pax?.dob ?? null,
          sex: pax?.sex ?? null,
          idType: pax?.idType ?? null,
          cnicMasked: pax?.cnicMasked ?? null,
          phoneMasked: pax?.phoneMasked ?? '***',
          leg: r.leg,
          validationIssues: issues,
        };
      });

      const contentSha256 = sha256Hex(JSON.stringify({ opportunityId: opp.id, version, snapshotPassengers }));
      const manifest = {
        id: store.nextId('man'),
        opportunityId: opp.id,
        opportunityRef: opp.reference,
        operatingAirline: opp.operatorName || 'Pending operating airline confirmation',
        version,
        status: 'draft' as const,
        fieldProfile,
        contentSha256,
        generatedBy: req.staffUser!.fullName,
        generatedAt: new Date().toISOString(),
        approvedBy: null,
        approvedAt: null,
        passengers: snapshotPassengers,
        submissions: [],
      };
      db.manifests.unshift(manifest);

      store.appendAudit({
        actorUserId: req.staffUser!.id,
        actorEmail: req.staffUser!.email,
        actorRole: req.staffUser!.role,
        actorIp: getClientIp(req),
        action: 'MANIFEST_GENERATED',
        entityType: 'manifests',
        entityId: manifest.id,
        after: { opportunityRef: opp.reference, version, passengerCount: snapshotPassengers.length, contentSha256 },
        requestId: req.requestId,
      });

      return res.status(201).json({ data: manifest });
    },
  );

  router.post('/manifests/:id/approve', requireStaff, requirePermission('manifests.manage'), (req, res) => {
    const man = store.get().manifests.find((m) => m.id === req.params.id);
    if (!man) return sendError(res, 404, 'NOT_FOUND', 'Manifest not found.');
    man.status = 'approved';
    man.approvedBy = req.staffUser!.fullName;
    man.approvedAt = new Date().toISOString();
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'MANIFEST_APPROVED',
      entityType: 'manifests',
      entityId: man.id,
      after: { version: man.version, contentSha256: man.contentSha256 },
      requestId: req.requestId,
    });
    return res.json({ data: man });
  });

  router.post('/manifests/:id/submissions', requireStaff, requirePermission('manifests.manage'), (req, res) => {
    const schema = z.object({
      recipientType: z.enum(['operator', 'airport', 'asf']),
      method: z.enum(['email', 'hand_delivery', 'portal']),
      acknowledgementRef: z.string().trim().min(2).max(120),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Recipient, method and acknowledgement ref required.');
    const man = store.get().manifests.find((m) => m.id === req.params.id);
    if (!man) return sendError(res, 404, 'NOT_FOUND', 'Manifest not found.');
    const sub = {
      id: store.nextId('msub'),
      recipientType: parsed.data.recipientType,
      method: parsed.data.method,
      submittedAt: new Date().toISOString(),
      submittedBy: req.staffUser!.fullName,
      acknowledgementRef: parsed.data.acknowledgementRef,
    };
    man.submissions.push(sub);
    man.status = 'submitted';
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'MANIFEST_SUBMITTED',
      entityType: 'manifests',
      entityId: man.id,
      after: sub,
      requestId: req.requestId,
    });
    return res.json({ data: man });
  });

  router.get('/manifests/:id/export', requireStaff, requirePermission('manifests.export'), (req, res) => {
    const man = store.get().manifests.find((m) => m.id === req.params.id);
    if (!man) return sendError(res, 404, 'NOT_FOUND', 'Manifest not found.');
    const watermark = `CONFIDENTIAL MANIFEST v${man.version} | Exported by ${req.staffUser!.email} at ${new Date().toISOString()} | SHA256:${man.contentSha256.slice(0, 12)} | Operated by ${man.operatingAirline}`;
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'MANIFEST_EXPORTED',
      entityType: 'manifests',
      entityId: man.id,
      after: { version: man.version, watermark },
      requestId: req.requestId,
    });
    return res.json({ data: { manifest: man, watermark } });
  });

  // =========================================================================
  // 10. GROUND TRANSPORTATION (SCREEN 14 — FR-GND, GC sees name & pickup only)
  // =========================================================================

  router.get('/ground', requireStaff, requirePermission('ground.view'), (_req, res) => {
    const db = store.get();
    return res.json({
      data: {
        pickupPoints: db.pickupPoints,
        vehicles: db.vehicles,
        drivers: db.drivers,
        transfers: db.transfers,
      },
    });
  });

  router.post('/transfers', requireStaff, requirePermission('ground.manage'), (req, res) => {
    const schema = z.object({
      opportunityId: z.string().min(1),
      direction: z.enum(['to_airport', 'from_airport']),
      pickupPointId: z.string().min(1),
      scheduledAt: z.string().min(8),
      vehicleId: z.string().nullable().optional(),
      driverId: z.string().nullable().optional(),
      costAmount: z.number().nonnegative().default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid transfer details.');
    const db = store.get();
    const opp = db.opportunities.find((o) => o.id === parsed.data.opportunityId);
    const pp = db.pickupPoints.find((p) => p.id === parsed.data.pickupPointId);
    if (!opp || !pp) return sendError(res, 404, 'NOT_FOUND', 'Opportunity or pickup point not found.');
    const veh = db.vehicles.find((v) => v.id === parsed.data.vehicleId) ?? null;
    const drv = db.drivers.find((d) => d.id === parsed.data.driverId) ?? null;
    const trf = {
      id: store.nextId('trf'),
      opportunityId: opp.id,
      opportunityRef: opp.reference,
      direction: parsed.data.direction,
      pickupPointId: pp.id,
      pickupPointName: pp.name,
      scheduledAt: parsed.data.scheduledAt,
      vehicleId: veh?.id ?? null,
      vehicleLabel: veh?.label ?? null,
      vehicleCapacity: veh?.capacity ?? 14,
      driverId: drv?.id ?? null,
      driverName: drv?.name ?? null,
      status: veh && drv ? ('assigned' as const) : ('planned' as const),
      costAmount: parsed.data.costAmount,
      passengers: [],
    };
    db.transfers.unshift(trf);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'GROUND_TRANSFER_CREATED',
      entityType: 'ground_transfers',
      entityId: trf.id,
      after: { pickupPoint: pp.name, opportunityRef: opp.reference },
      requestId: req.requestId,
    });
    return res.status(201).json({ data: trf });
  });

  router.patch('/transfers/:id/status', requireStaff, requirePermission('ground.manage'), (req, res) => {
    const schema = z.object({
      status: z.enum(['planned', 'assigned', 'notified', 'in_progress', 'completed', 'cancelled', 'delayed']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid transfer status.');
    const trf = store.get().transfers.find((t) => t.id === req.params.id);
    if (!trf) return sendError(res, 404, 'NOT_FOUND', 'Transfer not found.');
    trf.status = parsed.data.status;
    store.save();
    return res.json({ data: trf });
  });

  // =========================================================================
  // 11. SUPPORT TICKETS & NOTIFICATIONS (FR-COM)
  // =========================================================================

  router.get('/tickets', requireStaff, requirePermission('tickets.view'), (_req, res) => {
    const db = store.get();
    return res.json({ data: db.tickets, notifications: db.notifications });
  });

  router.post('/tickets/:id/reply', requireStaff, requirePermission('tickets.manage'), (req, res) => {
    const schema = z.object({
      body: z.string().trim().min(2).max(1500),
      status: z.enum(['open', 'in_progress', 'resolved', 'closed']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Reply body required.');
    const tkt = store.get().tickets.find((t) => t.id === req.params.id);
    if (!tkt) return sendError(res, 404, 'NOT_FOUND', 'Ticket not found.');
    tkt.messages.push({
      id: store.nextId('msg'),
      sender: 'staff',
      body: parsed.data.body,
      sentAt: new Date().toISOString(),
    });
    if (parsed.data.status) tkt.status = parsed.data.status;
    store.save();
    return res.json({ data: tkt });
  });

  // =========================================================================
  // 12. REPORTS & ANONYMISED DEMAND EVIDENCE PACK (SCREEN 15 — FR-REP)
  // =========================================================================

  router.get('/reports/overview', requireStaff, requirePermission('reports.view'), (_req, res) => {
    const db = store.get();
    const activeInterests = db.interests.filter((i) => i.status !== 'withdrawn');
    const byRoute = new Map<string, { total: number; verified: number; unverified: number }>();
    const bySegment = new Map<string, { total: number; verified: number }>();

    for (const i of activeInterests) {
      const r = byRoute.get(i.routeLabel) ?? { total: 0, verified: 0, unverified: 0 };
      r.total += i.travellerCount;
      if (i.status === 'verified' || i.status === 'converted') r.verified += i.travellerCount;
      else r.unverified += i.travellerCount;
      byRoute.set(i.routeLabel, r);

      const seg = bySegment.get(i.segment) ?? { total: 0, verified: 0 };
      seg.total += i.travellerCount;
      if (i.status === 'verified' || i.status === 'converted') seg.verified += i.travellerCount;
      bySegment.set(i.segment, seg);
    }

    return res.json({
      data: {
        asOf: new Date().toISOString(),
        basisNote:
          'Interest counts reflect stated non-binding traveller interest (UA-10). Verified and unverified entries are separated. Financial figures carry Estimate, Quoted, or Actual basis labels.',
        byRoute: Array.from(byRoute.entries()).map(([route, stats]) => ({ route, ...stats })),
        bySegment: Array.from(bySegment.entries()).map(([segment, stats]) => ({ segment, ...stats })),
        funnel: {
          interestsRegistered: activeInterests.length,
          interestsVerified: activeInterests.filter((i) => i.status === 'verified' || i.status === 'converted').length,
          passengersConverted: db.passengers.length,
          reservationsActive: db.reservations.filter((r) => r.status !== 'cancelled').length,
          flightsConfirmed: db.opportunities.filter((o) => o.status === 'confirmed' || o.status === 'completed').length,
        },
        inquiriesByStatus: db.inquiries.reduce<Record<string, number>>((acc, i) => {
          acc[i.status] = (acc[i.status] || 0) + 1;
          return acc;
        }, {}),
      },
    });
  });

  // Anonymised Demand Evidence Pack for Airlines, CAA, PAA & Government of Sindh (FR-REP-11)
  router.get('/reports/evidence-pack', requireStaff, requirePermission('reports.evidence_pack'), (req, res) => {
    const db = store.get();
    const active = db.interests.filter((i) => i.status !== 'withdrawn');
    const suppress = (count: number) => (count > 0 && count < 5 ? '<5 (suppressed for privacy)' : count);

    const routeTotals: Record<string, number> = {};
    const segmentTotals: Record<string, number> = {};
    for (const i of active) {
      routeTotals[i.routeLabel] = (routeTotals[i.routeLabel] || 0) + i.travellerCount;
      segmentTotals[i.segment] = (segmentTotals[i.segment] || 0) + i.travellerCount;
    }

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'EVIDENCE_PACK_GENERATED',
      entityType: 'reports',
      entityId: 'demand-evidence-pack',
      requestId: req.requestId,
    });

    return res.json({
      data: {
        title: 'Thar Air Access — Anonymised Tharparkar ↔ Karachi Air Travel Demand Evidence Pack',
        preparedFor: 'Licensed Airlines, Civil Aviation Authority (CAA), Pakistan Airports Authority (PAA) & Government of Sindh',
        legalEntity: db.settings.legalEntityName,
        asOf: new Date().toISOString(),
        privacyGuarantee:
          'Contains ZERO individual names, phone numbers, CNICs, or organization identifiers. Small cell counts (1–4) are suppressed per FR-REP-11.',
        disclaimer: db.settings.disclosureStrip,
        totals: {
          totalNonBindingRegistrations: active.length,
          totalStatedTravellers: active.reduce((s, i) => s + i.travellerCount, 0),
          verifiedStatedTravellers: active
            .filter((i) => i.status === 'verified' || i.status === 'converted')
            .reduce((s, i) => s + i.travellerCount, 0),
          institutionalInquiriesCount: db.inquiries.length,
          institutionalEstimatedSeats: db.inquiries.reduce((s, i) => s + i.paxEstimate, 0),
        },
        byRoute: Object.entries(routeTotals).map(([route, count]) => ({
          route,
          statedTravellers: suppress(count),
        })),
        bySegment: Object.entries(segmentTotals).map(([segment, count]) => ({
          segment,
          statedTravellers: suppress(count),
        })),
      },
    });
  });

  // =========================================================================
  // 13. USERS, ROLES, SETTINGS, CLEARANCES & APPEND-ONLY AUDIT LOGS (SCREENS 16, 17)
  // =========================================================================

  router.get('/users', requireStaff, requirePermission('users.manage'), (_req, res) => {
    return res.json({
      data: store.get().users.map(sanitizeUser),
      roleMatrix: ROLE_PERMISSIONS,
    });
  });

  router.post('/users', requireStaff, requirePermission('users.manage'), (req, res) => {
    const schema = z.object({
      email: z.string().trim().email(),
      fullName: z.string().trim().min(2).max(120),
      role: z.enum(['SA', 'CA', 'OM', 'CC', 'FM', 'GC', 'CS']),
      password: z.string().min(12, 'Password must be at least 12 characters (FR-AUTH-03).'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', parsed.error.issues[0]?.message || 'Invalid user data.');
    const db = store.get();
    if (db.users.some((u) => u.email.toLowerCase() === parsed.data.email.toLowerCase())) {
      return sendError(res, 409, 'DUPLICATE', 'A staff account with this email already exists.');
    }
    const newUser: InternalStaffUser = {
      id: store.nextId('usr'),
      email: parsed.data.email,
      fullName: parsed.data.fullName,
      role: parsed.data.role as RoleCode,
      status: 'active',
      mfaEnabled: parsed.data.role === 'SA' || parsed.data.role === 'FM',
      lastLoginAt: null,
      createdAt: new Date().toISOString(),
      passwordHash: hashPassword(parsed.data.password),
      failedAttempts: 0,
      lockedUntil: null,
    };
    db.users.push(newUser);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'STAFF_USER_CREATED',
      entityType: 'users',
      entityId: newUser.id,
      after: { email: newUser.email, role: newUser.role },
      requestId: req.requestId,
    });
    return res.status(201).json({ data: sanitizeUser(newUser) });
  });

  router.post('/users/:id/deactivate', requireStaff, requirePermission('users.manage'), (req, res) => {
    const db = store.get();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) return sendError(res, 404, 'NOT_FOUND', 'User not found.');
    if (user.id === req.staffUser!.id) {
      return sendError(res, 422, 'BUSINESS_RULE_VIOLATION', 'You cannot deactivate your own active account.');
    }
    user.status = 'deactivated';
    db.sessions.filter((s) => s.userId === user.id && !s.revokedAt).forEach((s) => {
      s.revokedAt = new Date().toISOString();
    });
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'STAFF_USER_DEACTIVATED',
      entityType: 'users',
      entityId: user.id,
      after: { status: 'deactivated', sessionsRevoked: true },
      requestId: req.requestId,
    });
    return res.json({ data: sanitizeUser(user) });
  });

  router.get('/settings', requireStaff, (_req, res) => {
    const db = store.get();
    return res.json({
      data: db.settings,
      clearances: db.clearances,
      canEditSettings: hasPermission(_req.staffUser!.role, 'settings.manage'),
    });
  });

  router.patch('/settings', requireStaff, requirePermission('settings.manage'), (req, res) => {
    const schema = z.object({
      legalEntityName: z.string().trim().min(3).max(200).optional(),
      companyRegistrationStatus: z.string().trim().min(3).max(240).optional(),
      whatsappNumber: z.string().trim().min(5).max(40).optional(),
      supportPhone: z.string().trim().min(5).max(40).optional(),
      supportEmail: z.string().trim().email().optional(),
      supportHours: z.string().trim().min(3).max(160).optional(),
      minLeadTimeDays: z.number().int().min(1).max(30).optional(),
      manifestDeadlineHours: z.number().int().min(12).max(168).optional(),
      modeCEnabled: z.boolean().optional(),
      paymentCollectionEnabled: z.boolean().optional(),
      publicSalesEnabled: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Invalid settings update.');

    const db = store.get();
    const d = parsed.data;

    // Enforce regulatory clearance prerequisite for regulated flags (FR-RES-02, BR-13, TC-11)
    if (d.modeCEnabled === true && !db.clearances.some((c) => c.scope === 'mode_c' && c.active)) {
      return sendError(
        res,
        422,
        'BUSINESS_RULE_VIOLATION',
        'Cannot enable Mode C without an active recorded regulatory clearance for scope "mode_c" (FR-RES-02).',
      );
    }
    if (
      d.paymentCollectionEnabled === true &&
      !db.clearances.some((c) => c.scope === 'payment_collection' && c.active)
    ) {
      return sendError(
        res,
        422,
        'BUSINESS_RULE_VIOLATION',
        'Cannot enable company payment collection without an active recorded regulatory clearance for scope "payment_collection" (FR-RES-02).',
      );
    }
    if (d.publicSalesEnabled === true && !db.clearances.some((c) => c.scope === 'public_sales' && c.active)) {
      return sendError(
        res,
        422,
        'BUSINESS_RULE_VIOLATION',
        'Cannot enable public ticket sales without an active recorded regulatory clearance for scope "public_sales" (BR-13).',
      );
    }

    const before = { ...db.settings };
    Object.assign(db.settings, d, {
      updatedBy: req.staffUser!.fullName,
      updatedAt: new Date().toISOString(),
    });

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'SYSTEM_SETTINGS_UPDATED',
      entityType: 'system_settings',
      entityId: 'global',
      before,
      after: { ...db.settings },
      requestId: req.requestId,
    });

    return res.json({ data: db.settings });
  });

  router.post('/clearances', requireStaff, requirePermission('clearances.manage'), (req, res) => {
    const schema = z.object({
      scope: z.enum(['mode_c', 'payment_collection', 'public_sales']),
      title: z.string().trim().min(5).max(160),
      issuer: z.string().trim().min(3).max(160),
      issuedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      referenceNumber: z.string().trim().min(3).max(80),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return sendError(res, 400, 'VALIDATION_FAILED', 'Complete all regulatory clearance fields.');
    const db = store.get();
    const rec = {
      id: store.nextId('clr'),
      scope: parsed.data.scope,
      title: parsed.data.title,
      issuer: parsed.data.issuer,
      issuedOn: parsed.data.issuedOn,
      referenceNumber: parsed.data.referenceNumber,
      active: true,
      recordedBy: req.staffUser!.fullName,
      recordedAt: new Date().toISOString(),
      revokedAt: null,
    };
    db.clearances.unshift(rec);
    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'REGULATORY_CLEARANCE_RECORDED',
      entityType: 'regulatory_clearances',
      entityId: rec.id,
      after: rec,
      requestId: req.requestId,
    });
    return res.status(201).json({ data: rec });
  });

  router.post('/clearances/:id/revoke', requireStaff, requirePermission('clearances.manage'), (req, res) => {
    const db = store.get();
    const clr = db.clearances.find((c) => c.id === req.params.id);
    if (!clr) return sendError(res, 404, 'NOT_FOUND', 'Clearance record not found.');
    clr.active = false;
    clr.revokedAt = new Date().toISOString();
    // Immediately turn off the corresponding regulated feature flag when revoked (TC-11)
    if (clr.scope === 'mode_c') db.settings.modeCEnabled = false;
    if (clr.scope === 'payment_collection') db.settings.paymentCollectionEnabled = false;
    if (clr.scope === 'public_sales') db.settings.publicSalesEnabled = false;

    store.appendAudit({
      actorUserId: req.staffUser!.id,
      actorEmail: req.staffUser!.email,
      actorRole: req.staffUser!.role,
      actorIp: getClientIp(req),
      action: 'REGULATORY_CLEARANCE_REVOKED',
      entityType: 'regulatory_clearances',
      entityId: clr.id,
      after: { scope: clr.scope, flagAutoDisabled: true },
      requestId: req.requestId,
    });
    return res.json({ data: clr, settings: db.settings });
  });

  // Append-only Audit Logs with Chain Integrity Check (FR-SEC-01, FR-SEC-02, TC-20)
  router.get('/audit-logs', requireStaff, requirePermission('audit.view'), (_req, res) => {
    const logs = store.get().auditLogs;
    let chainValid = true;
    for (let i = 1; i < logs.length; i++) {
      if (logs[i].prevHash !== logs[i - 1].rowHash) {
        chainValid = false;
        break;
      }
    }
    return res.json({
      data: [...logs].reverse(),
      chainValid,
      totalEntries: logs.length,
    });
  });

  return router;
}
