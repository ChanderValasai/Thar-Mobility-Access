import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Building2,
  Bus,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Plane,
  Scale,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, setCsrfToken } from '../../lib/api.ts';
import type { StaffUser } from '../../types/domain.ts';
import { AdminLogin } from './AdminLogin.tsx';
import {
  DashboardView,
  InquiriesView,
  OperatorsView,
  OpportunitiesView,
  OrganizationsView,
  QuotationsView,
} from './AdminCoreModules.tsx';
import {
  GovernanceAuditView,
  GroundView,
  ManifestsView,
  PassengersGroupsView,
  ReportsView,
  ReservationsFinanceView,
  SupportCommsView,
} from './AdminOpsModules.tsx';

interface AdminPortalProps {
  onBackToPublic: () => void;
}

type AdminSection =
  | 'dashboard'
  | 'inquiries'
  | 'organizations'
  | 'operators'
  | 'quotations'
  | 'opportunities'
  | 'passengers'
  | 'reservations'
  | 'manifests'
  | 'ground'
  | 'support'
  | 'reports'
  | 'governance';

export const AdminPortal: React.FC<AdminPortalProps> = ({ onBackToPublic }) => {
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<StaffUser | null>(null);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    apiRequest<{ data: { user: StaffUser; permissions: string[]; csrfToken: string } }>('/auth/me')
      .then((res) => {
        setUser(res.data.user);
        setPermissions(res.data.permissions);
        setCsrfToken(res.data.csrfToken);
      })
      .catch(() => {
        setUser(null);
        setPermissions([]);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const has = (perm: string) => permissions.includes(perm);

  const handleLogout = async () => {
    await apiRequest('/auth/logout', { method: 'POST', body: {} }).catch(() => {});
    setCsrfToken(null);
    setUser(null);
    setPermissions([]);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center text-sm text-[#475569]">
        Verifying staff session...
      </div>
    );
  }

  if (!user) {
    return (
      <AdminLogin
        onSuccess={(u, perms) => {
          setUser(u);
          setPermissions(perms);
          setSection('dashboard');
        }}
        onBackToPublic={onBackToPublic}
      />
    );
  }

  const navItems: {
    id: AdminSection;
    label: string;
    icon: React.FC<{ className?: string }>;
    visible: boolean;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, visible: true },
    { id: 'inquiries', label: 'Charter Inquiries', icon: ClipboardList, visible: has('inquiries.view') },
    { id: 'organizations', label: 'Institutional Clients', icon: Building2, visible: has('organizations.view') },
    { id: 'operators', label: 'Operators & Airport', icon: Plane, visible: has('operators.view') },
    { id: 'quotations', label: 'Quotations & Compare', icon: Scale, visible: has('quotations.view') },
    { id: 'opportunities', label: 'Flight Opportunities', icon: Plane, visible: has('opportunities.view') },
    {
      id: 'passengers',
      label: 'Interests & Passengers',
      icon: Users,
      visible: has('interests.view') || has('passengers.view') || has('groups.view'),
    },
    {
      id: 'reservations',
      label: 'Reservations & Finance',
      icon: CreditCard,
      visible: has('reservations.view') || has('payments.view'),
    },
    { id: 'manifests', label: 'Manifests (72h)', icon: FileCheck, visible: has('manifests.view') },
    { id: 'ground', label: 'Ground Shuttles', icon: Bus, visible: has('ground.view') },
    { id: 'support', label: 'Support & Comms', icon: MessageSquare, visible: has('tickets.view') },
    { id: 'reports', label: 'Demand Reports', icon: BarChart3, visible: has('reports.view') },
    {
      id: 'governance',
      label: 'Governance & Audit',
      icon: Shield,
      visible: true,
    },
  ];

  const visibleNav = navItems.filter((n) => n.visible);

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#0F172A] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-[#0F294A] text-white border-b border-[#1E3A5F] px-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation"
            className="lg:hidden p-2 rounded hover:bg-[#1E3A5F]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="w-8 h-8 rounded bg-[#0F766E] flex items-center justify-center font-bold text-sm">
            TA
          </div>
          <div className="leading-tight">
            <div className="font-bold text-sm">Thar Air Access — Admin Portal</div>
            <div className="text-[11px] text-[#CBD5E1] hidden sm:block">
              Charter Facilitation Operations · Not an Airline
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="text-right hidden md:block">
            <div className="text-xs font-semibold">{user.fullName}</div>
            <div className="text-[11px] text-[#CBD5E1] font-mono-data">
              Role: {user.role} · {user.email}
            </div>
          </div>
          <span className="md:hidden px-2 py-0.5 rounded bg-[#0F766E] text-xs font-mono-data font-bold">
            {user.role}
          </span>
          <button
            type="button"
            onClick={onBackToPublic}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-[#1E3A5F] hover:bg-[#2A4C7A] text-white"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Public Site</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-[#475569] hover:bg-[#1E3A5F] text-white"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 bg-white border-r border-[#E7DFCF] flex-col p-3 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-semibold transition-colors text-left ${
                  active
                    ? 'bg-[#0F294A] text-white'
                    : 'text-[#334155] hover:bg-[#FAF8F4] hover:text-[#0F294A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <div className="mt-auto pt-4 border-t border-[#E7DFCF] px-2 text-[11px] text-[#64748B] leading-relaxed">
            Signed in as <strong className="text-[#0F294A]">{user.role}</strong>. Navigation reflects your RBAC scope; all API endpoints independently enforce permissions server-side.
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden bg-black/40" onClick={() => setMobileMenuOpen(false)}>
            <div
              className="w-72 max-w-[85vw] h-full bg-white p-4 space-y-1 overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="font-bold text-sm text-[#0F294A] pb-3 border-b border-[#E7DFCF]">
                Portal Navigation ({user.role})
              </div>
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium text-left ${
                      active ? 'bg-[#0F294A] text-white' : 'text-[#334155]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 overflow-y-auto">
          <div className="max-w-6xl mx-auto">
            {section === 'dashboard' && (
              <DashboardView onNavigate={(tab) => setSection(tab as AdminSection)} />
            )}
            {section === 'inquiries' && (
              <InquiriesView
                canManage={has('inquiries.manage')}
                onConverted={() => setSection('quotations')}
              />
            )}
            {section === 'organizations' && (
              <OrganizationsView canManage={has('organizations.manage')} />
            )}
            {section === 'operators' && (
              <OperatorsView
                canManage={has('operators.manage')}
                canVerify={has('operators.verify')}
              />
            )}
            {section === 'quotations' && (
              <QuotationsView
                canManage={has('quotations.manage')}
                canSelect={has('quotations.select')}
              />
            )}
            {section === 'opportunities' && (
              <OpportunitiesView
                canManage={has('opportunities.manage')}
                canConfirm={has('opportunities.confirm')}
                canApprovePricing={['FM', 'CA'].includes(user.role)}
              />
            )}
            {section === 'passengers' && (
              <PassengersGroupsView
                canViewInterests={has('interests.view')}
                canManageInterests={has('interests.manage')}
                canViewPassengers={has('passengers.view')}
                canManagePassengers={has('passengers.manage')}
                canViewGroups={has('groups.view')}
                canManageGroups={has('groups.manage')}
              />
            )}
            {section === 'reservations' && (
              <ReservationsFinanceView
                canManageReservations={has('reservations.manage')}
                canViewPayments={has('payments.view')}
                canManagePayments={has('payments.manage')}
              />
            )}
            {section === 'manifests' && (
              <ManifestsView canManage={has('manifests.manage')} />
            )}
            {section === 'ground' && (
              <GroundView canManage={has('ground.manage')} />
            )}
            {section === 'support' && (
              <SupportCommsView canManage={has('tickets.manage')} />
            )}
            {section === 'reports' && (
              <ReportsView canGenerateEvidencePack={has('reports.evidence_pack')} />
            )}
            {section === 'governance' && (
              <GovernanceAuditView
                canManageUsers={has('users.manage')}
                canViewAudit={has('audit.view')}
              />
            )}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (top 5 accessible areas per SDS §9.4) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E7DFCF] grid grid-cols-5 h-16">
        {visibleNav.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                active ? 'text-[#0F766E]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[68px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
