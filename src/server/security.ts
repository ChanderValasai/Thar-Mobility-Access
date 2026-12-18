import crypto from 'crypto';
import type { RoleCode } from '../types/domain.ts';

// Derived application-level encryption and blind-index keys from environment or ephemeral runtime secret
const RUNTIME_SEED = process.env.SESSION_SECRET || 'thar-air-access-dev-ephemeral-key-do-not-use-in-prod';
const ENC_KEY = crypto.createHash('sha256').update(`enc:${RUNTIME_SEED}`).digest();
const HMAC_KEY = crypto.createHash('sha256').update(`hmac:${RUNTIME_SEED}`).digest();

export function encryptField(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', ENC_KEY, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${tag.toString('base64')}:${enc.toString('base64')}`;
}

export function decryptField(ciphertext: string): string {
  const [ivB64, tagB64, dataB64] = ciphertext.split(':');
  if (!ivB64 || !tagB64 || !dataB64) return '';
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const data = Buffer.from(dataB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', ENC_KEY, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

export function blindIndex(normalizedValue: string): string {
  return crypto.createHmac('sha256', HMAC_KEY).update(normalizedValue.trim().toLowerCase()).digest('hex');
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Normalizes Pakistani mobile phone numbers to E.164 (+923XXXXXXXXX).
 * Supports 03XX-XXXXXXX, +923XXXXXXXXX, 923XXXXXXXXX, 00923XXXXXXXXX.
 */
export function normalizePakistanPhone(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  let normalized = cleaned;
  if (normalized.startsWith('0092')) {
    normalized = '+92' + normalized.slice(4);
  } else if (normalized.startsWith('92') && normalized.length === 12) {
    normalized = '+' + normalized;
  } else if (normalized.startsWith('03') && normalized.length === 11) {
    normalized = '+92' + normalized.slice(1);
  }
  if (!/^\+923\d{9}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function maskPhone(e164: string): string {
  if (!e164 || e164.length < 6) return '***';
  const last4 = e164.slice(-4);
  return `${e164.slice(0, 4)}*** **${last4}`;
}

export function normalizeCnic(raw: string): string | null {
  const digits = raw.replace(/[\s\-]/g, '');
  if (!/^\d{13}$/.test(digits)) return null;
  return digits;
}

export function maskCnic(digits: string | null): string | null {
  if (!digits) return null;
  const clean = digits.replace(/\D/g, '');
  if (clean.length < 4) return '*****';
  return `*****-*******-${clean.slice(-4)}`;
}

// Role Permission Matrix strictly aligned with SDS Table 38
export type PermissionCode =
  | 'users.manage'
  | 'settings.manage'
  | 'clearances.manage'
  | 'audit.view'
  | 'organizations.view'
  | 'organizations.manage'
  | 'operators.view'
  | 'operators.manage'
  | 'operators.verify'
  | 'inquiries.view'
  | 'inquiries.manage'
  | 'quotations.view'
  | 'quotations.manage'
  | 'quotations.select'
  | 'opportunities.view'
  | 'opportunities.manage'
  | 'opportunities.confirm'
  | 'interests.view'
  | 'interests.manage'
  | 'interests.erase'
  | 'passengers.view'
  | 'passengers.manage'
  | 'sensitive.reveal'
  | 'groups.view'
  | 'groups.manage'
  | 'reservations.view'
  | 'reservations.manage'
  | 'payments.view'
  | 'payments.manage'
  | 'refunds.manage'
  | 'manifests.view'
  | 'manifests.manage'
  | 'manifests.export'
  | 'ground.view'
  | 'ground.manage'
  | 'tickets.view'
  | 'tickets.manage'
  | 'reports.view'
  | 'reports.evidence_pack';

export const ROLE_PERMISSIONS: Record<RoleCode, PermissionCode[]> = {
  SA: [
    'users.manage',
    'settings.manage',
    'clearances.manage',
    'audit.view',
    'organizations.view',
    'operators.view',
    'inquiries.view',
    'quotations.view',
    'opportunities.view',
    'interests.view',
    'groups.view',
    'reservations.view',
    'ground.view',
    'tickets.view',
    'reports.view',
  ],
  CA: [
    'audit.view',
    'organizations.view',
    'organizations.manage',
    'operators.view',
    'operators.manage',
    'operators.verify',
    'inquiries.view',
    'inquiries.manage',
    'quotations.view',
    'quotations.manage',
    'quotations.select',
    'opportunities.view',
    'opportunities.manage',
    'opportunities.confirm',
    'interests.view',
    'interests.manage',
    'interests.erase',
    'passengers.view',
    'passengers.manage',
    'sensitive.reveal',
    'groups.view',
    'groups.manage',
    'reservations.view',
    'reservations.manage',
    'payments.view',
    'manifests.view',
    'ground.view',
    'tickets.view',
    'tickets.manage',
    'reports.view',
    'reports.evidence_pack',
  ],
  OM: [
    'organizations.view',
    'operators.view',
    'operators.verify',
    'inquiries.view',
    'quotations.view',
    'quotations.select',
    'opportunities.view',
    'opportunities.manage',
    'opportunities.confirm',
    'interests.view',
    'passengers.view',
    'passengers.manage',
    'sensitive.reveal',
    'groups.view',
    'groups.manage',
    'reservations.view',
    'reservations.manage',
    'manifests.view',
    'manifests.manage',
    'manifests.export',
    'ground.view',
    'ground.manage',
    'tickets.view',
    'reports.view',
  ],
  CC: [
    'organizations.view',
    'organizations.manage',
    'operators.view',
    'operators.manage',
    'inquiries.view',
    'inquiries.manage',
    'quotations.view',
    'quotations.manage',
    'opportunities.view',
    'opportunities.manage',
    'interests.view',
    'passengers.view',
    'groups.view',
    'groups.manage',
    'reservations.view',
    'reservations.manage',
    'reports.view',
  ],
  FM: [
    'organizations.view',
    'operators.view',
    'quotations.view',
    'opportunities.view',
    'passengers.view',
    'groups.view',
    'reservations.view',
    'payments.view',
    'payments.manage',
    'refunds.manage',
    'ground.view',
    'reports.view',
  ],
  GC: [
    'opportunities.view',
    'ground.view',
    'ground.manage',
  ],
  CS: [
    'organizations.view',
    'inquiries.view',
    'interests.view',
    'interests.manage',
    'passengers.view',
    'reservations.view',
    'tickets.view',
    'tickets.manage',
  ],
};

export function hasPermission(role: RoleCode, permission: PermissionCode): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const ROLE_LABELS: Record<RoleCode, string> = {
  SA: 'Super Administrator',
  CA: 'Company Administrator',
  OM: 'Operations Manager',
  CC: 'Charter Coordinator',
  FM: 'Finance Manager',
  GC: 'Ground Coordinator',
  CS: 'Customer Support',
};

// Lightweight in-memory sliding window rate limiter (SDS §6.1)
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(bucketKey: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(bucketKey) ?? []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    rateBuckets.set(bucketKey, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  rateBuckets.set(bucketKey, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}
