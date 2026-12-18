import React, { useState } from 'react';
import { ArrowLeft, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { apiRequest, ApiError, setCsrfToken } from '../../lib/api.ts';
import type { RoleCode, StaffUser } from '../../types/domain.ts';

interface AdminLoginProps {
  onSuccess: (user: StaffUser, permissions: string[]) => void;
  onBackToPublic: () => void;
}

const DEMO_ACCOUNTS: {
  role: RoleCode;
  label: string;
  email: string;
  scope: string;
}[] = [
  {
    role: 'CA',
    label: 'Company Admin',
    email: 'valasaict582@gmail.com',
    scope: 'Full business ops, inquiries, quotes, opportunities, reveal CNIC, audit view',
  },
  {
    role: 'SA',
    label: 'Super Admin',
    email: 'superadmin@tharairaccess.pk',
    scope: 'Users, RBAC, settings, regulatory clearances, audit logs (no passenger PII)',
  },
  {
    role: 'OM',
    label: 'Operations Manager',
    email: 'ops@tharairaccess.pk',
    scope: 'Opportunities, readiness checklist, manifests export, ground transport',
  },
  {
    role: 'CC',
    label: 'Charter Coordinator',
    email: 'charters@tharairaccess.pk',
    scope: 'Organizations, operators, inquiries, RFQs, quotation comparison',
  },
  {
    role: 'FM',
    label: 'Finance Manager',
    email: 'finance@tharairaccess.pk',
    scope: 'Cost lines, pricing approval, append-only payments, refunds, financial reports',
  },
  {
    role: 'GC',
    label: 'Ground Coordinator',
    email: 'ground@tharairaccess.pk',
    scope: 'Shuttle transfers (Mithi, Chachro, Nagarparkar, Airport) — no CNIC/payments',
  },
  {
    role: 'CS',
    label: 'Customer Support',
    email: 'support@tharairaccess.pk',
    scope: 'Interests call-back verification, duplicate resolution, support tickets',
  },
];

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, onBackToPublic }) => {
  const [email, setEmail] = useState('valasaict582@gmail.com');
  const [password, setPassword] = useState('TharAccess#2026');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{
        data: { user: StaffUser; permissions: string[]; csrfToken: string };
      }>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setCsrfToken(res.data.csrfToken);
      onSuccess(res.data.user, res.data.permissions);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(`${err.message}${err.requestId ? ` (Ref: ${err.requestId})` : ''}`);
      } else {
        setError('Unable to sign in. Please check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#0F172A] flex flex-col">
      <header className="bg-white border-b border-[#E7DFCF]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-[#0F294A] text-white flex items-center justify-center font-bold text-sm">
              TA
            </div>
            <div>
              <div className="font-bold text-sm text-[#0F294A] leading-tight">Thar Air Access</div>
              <div className="text-xs text-[#475569]">Staff Administrative Management Portal</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToPublic}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0F766E] hover:text-[#115E59] px-3 py-2 rounded-md border border-[#E7DFCF] bg-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to Public Website
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-5 bg-white border border-[#E7DFCF] rounded-lg p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0F766E] mb-2">
            <Lock className="w-4 h-4" />
            Staff Authentication Only
          </div>
          <h1 className="text-2xl font-bold text-[#0F294A] mb-2">Sign in to Admin Portal</h1>
          <p className="text-sm text-[#475569] mb-6 leading-relaxed">
            Administrative access is restricted to authorised staff accounts. There is no public self-registration. All actions are recorded in the append-only audit trail.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Staff Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 border border-[#CBD5E1] rounded-md text-sm bg-white"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 border border-[#CBD5E1] rounded-md text-sm bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#0F294A] hover:bg-[#1E3A5F] text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              {loading ? 'Signing in...' : 'Sign in to Portal'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#E7DFCF] text-xs text-[#475569] space-y-1.5">
            <div className="flex items-center gap-1.5 font-medium text-[#0F294A]">
              <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
              Server-Enforced RBAC &amp; Session Security
            </div>
            <p>
              Sessions use HttpOnly cookies with CSRF verification, 30-minute idle timeout, and role-based permission checks on every API endpoint.
            </p>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E7DFCF] rounded-lg p-6 sm:p-8 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-lg font-bold text-[#0F294A]">Role-Based Test Accounts</h2>
            <span className="text-xs font-mono-data text-[#475569] bg-[#F3EFE6] px-2.5 py-1 rounded">
              Password: TharAccess#2026
            </span>
          </div>
          <p className="text-sm text-[#475569] mb-5">
            Select any role below to fill its credentials and verify how permissions, sensitive field masking, and regulated feature gates behave on the server.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {DEMO_ACCOUNTS.map((acc) => {
              const selected = email.toLowerCase() === acc.email.toLowerCase();
              return (
                <button
                  key={acc.role}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('TharAccess#2026');
                    setError(null);
                  }}
                  className={`text-left p-3.5 rounded-md border transition-colors ${
                    selected
                      ? 'border-[#0F766E] bg-[#F0FDFA]'
                      : 'border-[#E7DFCF] bg-[#FAF8F4] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-semibold text-sm text-[#0F294A] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                      {acc.label}
                    </span>
                    <span className="text-xs font-mono-data font-semibold px-2 py-0.5 rounded bg-[#0F294A] text-white">
                      {acc.role}
                    </span>
                  </div>
                  <div className="text-xs font-mono-data text-[#334155] mb-1 truncate">{acc.email}</div>
                  <div className="text-xs text-[#475569] leading-snug">{acc.scope}</div>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
