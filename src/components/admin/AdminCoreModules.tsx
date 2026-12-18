import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileCheck2,
  Info,
  Plane,
  Plus,
  RefreshCw,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiRequest, ApiError, formatDateTimePKT, formatPKR } from '../../lib/api.ts';
import type {
  AirportRecord,
  CharterInquiryRecord,
  CharterRequestRecord,
  CostBasis,
  FlightOpportunityRecord,
  OperatorQuotationRecord,
  OperatorRecord,
  OpportunityStatus,
  OrganizationCategory,
  OrganizationRecord,
  ReadinessCheckCode,
} from '../../types/domain.ts';

export const StatusBadge: React.FC<{ status: string; kind?: 'flight' | 'basis' | 'default' }> = ({
  status,
  kind = 'default',
}) => {
  const s = status.toLowerCase();
  if (kind === 'basis') {
    if (s === 'estimate') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border border-dashed border-[#B45309] text-[#92400E] bg-[#FFFBEB]">
          Estimate
        </span>
      );
    }
    if (s === 'quoted') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border border-[#0F766E] text-[#0F766E] bg-[#F0FDFA]">
          Quoted
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-[#0F294A] text-white">
        Actual
      </span>
    );
  }

  if (kind === 'flight') {
    if (s === 'confirmed') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-[#15803D] text-white">
          <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
        </span>
      );
    }
    if (s === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-[#F3F4F6] text-[#991B1B] border border-[#FCA5A5] line-through">
          <XCircle className="w-3.5 h-3.5" /> Cancelled
        </span>
      );
    }
    if (s === 'completed') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold bg-[#475569] text-white">
          Completed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-semibold border border-[#0F294A] text-[#0F294A] bg-white">
        <Info className="w-3.5 h-3.5" /> {status.replace(/_/g, ' ')}
      </span>
    );
  }

  const positive = ['active', 'approved', 'approved_for_quotation', 'approved_for_quoting', 'verified', 'selected', 'passed', 'paid', 'confirmed', 'executed', 'resolved', 'submitted'];
  const warn = ['new', 'under_review', 'pending', 'prospect', 'approached', 'responded', 'information_requested', 'awaiting_payment', 'awaiting_confirmation', 'requested', 'open', 'in_progress', 'delayed', 'waived', 'draft'];
  const danger = ['rejected', 'suspended', 'do_not_use', 'blocked', 'failed', 'expired', 'cancelled', 'withdrawn'];

  const cls = positive.includes(s)
    ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
    : danger.includes(s)
      ? 'bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]'
      : warn.includes(s)
        ? 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
        : 'bg-[#F1F5F9] text-[#334155] border-[#CBD5E1]';

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border capitalize ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
};

// ============================================================================
// 1. DASHBOARD OVERVIEW
// ============================================================================
export const DashboardView: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const [data, setData] = useState<{
    asOf: string;
    kpis: Record<string, number>;
    demandBySegment: { segment: string; pax: number }[];
    demandByRoute: { route: string; pax: number }[];
    opportunitiesSummary: {
      id: string;
      reference: string;
      routeLabel: string;
      status: string;
      proposedDepartureAt: string;
      capacity: number;
      reservationMode: string;
      operatorName: string | null;
    }[];
    complianceStatus: {
      modeCEnabled: boolean;
      paymentCollectionEnabled: boolean;
      publicSalesEnabled: boolean;
      activeClearances: number;
      islamkotHoursConfirmed: boolean;
    };
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      const res = await apiRequest<{ data: typeof data }>('/dashboard');
      setData(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (error) {
    return <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-sm text-[#991B1B]">{error}</div>;
  }
  if (!data) {
    return <div className="p-8 text-sm text-[#475569]">Loading operational dashboard...</div>;
  }

  const maxRoutePax = Math.max(1, ...data.demandByRoute.map((r) => r.pax));
  const maxSegPax = Math.max(1, ...data.demandBySegment.map((s) => s.pax));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Operational Dashboard</h1>
          <p className="text-sm text-[#475569]">
            Live charter facilitation overview · Data as of {formatDateTimePKT(data.asOf)}
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-white border border-[#E7DFCF] rounded-md hover:bg-[#FAF8F4]"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Regulatory & Airport Readiness Safeguard Strip */}
      <div className="bg-[#FFFBEB] border border-[#FDE68A] rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <div className="text-sm">
            <div className="font-semibold text-[#92400E]">Pilot Governance &amp; Safeguard Status</div>
            <div className="text-[#78350F] mt-0.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
              <span>Mode C: <strong>{data.complianceStatus.modeCEnabled ? 'ON' : 'OFF (Default)'}</strong></span>
              <span>Company Payment Collection: <strong>{data.complianceStatus.paymentCollectionEnabled ? 'ON' : 'OFF (Default)'}</strong></span>
              <span>Public Ticket Sales: <strong>{data.complianceStatus.publicSalesEnabled ? 'ON' : 'OFF (Red Line)'}</strong></span>
              <span>Islamkot (OPIS) Airport Hours: <strong>{data.complianceStatus.islamkotHoursConfirmed ? 'Confirmed' : 'Unconfirmed (UA-06)'}</strong></span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('governance')}
          className="text-xs font-semibold text-[#0F294A] underline hover:text-[#0F766E]"
        >
          Manage Clearances &amp; Flags
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'New / Review Inquiries',
            value: data.kpis.newInquiries,
            sub: `${data.kpis.totalInquiries} total institutional inquiries`,
            tab: 'inquiries',
          },
          {
            label: 'Stated Interest Travellers',
            value: data.kpis.totalInterestPax,
            sub: `${data.kpis.verifiedInterestPax} verified · ${data.kpis.duplicateFlagsOpen} dup flag(s)`,
            tab: 'passengers',
          },
          {
            label: 'Active Opportunities',
            value: data.kpis.activeOpportunities,
            sub: `${data.kpis.confirmedOpportunities} confirmed charter(s)`,
            tab: 'opportunities',
          },
          {
            label: 'Open Support & Refunds',
            value: data.kpis.openTickets + data.kpis.pendingRefunds,
            sub: `${data.kpis.openTickets} open ticket(s) · ${data.kpis.pendingRefunds} refund(s)`,
            tab: 'support',
          },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => onNavigate(card.tab)}
            className="text-left bg-white border border-[#E7DFCF] rounded-lg p-5 hover:border-[#0F766E] transition-colors"
          >
            <div className="text-xs font-semibold uppercase tracking-wide text-[#475569]">{card.label}</div>
            <div className="text-3xl font-bold text-[#0F294A] tabular-nums mt-2">{card.value}</div>
            <div className="text-xs text-[#64748B] mt-1">{card.sub}</div>
          </button>
        ))}
      </div>

      {/* Two-Column Analytics & Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-[#E7DFCF] rounded-lg p-5">
          <h2 className="text-base font-bold text-[#0F294A] mb-1">Stated Passenger Demand by Route</h2>
          <p className="text-xs text-[#64748B] mb-4">Non-binding interest registrations (UA-10; not confirmed reservations)</p>
          <div className="space-y-3">
            {data.demandByRoute.length === 0 ? (
              <p className="text-sm text-[#64748B]">No interest registrations recorded yet.</p>
            ) : (
              data.demandByRoute.map((item) => (
                <div key={item.route}>
                  <div className="flex justify-between text-xs font-medium text-[#0F172A] mb-1">
                    <span>{item.route}</span>
                    <span className="tabular-nums font-semibold">{item.pax} pax</span>
                  </div>
                  <div className="h-2.5 bg-[#F3EFE6] rounded overflow-hidden">
                    <div
                      className="h-full bg-[#0F766E]"
                      style={{ width: `${Math.max(6, Math.round((item.pax / maxRoutePax) * 100))}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>

          <h3 className="text-sm font-bold text-[#0F294A] mt-6 mb-3">Demand by Working Segment</h3>
          <div className="space-y-2.5">
            {data.demandBySegment.map((seg) => (
              <div key={seg.segment}>
                <div className="flex justify-between text-xs text-[#334155] mb-1">
                  <span className="capitalize">{seg.segment.replace(/_/g, ' ')}</span>
                  <span className="tabular-nums font-semibold">{seg.pax} pax</span>
                </div>
                <div className="h-2 bg-[#F3EFE6] rounded overflow-hidden">
                  <div
                    className="h-full bg-[#0F294A]"
                    style={{ width: `${Math.max(6, Math.round((seg.pax / maxSegPax) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E7DFCF] rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-[#0F294A]">Internal Flight Opportunities</h2>
              <p className="text-xs text-[#64748B]">Internal planning objects — never published as a fixed timetable</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('opportunities')}
              className="text-xs font-semibold text-[#0F766E] hover:underline"
            >
              Open All
            </button>
          </div>
          <div className="space-y-3">
            {data.opportunitiesSummary.length === 0 ? (
              <p className="text-sm text-[#64748B]">No flight opportunities created yet.</p>
            ) : (
              data.opportunitiesSummary.map((o) => (
                <div
                  key={o.id}
                  className="p-3.5 rounded-md border border-[#E7DFCF] bg-[#FAF8F4] flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-data text-xs font-bold text-[#0F294A]">{o.reference}</span>
                      <StatusBadge status={o.status} kind="flight" />
                      {o.status !== 'confirmed' && o.status !== 'completed' && (
                        <span className="text-[11px] font-medium text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-1.5 py-0.5 rounded">
                          Not a schedule
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-medium text-[#0F172A] mt-1">{o.routeLabel}</div>
                    <div className="text-xs text-[#475569] mt-0.5">
                      Mode {o.reservationMode} · {o.capacity} seats · Operator: {o.operatorName ?? 'Unselected'}
                    </div>
                  </div>
                  <div className="text-right text-xs text-[#475569]">
                    <div>Proposed Departure</div>
                    <div className="font-medium text-[#0F172A]">{formatDateTimePKT(o.proposedDepartureAt)}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. CHARTER INQUIRIES QUEUE
// ============================================================================
export const InquiriesView: React.FC<{ canManage: boolean; onConverted: () => void }> = ({
  canManage,
  onConverted,
}) => {
  const [inquiries, setInquiries] = useState<CharterInquiryRecord[]>([]);
  const [filter, setFilter] = useState<string>('all');
  const [selected, setSelected] = useState<CharterInquiryRecord | null>(null);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    try {
      const res = await apiRequest<{ data: CharterInquiryRecord[] }>('/charter-inquiries');
      setInquiries(res.data);
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to load inquiries.' });
    }
  };

  useEffect(() => {
    load();
  }, []);

  const decide = async (
    id: string,
    decision: 'under_review' | 'information_requested' | 'approved_for_quotation' | 'rejected' | 'closed',
  ) => {
    setFeedback(null);
    try {
      await apiRequest(`/charter-inquiries/${id}/decision`, {
        method: 'POST',
        body: { decision, reason },
      });
      setReason('');
      setSelected(null);
      setFeedback({ type: 'ok', text: `Inquiry status updated to ${decision.replace(/_/g, ' ')}.` });
      await load();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Decision failed.' });
    }
  };

  const convertToRequest = async (inq: CharterInquiryRecord) => {
    setFeedback(null);
    try {
      const res = await apiRequest<{ data: CharterRequestRecord }>('/charter-requests', {
        method: 'POST',
        body: {
          inquiryIds: [inq.id],
          routeId: 'rt_round_trip',
          windowFrom: inq.dateFrom,
          windowTo: inq.dateTo,
          paxEstimate: inq.paxEstimate,
          requirements: `${inq.organizationName} (${inq.paxCategory}) — ${inq.baggageNotes}. ${inq.additionalInfo}`.slice(
            0,
            780,
          ),
        },
      });
      setFeedback({
        type: 'ok',
        text: `Created Charter Request ${res.data.reference}. You can now send RFQs to operators in the Quotations module.`,
      });
      await load();
      onConverted();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Conversion failed.' });
    }
  };

  const filtered = filter === 'all' ? inquiries : inquiries.filter((i) => i.status === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Institutional Charter Inquiries</h1>
          <p className="text-sm text-[#475569]">Review submissions, record written decisions, and convert approved inquiries into Operator Charter Requests.</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="min-h-[40px] px-3 py-1.5 bg-white border border-[#CBD5E1] rounded-md text-sm"
        >
          <option value="all">All Statuses ({inquiries.length})</option>
          <option value="new">New</option>
          <option value="under_review">Under Review</option>
          <option value="information_requested">Information Requested</option>
          <option value="approved_for_quotation">Approved for Quotation</option>
          <option value="converted">Converted</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-md text-sm border ${
            feedback.type === 'ok'
              ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="bg-white border border-[#E7DFCF] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#FAF8F4] border-b border-[#E7DFCF] text-xs uppercase text-[#475569]">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Organisation &amp; Contact</th>
                <th className="px-4 py-3">Route &amp; Window</th>
                <th className="px-4 py-3">Est. Pax</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DFCF]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[#64748B]">
                    No charter inquiries match the selected filter.
                  </td>
                </tr>
              ) : (
                filtered.map((inq) => (
                  <tr key={inq.id} className="hover:bg-[#FAF8F4]">
                    <td className="px-4 py-3 font-mono-data text-xs font-semibold text-[#0F294A]">
                      {inq.reference}
                      <div className="text-[11px] font-sans font-normal text-[#64748B] mt-0.5">
                        {inq.source.replace(/_/g, ' ')}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#0F172A]">{inq.organizationName}</div>
                      <div className="text-xs text-[#475569]">
                        {inq.contactName} ({inq.contactDesignation}) · {inq.contactPhoneMasked}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">
                        {inq.originText} → {inq.destinationText}
                      </div>
                      <div className="text-xs text-[#475569]">
                        {inq.dateFrom} to {inq.dateTo} ({inq.tripType.replace('_', ' ')})
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-semibold">{inq.paxEstimate}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={inq.status} />
                      {inq.decisionReason && (
                        <div className="text-xs text-[#64748B] mt-1 max-w-[200px] truncate" title={inq.decisionReason}>
                          {inq.decisionReason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      {canManage && inq.status !== 'converted' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(inq);
                            setReason(inq.decisionReason ?? '');
                          }}
                          className="px-2.5 py-1.5 text-xs font-semibold rounded border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC]"
                        >
                          Review
                        </button>
                      )}
                      {canManage && inq.status === 'approved_for_quotation' && (
                        <button
                          type="button"
                          onClick={() => convertToRequest(inq)}
                          className="px-2.5 py-1.5 text-xs font-semibold rounded bg-[#0F766E] text-white hover:bg-[#115E59]"
                        >
                          Convert to RFQ
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="bg-white border-2 border-[#0F294A] rounded-lg p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-[#0F294A]">
                Review Inquiry {selected.reference} — {selected.organizationName}
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                {selected.paxEstimate} est. passengers ({selected.paxCategory}) · Baggage: {selected.baggageNotes} · Assistance: {selected.assistanceNotes}
              </p>
              {selected.additionalInfo && (
                <p className="text-sm text-[#334155] mt-2 bg-[#FAF8F4] p-3 rounded border border-[#E7DFCF]">
                  {selected.additionalInfo}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-xs font-semibold text-[#475569] hover:text-[#0F172A]"
            >
              Close
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1">
              Decision Note / Reason (mandatory for Rejection, min 5 characters)
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Document operational feasibility, missing details, or rejection reason..."
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => decide(selected.id, 'approved_for_quotation')}
              className="px-3.5 py-2 text-xs font-semibold rounded bg-[#15803D] text-white hover:bg-[#166534]"
            >
              Approve for Quotation
            </button>
            <button
              type="button"
              onClick={() => decide(selected.id, 'information_requested')}
              className="px-3.5 py-2 text-xs font-semibold rounded bg-[#B45309] text-white hover:bg-[#92400E]"
            >
              Request More Info
            </button>
            <button
              type="button"
              onClick={() => decide(selected.id, 'under_review')}
              className="px-3.5 py-2 text-xs font-semibold rounded border border-[#CBD5E1] bg-white"
            >
              Mark Under Review
            </button>
            <button
              type="button"
              onClick={() => decide(selected.id, 'rejected')}
              className="px-3.5 py-2 text-xs font-semibold rounded bg-[#B91C1C] text-white hover:bg-[#991B1B]"
            >
              Reject Inquiry
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. INSTITUTIONAL CLIENTS (ORGANIZATIONS)
// ============================================================================
export const OrganizationsView: React.FC<{ canManage: boolean }> = ({ canManage }) => {
  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    category: 'energy_company' as OrganizationCategory,
    ntn: '',
    city: 'Islamkot / Tharparkar',
    address: '',
    travelNotes: '',
    contactName: '',
    contactDesignation: '',
    contactEmail: '',
    contactPhone: '',
  });

  const load = async () => {
    const res = await apiRequest<{ data: OrganizationRecord[] }>('/organizations');
    setOrgs(res.data);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiRequest<{ data: OrganizationRecord; warning: string | null }>('/organizations', {
        method: 'POST',
        body: { ...form, ntn: form.ntn || null },
      });
      setShowAdd(false);
      setForm({
        name: '',
        category: 'energy_company',
        ntn: '',
        city: 'Islamkot / Tharparkar',
        address: '',
        travelNotes: '',
        contactName: '',
        contactDesignation: '',
        contactEmail: '',
        contactPhone: '',
      });
      setMsg(res.warning ? `Created with warning: ${res.warning}` : `Organisation "${res.data.name}" registered.`);
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to create organisation.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Institutional Clients</h1>
          <p className="text-sm text-[#475569]">Energy companies, NGOs, hospitals, educational institutions, and community associations.</p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-md bg-[#0F294A] text-white"
          >
            <Plus className="w-4 h-4" /> Register Organisation
          </button>
        )}
      </div>

      {msg && (
        <div className="p-3.5 rounded-md bg-[#F0FDFA] border border-[#99F6E4] text-sm text-[#115E59]">{msg}</div>
      )}

      {showAdd && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E7DFCF] rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2 font-bold text-[#0F294A]">New Institutional Client</div>
          <input
            required
            placeholder="Organisation Name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value as OrganizationCategory })}
            className="min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm bg-white"
          >
            <option value="energy_company">Energy / Project Company</option>
            <option value="ngo_development">NGO / Development Organisation</option>
            <option value="hospital_health">Hospital / Health Provider</option>
            <option value="educational">Educational Institution</option>
            <option value="corporate">Corporate Organisation</option>
            <option value="government">Government Body</option>
            <option value="community_association">Community Association</option>
            <option value="other">Other</option>
          </select>
          <input
            required
            placeholder="City *"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <input
            placeholder="NTN (Optional)"
            value={form.ntn}
            onChange={(e) => setForm({ ...form, ntn: e.target.value })}
            className="min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <input
            required
            placeholder="Primary Contact Name *"
            value={form.contactName}
            onChange={(e) => setForm({ ...form, contactName: e.target.value })}
            className="min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <input
            placeholder="Contact Designation"
            value={form.contactDesignation}
            onChange={(e) => setForm({ ...form, contactDesignation: e.target.value })}
            className="min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <input
            required
            type="email"
            placeholder="Contact Email *"
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            className="min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <input
            required
            placeholder="Contact Phone (+92 3XX or 03XX) *"
            value={form.contactPhone}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            className="min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <textarea
            rows={2}
            placeholder="Typical routes, group sizes, baggage & return travel needs..."
            value={form.travelNotes}
            onChange={(e) => setForm({ ...form, travelNotes: e.target.value })}
            className="md:col-span-2 px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <div className="md:col-span-2 flex gap-2">
            <button type="submit" className="px-4 py-2 text-sm font-semibold rounded bg-[#0F766E] text-white">
              Save Organisation
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 text-sm font-medium rounded border border-[#CBD5E1]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {orgs.map((org) => (
          <div key={org.id} className="bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#0F766E]" />
                  <h2 className="font-bold text-[#0F294A]">{org.name}</h2>
                </div>
                <div className="text-xs text-[#64748B] mt-0.5 capitalize">
                  {org.category.replace(/_/g, ' ')} · {org.city} {org.ntn ? `· NTN: ${org.ntn}` : ''}
                </div>
              </div>
              <StatusBadge status={org.status} />
            </div>
            {org.travelNotes && <p className="text-xs text-[#334155] bg-[#FAF8F4] p-2.5 rounded border border-[#E7DFCF]">{org.travelNotes}</p>}
            <div className="text-xs text-[#475569] space-y-1">
              <div className="font-semibold text-[#0F172A]">Primary Representative</div>
              {org.contacts.map((c) => (
                <div key={c.id}>
                  {c.name} ({c.designation}) · {c.email} · {c.phoneMasked}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 4. AIRCRAFT OPERATORS, FLEET PROVENANCE & AIRPORT READINESS (UA-05/06/08)
// ============================================================================
export const OperatorsView: React.FC<{ canManage: boolean; canVerify: boolean }> = ({
  canManage,
  canVerify,
}) => {
  const [operators, setOperators] = useState<OperatorRecord[]>([]);
  const [airports, setAirports] = useState<AirportRecord[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [acForm, setAcForm] = useState<{ opId: string; type: string; seats: number; capabilityNotes: string } | null>(
    null,
  );
  const [commForm, setCommForm] = useState<{ opId: string; channel: 'email' | 'phone' | 'meeting' | 'whatsapp'; summary: string } | null>(null);
  const [verifyModal, setVerifyModal] = useState<{ opId: string; itemType: 'aircraft' | 'document'; itemId: string; label: string } | null>(null);
  const [evidenceNote, setEvidenceNote] = useState('');

  const load = async () => {
    const res = await apiRequest<{ data: OperatorRecord[]; airports: AirportRecord[] }>('/operators');
    setOperators(res.data);
    setAirports(res.airports || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const addAircraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!acForm) return;
    setMsg(null);
    try {
      await apiRequest(`/operators/${acForm.opId}/aircraft`, {
        method: 'POST',
        body: {
          type: acForm.type,
          seats: Number(acForm.seats),
          capabilityNotes: acForm.capabilityNotes,
        },
      });
      setAcForm(null);
      setMsg('Aircraft added with provenance "Operator-provided". Independent verification is required before relying on specs.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to add aircraft.');
    }
  };

  const verifyItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyModal) return;
    setMsg(null);
    try {
      await apiRequest(`/operators/${verifyModal.opId}/verify`, {
        method: 'POST',
        body: {
          itemType: verifyModal.itemType,
          itemId: verifyModal.itemId,
          evidenceNote,
        },
      });
      setVerifyModal(null);
      setEvidenceNote('');
      setMsg('Item marked Independently Verified with recorded verifier and evidence note.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const logCommunication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commForm) return;
    try {
      await apiRequest(`/operators/${commForm.opId}/communications`, {
        method: 'POST',
        body: { channel: commForm.channel, direction: 'outbound', summary: commForm.summary },
      });
      setCommForm(null);
      setMsg('Operator communication logged.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to log communication.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F294A]">Licensed Aircraft Operators &amp; Airport Readiness</h1>
        <p className="text-sm text-[#475569]">
          Track candidate operators (ASSL Air, South Air, PIA), fleet provenance (Operator-provided vs Independently verified), permits, and Mai Bakhtawar Airport (OPIS) verification items.
        </p>
      </div>

      {msg && (
        <div className="p-3.5 rounded-md bg-[#F0FDFA] border border-[#99F6E4] text-sm text-[#115E59]">{msg}</div>
      )}

      {/* Airports Readiness Panel (UA-05, UA-06, UA-07) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {airports.map((ap) => (
          <div key={ap.id} className="bg-white border border-[#E7DFCF] rounded-lg p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-[#0F294A] text-sm">
                {ap.name} ({ap.icao} / {ap.iata})
              </div>
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded border ${
                  ap.hoursConfirmed
                    ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
                    : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                }`}
              >
                {ap.hoursConfirmed ? 'Operating Hours Confirmed' : 'Hours Unconfirmed (UA-06)'}
              </span>
            </div>
            <div className="text-xs text-[#475569] mt-2 space-y-1">
              <div>{ap.runwayNote}</div>
              <div>
                Night Capability (UA-05):{' '}
                <strong>
                  {ap.nightOpsConfirmed === null
                    ? 'Unknown — Pilot restricted to daytime only'
                    : ap.nightOpsConfirmed
                      ? 'Confirmed'
                      : 'No'}
                </strong>
              </div>
              <div>Fire &amp; Rescue Category: <strong>{ap.fireCategory ?? 'Unconfirmed (UA-06)'}</strong></div>
            </div>
          </div>
        ))}
      </div>

      {/* Verification Dialog */}
      {verifyModal && (
        <form onSubmit={verifyItem} className="bg-[#FFFBEB] border border-[#F59E0B] rounded-lg p-5 space-y-3">
          <div className="font-bold text-[#0F294A] text-sm">
            Independently Verify: {verifyModal.label}
          </div>
          <p className="text-xs text-[#78350F]">
            FR-OP-04 requires recording what independent evidence (CAA registry check, signed AOC copy, PAA letter) supports marking this item Verified.
          </p>
          <input
            required
            minLength={5}
            placeholder="Describe verification evidence (e.g. CAA AOC copy reviewed on 2027-01-14)..."
            value={evidenceNote}
            onChange={(e) => setEvidenceNote(e.target.value)}
            className="w-full min-h-[42px] px-3 py-2 border border-[#CBD5E1] rounded-md text-sm bg-white"
          />
          <div className="flex gap-2">
            <button type="submit" className="px-3.5 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white">
              Confirm Verification
            </button>
            <button
              type="button"
              onClick={() => setVerifyModal(null)}
              className="px-3.5 py-2 text-xs font-medium rounded border border-[#CBD5E1] bg-white"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Operator Cards */}
      <div className="space-y-4">
        {operators.map((op) => (
          <div key={op.id} className="bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Plane className="w-4 h-4 text-[#0F294A]" />
                  <h2 className="text-lg font-bold text-[#0F294A]">{op.tradingName}</h2>
                  <StatusBadge status={op.status} />
                </div>
                <div className="text-xs text-[#475569] mt-0.5">{op.legalName}</div>
                <p className="text-xs text-[#334155] mt-1.5">{op.notes}</p>
              </div>
              {canManage && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAcForm({ opId: op.id, type: '', seats: 48, capabilityNotes: '' })}
                    className="px-3 py-1.5 text-xs font-semibold rounded border border-[#CBD5E1] bg-white hover:bg-[#FAF8F4]"
                  >
                    + Add Aircraft
                  </button>
                  <button
                    type="button"
                    onClick={() => setCommForm({ opId: op.id, channel: 'email', summary: '' })}
                    className="px-3 py-1.5 text-xs font-semibold rounded border border-[#CBD5E1] bg-white hover:bg-[#FAF8F4]"
                  >
                    + Log Comm
                  </button>
                </div>
              )}
            </div>

            {acForm?.opId === op.id && (
              <form onSubmit={addAircraft} className="p-4 rounded bg-[#FAF8F4] border border-[#E7DFCF] grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Aircraft Type (e.g. ATR 42-500)"
                  value={acForm.type}
                  onChange={(e) => setAcForm({ ...acForm, type: e.target.value })}
                  className="px-3 py-2 border border-[#CBD5E1] rounded text-sm bg-white"
                />
                <input
                  required
                  type="number"
                  min={1}
                  max={250}
                  value={acForm.seats}
                  onChange={(e) => setAcForm({ ...acForm, seats: Number(e.target.value) })}
                  className="px-3 py-2 border border-[#CBD5E1] rounded text-sm bg-white"
                />
                <input
                  placeholder="Runway / capability notes"
                  value={acForm.capabilityNotes}
                  onChange={(e) => setAcForm({ ...acForm, capabilityNotes: e.target.value })}
                  className="px-3 py-2 border border-[#CBD5E1] rounded text-sm bg-white"
                />
                <div className="sm:col-span-3 flex gap-2">
                  <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded bg-[#0F766E] text-white">
                    Save Aircraft (Operator-provided)
                  </button>
                  <button type="button" onClick={() => setAcForm(null)} className="px-3 py-1.5 text-xs border rounded bg-white">
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {commForm?.opId === op.id && (
              <form onSubmit={logCommunication} className="p-4 rounded bg-[#FAF8F4] border border-[#E7DFCF] flex flex-wrap gap-3">
                <select
                  value={commForm.channel}
                  onChange={(e) => setCommForm({ ...commForm, channel: e.target.value as 'email' | 'phone' | 'meeting' | 'whatsapp' })}
                  className="px-3 py-2 border border-[#CBD5E1] rounded text-sm bg-white"
                >
                  <option value="email">Email</option>
                  <option value="phone">Phone</option>
                  <option value="meeting">Meeting</option>
                  <option value="whatsapp">WhatsApp</option>
                </select>
                <input
                  required
                  minLength={5}
                  placeholder="Communication summary (no live airline API assumed)..."
                  value={commForm.summary}
                  onChange={(e) => setCommForm({ ...commForm, summary: e.target.value })}
                  className="flex-1 min-w-[220px] px-3 py-2 border border-[#CBD5E1] rounded text-sm bg-white"
                />
                <button type="submit" className="px-3 py-1.5 text-xs font-semibold rounded bg-[#0F294A] text-white">
                  Log Entry
                </button>
                <button type="button" onClick={() => setCommForm(null)} className="px-3 py-1.5 text-xs border rounded bg-white">
                  Cancel
                </button>
              </form>
            )}

            {/* Aircraft Fleet Table */}
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">
                Aircraft &amp; Provenance (FR-OP-04)
              </div>
              {op.aircraft.length === 0 ? (
                <div className="text-xs text-[#64748B] italic">No aircraft recorded. Do not assume availability.</div>
              ) : (
                <div className="space-y-2">
                  {op.aircraft.map((ac) => (
                    <div
                      key={ac.id}
                      className="p-3 rounded border border-[#E7DFCF] bg-[#FAF8F4] flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-[#0F294A]">{ac.type}</span> ·{' '}
                        <span className="tabular-nums font-semibold">{ac.seats} seats</span>
                        <div className="text-[#475569] mt-0.5">{ac.capabilityNotes}</div>
                        {ac.verifiedBy && (
                          <div className="text-[#166534] mt-0.5">
                            Verified by {ac.verifiedBy} — {ac.evidenceNote}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold border ${
                            ac.provenance === 'verified'
                              ? 'bg-[#DCFCE7] text-[#166534] border-[#BBF7D0]'
                              : 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]'
                          }`}
                        >
                          {ac.provenance === 'verified' ? 'Independently verified' : 'Operator-provided'}
                        </span>
                        {canVerify && ac.provenance !== 'verified' && (
                          <button
                            type="button"
                            onClick={() =>
                              setVerifyModal({
                                opId: op.id,
                                itemType: 'aircraft',
                                itemId: ac.id,
                                label: `${op.tradingName} — ${ac.type}`,
                              })
                            }
                            className="px-2 py-1 rounded bg-[#0F766E] text-white font-semibold"
                          >
                            Verify
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {op.communications.length > 0 && (
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-1.5">
                  Recent Communications ({op.communications.length})
                </div>
                <div className="space-y-1">
                  {op.communications.slice(0, 3).map((c) => (
                    <div key={c.id} className="text-xs text-[#334155]">
                      <span className="font-semibold uppercase text-[#0F766E]">{c.channel}</span> ({formatDateTimePKT(c.occurredAt)}): {c.summary}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================================================
// 5. QUOTATIONS & SIDE-BY-SIDE COMPARISON (FR-QUO-01..11, TC-05, TC-06)
// ============================================================================
export const QuotationsView: React.FC<{ canManage: boolean; canSelect: boolean }> = ({
  canManage,
  canSelect,
}) => {
  const [requests, setRequests] = useState<CharterRequestRecord[]>([]);
  const [operators, setOperators] = useState<OperatorRecord[]>([]);
  const [selectedCrId, setSelectedCrId] = useState<string>('');
  const [comparison, setComparison] = useState<{
    charterRequestId: string;
    charterRequestRef: string;
    paxEstimate: number;
    passengerCounts: number[];
    asOf: string;
    quotations: (OperatorQuotationRecord & {
      perSeat: Record<string, number | null>;
      flags: string[];
      isExpired: boolean;
    })[];
    lowestTotalQuotationId: string | null;
    autoSelected: null;
    note: string;
  } | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showQuoteForm, setShowQuoteForm] = useState(false);
  const [selectQuoteId, setSelectQuoteId] = useState<string | null>(null);
  const [rationale, setRationale] = useState('');
  const [qForm, setQForm] = useState({
    operatorId: 'op_assl',
    aircraftType: 'Beechcraft 1900D / Regional Turboprop',
    seatsOffered: 48,
    totalAmount: 1950000,
    proposedDeparture: '2027-02-20T09:00:00+05:00',
    proposedReturn: '2027-02-22T15:00:00+05:00',
    validUntil: '2027-03-15',
    cancellationTerms: '100% refund up to 7 days prior; 50% within 72 hours per airline terms.',
    paymentTerms: '30% deposit on confirmation; 70% balance 5 days before departure.',
    inclusions: 'aircraft, crew, fuel, landing',
    exclusions: 'taxes, ground handling',
    exclusivityProposed: false,
  });

  const loadAll = async () => {
    const [crRes, opRes] = await Promise.all([
      apiRequest<{ data: CharterRequestRecord[] }>('/charter-requests'),
      apiRequest<{ data: OperatorRecord[] }>('/operators'),
    ]);
    setRequests(crRes.data);
    setOperators(opRes.data);
    const activeId = selectedCrId || crRes.data[0]?.id || '';
    setSelectedCrId(activeId);
    if (activeId) {
      const cmp = await apiRequest<{ data: typeof comparison }>(
        `/charter-requests/${activeId}/quotations/compare?passengerCounts=35,50,70`,
      );
      setComparison(cmp.data);
    }
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const loadComparison = async (crId: string) => {
    setSelectedCrId(crId);
    const cmp = await apiRequest<{ data: typeof comparison }>(
      `/charter-requests/${crId}/quotations/compare?passengerCounts=35,50,70`,
    );
    setComparison(cmp.data);
  };

  const sendRfqs = async (crId: string) => {
    setMsg(null);
    try {
      const opIds = operators.filter((o) => !['suspended', 'do_not_use'].includes(o.status)).map((o) => o.id);
      await apiRequest(`/charter-requests/${crId}/quotation-requests`, {
        method: 'POST',
        body: { operatorIds: opIds, channel: 'email' },
      });
      setMsg({ type: 'ok', text: 'RFQs generated (zero passenger PII) and logged for eligible operators.' });
      await loadAll();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to send RFQs.' });
    }
  };

  const recordQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCrId) return;
    setMsg(null);
    try {
      await apiRequest('/quotations', {
        method: 'POST',
        body: {
          charterRequestId: selectedCrId,
          operatorId: qForm.operatorId,
          aircraftType: qForm.aircraftType,
          seatsOffered: Number(qForm.seatsOffered),
          totalAmount: Number(qForm.totalAmount),
          currency: 'PKR',
          proposedDeparture: qForm.proposedDeparture,
          proposedReturn: qForm.proposedReturn || null,
          validUntil: qForm.validUntil,
          cancellationTerms: qForm.cancellationTerms,
          paymentTerms: qForm.paymentTerms,
          inclusions: qForm.inclusions.split(',').map((s) => s.trim()).filter(Boolean),
          exclusions: qForm.exclusions.split(',').map((s) => s.trim()).filter(Boolean),
          exclusivityProposed: qForm.exclusivityProposed,
        },
      });
      setShowQuoteForm(false);
      setMsg({ type: 'ok', text: 'Operator quotation recorded as a versioned record and added to comparison.' });
      await loadComparison(selectedCrId);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to record quotation.' });
    }
  };

  const handleSelectOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectQuoteId) return;
    setMsg(null);
    try {
      const res = await apiRequest<{
        data: { linkedOpportunityRef: string | null; exclusivityWarning: string | null };
      }>(`/quotations/${selectQuoteId}/select`, {
        method: 'POST',
        body: { rationale },
      });
      setSelectQuoteId(null);
      setRationale('');
      setMsg({
        type: 'ok',
        text: `Quotation selected with written rationale.${res.data.linkedOpportunityRef ? ` Quoted charter cost imported to ${res.data.linkedOpportunityRef} (basis: Quoted).` : ''}${res.data.exclusivityWarning ? ` ${res.data.exclusivityWarning}` : ''}`,
      });
      await loadComparison(selectedCrId);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Selection blocked.' });
    }
  };

  const activeCr = requests.find((r) => r.id === selectedCrId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Airline Quotations &amp; Side-by-Side Comparison</h1>
          <p className="text-sm text-[#475569]">
            Compare multiple operators fairly with non-comparable flags. Lowest price is informational only — operator selection always requires human rationale (FR-QUO-06).
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={selectedCrId}
            onChange={(e) => loadComparison(e.target.value)}
            className="min-h-[40px] px-3 py-1.5 bg-white border border-[#CBD5E1] rounded-md text-sm font-mono-data"
          >
            {requests.map((cr) => (
              <option key={cr.id} value={cr.id}>
                {cr.reference} ({cr.paxEstimate} pax est.)
              </option>
            ))}
          </select>
          {canManage && activeCr && (
            <>
              <button
                type="button"
                onClick={() => sendRfqs(activeCr.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md border border-[#0F294A] text-[#0F294A] bg-white"
              >
                <Send className="w-3.5 h-3.5" /> Send RFQs to Operators
              </button>
              <button
                type="button"
                onClick={() => setShowQuoteForm(!showQuoteForm)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md bg-[#0F766E] text-white"
              >
                <Plus className="w-3.5 h-3.5" /> Record Operator Quotation
              </button>
            </>
          )}
        </div>
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-md text-sm border ${
            msg.type === 'ok'
              ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {msg.text}
        </div>
      )}

      {/* Active Charter Request & RFQ Tracker */}
      {activeCr && (
        <div className="bg-white border border-[#E7DFCF] rounded-lg p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono-data text-sm font-bold text-[#0F294A]">{activeCr.reference}</span>
              <span className="text-xs text-[#475569] ml-2">
                Window: {activeCr.windowFrom} to {activeCr.windowTo} · Est. {activeCr.paxEstimate} pax
              </span>
            </div>
            <StatusBadge status={activeCr.status} />
          </div>
          <p className="text-xs text-[#334155]">{activeCr.requirements}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {activeCr.rfqs.map((rfq) => (
              <div key={rfq.id} className="p-3 rounded bg-[#FAF8F4] border border-[#E7DFCF] text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F294A]">{rfq.operatorName}</span>
                  <StatusBadge status={rfq.status} />
                </div>
                <div className="text-[#64748B]">Sent via {rfq.channel} · Follow-up reminder set</div>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(rfq.rfqText)}
                  className="inline-flex items-center gap-1 text-[#0F766E] font-medium hover:underline mt-1"
                >
                  <Copy className="w-3 h-3" /> Copy No-PII RFQ Text
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Record Quotation Form */}
      {showQuoteForm && (
        <form onSubmit={recordQuotation} className="bg-white border border-[#0F766E] rounded-lg p-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="md:col-span-3 font-bold text-[#0F294A]">Record Operator Quotation (Versioned — Never Overwritten)</div>
          <div>
            <label className="block text-xs font-semibold mb-1">Operator</label>
            <select
              value={qForm.operatorId}
              onChange={(e) => setQForm({ ...qForm, operatorId: e.target.value })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm bg-white"
            >
              {operators.map((op) => (
                <option key={op.id} value={op.id}>
                  {op.tradingName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Aircraft Type</label>
            <input
              required
              value={qForm.aircraftType}
              onChange={(e) => setQForm({ ...qForm, aircraftType: e.target.value })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Seats Offered</label>
            <input
              required
              type="number"
              min={1}
              max={250}
              value={qForm.seatsOffered}
              onChange={(e) => setQForm({ ...qForm, seatsOffered: Number(e.target.value) })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Total Quoted Amount (PKR)</label>
            <input
              required
              type="number"
              min={1}
              value={qForm.totalAmount}
              onChange={(e) => setQForm({ ...qForm, totalAmount: Number(e.target.value) })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Valid Until (YYYY-MM-DD)</label>
            <input
              required
              type="date"
              value={qForm.validUntil}
              onChange={(e) => setQForm({ ...qForm, validUntil: e.target.value })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Inclusions (comma separated)</label>
            <input
              value={qForm.inclusions}
              onChange={(e) => setQForm({ ...qForm, inclusions: e.target.value })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Exclusions (flags non-comparable items)</label>
            <input
              value={qForm.exclusions}
              onChange={(e) => setQForm({ ...qForm, exclusions: e.target.value })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Cancellation Terms</label>
            <input
              required
              value={qForm.cancellationTerms}
              onChange={(e) => setQForm({ ...qForm, cancellationTerms: e.target.value })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Payment Terms</label>
            <input
              required
              value={qForm.paymentTerms}
              onChange={(e) => setQForm({ ...qForm, paymentTerms: e.target.value })}
              className="w-full min-h-[40px] px-3 py-1.5 border border-[#CBD5E1] rounded text-sm"
            />
          </div>
          <div className="md:col-span-3 flex items-center justify-between flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#334155]">
              <input
                type="checkbox"
                checked={qForm.exclusivityProposed}
                onChange={(e) => setQForm({ ...qForm, exclusivityProposed: e.target.checked })}
              />
              Operator proposed an exclusivity / route-development clause (triggers FR-QUO-11 comparison check)
            </label>
            <div className="flex gap-2">
              <button type="submit" className="px-4 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white">
                Save Quotation
              </button>
              <button
                type="button"
                onClick={() => setShowQuoteForm(false)}
                className="px-4 py-2 text-xs border rounded"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Side-by-Side Comparison Grid */}
      <div className="bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-[#0F294A]" />
            <h2 className="text-base font-bold text-[#0F294A]">Side-by-Side Quotation Comparison</h2>
          </div>
          <span className="text-xs text-[#475569]">{comparison?.note}</span>
        </div>

        {!comparison || comparison.quotations.length === 0 ? (
          <div className="p-6 text-center bg-[#FAF8F4] border border-dashed border-[#CBD5E1] rounded-md text-sm text-[#475569]">
            No written operator quotations recorded for this Charter Request yet. Send RFQs to ASSL Air, South Air, and PIA, then record received quotes to compare side by side.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E7DFCF] bg-[#FAF8F4]">
                  <th className="p-3 font-semibold text-[#475569] min-w-[170px]">Comparison Criterion</th>
                  {comparison.quotations.map((q) => (
                    <th key={q.id} className="p-3 min-w-[230px] border-l border-[#E7DFCF]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[#0F294A]">
                          {q.operatorName} (v{q.version})
                        </span>
                        <StatusBadge status={q.status} />
                      </div>
                      {comparison.lowestTotalQuotationId === q.id && (
                        <div className="mt-1 inline-block px-2 py-0.5 rounded bg-[#E2E8F0] text-[#334155] font-medium text-[11px]">
                          Lowest quoted price (informational)
                        </div>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7DFCF]">
                <tr>
                  <td className="p-3 font-semibold text-[#475569]">Aircraft &amp; Provenance</td>
                  {comparison.quotations.map((q) => (
                    <td key={q.id} className="p-3 border-l border-[#E7DFCF]">
                      <div className="font-semibold text-[#0F172A]">{q.aircraftType}</div>
                      <div className="text-[11px] text-[#64748B] mt-0.5">
                        {q.seatsOffered} seats · {q.aircraftProvenance === 'verified' ? 'Independently verified' : 'Operator-provided'}
                      </div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[#475569]">Total Quoted Charter</td>
                  {comparison.quotations.map((q) => (
                    <td key={q.id} className="p-3 border-l border-[#E7DFCF] font-bold text-sm tabular-nums text-[#0F294A]">
                      {formatPKR(q.totalAmount)} <StatusBadge status="quoted" kind="basis" />
                    </td>
                  ))}
                </tr>
                {comparison.passengerCounts.map((cnt) => (
                  <tr key={cnt}>
                    <td className="p-3 font-semibold text-[#475569]">Per Seat @ {cnt} pax/leg</td>
                    {comparison.quotations.map((q) => (
                      <td key={q.id} className="p-3 border-l border-[#E7DFCF] tabular-nums">
                        {q.perSeat[String(cnt)] ? formatPKR(q.perSeat[String(cnt)]) : 'Exceeds aircraft seats'}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="p-3 font-semibold text-[#475569]">Non-Comparable &amp; Risk Flags</td>
                  {comparison.quotations.map((q) => (
                    <td key={q.id} className="p-3 border-l border-[#E7DFCF]">
                      {q.flags.length === 0 ? (
                        <span className="text-[#166534] font-medium">No discrepancies flagged</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {q.flags.map((f) => (
                            <span
                              key={f}
                              className="px-1.5 py-0.5 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] font-mono-data text-[10px]"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[#475569]">Valid Until</td>
                  {comparison.quotations.map((q) => (
                    <td key={q.id} className="p-3 border-l border-[#E7DFCF]">
                      <span className={q.isExpired ? 'text-[#B91C1C] font-bold' : ''}>
                        {q.validUntil} {q.isExpired ? '(EXPIRED)' : ''}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[#475569]">Inclusions / Exclusions</td>
                  {comparison.quotations.map((q) => (
                    <td key={q.id} className="p-3 border-l border-[#E7DFCF] space-y-1">
                      <div><strong>Incl:</strong> {q.inclusions.join(', ') || 'None specified'}</div>
                      <div><strong>Excl:</strong> {q.exclusions.join(', ') || 'None specified'}</div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[#475569]">Cancellation &amp; Payment</td>
                  {comparison.quotations.map((q) => (
                    <td key={q.id} className="p-3 border-l border-[#E7DFCF] space-y-1">
                      <div>{q.cancellationTerms}</div>
                      <div className="text-[#64748B]">{q.paymentTerms}</div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3 font-semibold text-[#475569]">Human Selection (FR-QUO-06)</td>
                  {comparison.quotations.map((q) => (
                    <td key={q.id} className="p-3 border-l border-[#E7DFCF]">
                      {q.status === 'selected' ? (
                        <div className="text-[#166534]">
                          <div className="font-bold">Selected by {q.selectedBy}</div>
                          <div className="mt-0.5 text-[11px]">{q.selectionRationale}</div>
                        </div>
                      ) : canSelect ? (
                        <button
                          type="button"
                          onClick={() => setSelectQuoteId(q.id)}
                          className="px-3 py-1.5 rounded bg-[#0F294A] text-white font-semibold hover:bg-[#1E3A5F]"
                        >
                          Select with Rationale
                        </button>
                      ) : (
                        <span className="text-[#64748B]">Requires CA or OM role</span>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Human Selection Rationale Modal */}
      {selectQuoteId && (
        <form onSubmit={handleSelectOperator} className="bg-white border-2 border-[#0F294A] rounded-lg p-5 space-y-3">
          <div className="font-bold text-[#0F294A]">Confirm Preferred Operator Selection (Human Approval)</div>
          <p className="text-xs text-[#475569]">
            Provide a written rationale (minimum 30 characters) covering aircraft suitability for Islamkot (~7,000 ft runway), seating capacity vs demand, validity, and commercial/cancellation terms. Selecting an operator never confirms a flight by itself.
          </p>
          <textarea
            required
            minLength={30}
            rows={3}
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
            placeholder="Example: Smallest suitable turboprop meeting 40-seat institutional demand; valid quotation with clear cancellation terms; permits under verification."
            className="w-full px-3 py-2 border border-[#CBD5E1] rounded-md text-sm"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#64748B]">{rationale.trim().length} / 30 min characters</span>
            <div className="flex gap-2">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white"
              >
                Confirm Selection &amp; Link Quoted Cost
              </button>
              <button
                type="button"
                onClick={() => setSelectQuoteId(null)}
                className="px-4 py-2 text-xs border rounded"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

// ============================================================================
// 6. FLIGHT OPPORTUNITIES, ECONOMICS, READINESS & CONFIRMATION (SCREEN 8)
// ============================================================================
interface EnrichedOpportunity extends FlightOpportunityRecord {
  publicStatusLabel: string;
  confirmedOutboundCount: number;
  costSummary: {
    complete: boolean;
    missingComponents: string[];
    total: number | null;
    basis: CostBasis | null;
    parts: Record<string, number>;
  };
  readinessSummary: {
    block: { rule: string; message: string }[];
    warn: { rule: string; message: string }[];
    canRequestApproval: boolean;
    manifestDeadlineAt: string;
  };
}

export const OpportunitiesView: React.FC<{
  canManage: boolean;
  canConfirm: boolean;
  canApprovePricing: boolean;
}> = ({ canManage, canConfirm, canApprovePricing }) => {
  const [list, setList] = useState<EnrichedOpportunity[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [subTab, setSubTab] = useState<'overview' | 'economics' | 'readiness'>('overview');
  const [economics, setEconomics] = useState<{
    cost: EnrichedOpportunity['costSummary'];
    fareEstimate: {
      complete: boolean;
      base: number | null;
      fee: number | null;
      fullFare: number | null;
      basis: CostBasis | null;
      label: string;
      missingComponents?: string[];
    };
    breakEven: {
      complete: boolean;
      breakEvenSeats?: number;
      perLeg?: number;
      feasible?: boolean;
      basis?: CostBasis;
      reason?: string;
    };
    illustrativeRegressionFixture: {
      isIllustrativeFixture: boolean;
      warning: string;
      assumptions: { farePerSeat: number; registrationFees: number; otherCosts: number; legs: number };
      rows: { charterCost: number; netAt65PaxPerLeg: number; netAt50PaxPerLeg: number }[];
    };
  } | null>(null);
  const [seatsScenario, setSeatsScenario] = useState(35);
  const [showFixture, setShowFixture] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string; details?: { rule?: string; message?: string }[] } | null>(null);

  const [costInput, setCostInput] = useState({
    component: 'charter' as 'charter' | 'airport_handling' | 'admin' | 'ground' | 'other',
    amount: 0,
    basis: 'estimate' as CostBasis,
    note: '',
    feeValue: 1500,
  });
  const [confirmNote, setConfirmNote] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [newOpp, setNewOpp] = useState({
    proposedDepartureAt: '2027-03-10T09:00:00+05:00',
    proposedReturnAt: '2027-03-13T15:00:00+05:00',
    capacity: 48,
    reservationMode: 'A' as 'A' | 'B' | 'C',
  });

  const loadList = async () => {
    const res = await apiRequest<{ data: EnrichedOpportunity[] }>('/flight-opportunities');
    setList(res.data);
    const nextId = activeId && res.data.some((x) => x.id === activeId) ? activeId : res.data[0]?.id || '';
    setActiveId(nextId);
    if (nextId) await loadEconomics(nextId, seatsScenario);
  };

  const loadEconomics = async (id: string, seats: number) => {
    const res = await apiRequest<{ data: typeof economics }>(`/flight-opportunities/${id}/economics?seatsPerLeg=${seats}`);
    setEconomics(res.data);
  };

  useEffect(() => {
    loadList().catch(() => {});
  }, []);

  const activeOpp = list.find((o) => o.id === activeId);

  const handleCreateOpp = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiRequest<{ data: FlightOpportunityRecord }>('/flight-opportunities', {
        method: 'POST',
        body: {
          routeId: 'rt_round_trip',
          tripType: 'return',
          proposedDepartureAt: newOpp.proposedDepartureAt,
          proposedReturnAt: newOpp.proposedReturnAt || null,
          capacity: Number(newOpp.capacity),
          reservationMode: newOpp.reservationMode,
        },
      });
      setShowCreate(false);
      setActiveId(res.data.id);
      setMsg({ type: 'ok', text: `Created internal opportunity ${res.data.reference} (Draft, zero default commercial prices).` });
      await loadList();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to create opportunity.' });
    }
  };

  const transitionStatus = async (to: OpportunityStatus) => {
    if (!activeOpp) return;
    setMsg(null);
    try {
      await apiRequest(`/flight-opportunities/${activeOpp.id}/transitions`, {
        method: 'POST',
        body: { to, reason: `Status moved to ${to} by staff.` },
      });
      setMsg({ type: 'ok', text: `Opportunity status moved to ${to.replace(/_/g, ' ')}.` });
      await loadList();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Transition failed.' });
    }
  };

  const saveCostLine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOpp) return;
    setMsg(null);
    try {
      await apiRequest(`/flight-opportunities/${activeOpp.id}/cost-lines`, {
        method: 'PUT',
        body: {
          component: costInput.component,
          amount: Number(costInput.amount),
          basis: costInput.basis,
          note: costInput.note,
          feeType: 'fixed',
          feeValue: Number(costInput.feeValue),
        },
      });
      setMsg({ type: 'ok', text: `Recorded ${costInput.component} cost line (basis: ${costInput.basis}).` });
      await loadList();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Could not save cost line.' });
    }
  };

  const approvePricing = async () => {
    if (!activeOpp) return;
    setMsg(null);
    try {
      await apiRequest(`/flight-opportunities/${activeOpp.id}/approve-pricing`, { method: 'POST', body: {} });
      setMsg({ type: 'ok', text: 'Pricing inputs approved by Finance/Admin.' });
      await loadList();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Pricing approval blocked.' });
    }
  };

  const updateReadiness = async (code: ReadinessCheckCode, status: 'passed' | 'failed' | 'waived', evidenceNote: string) => {
    if (!activeOpp) return;
    setMsg(null);
    try {
      await apiRequest(`/flight-opportunities/${activeOpp.id}/readiness`, {
        method: 'PUT',
        body: { code, status, evidenceNote },
      });
      setMsg({ type: 'ok', text: `Readiness check ${code} marked ${status}.` });
      await loadList();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to update readiness check.' });
    }
  };

  const confirmFlight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOpp) return;
    setMsg(null);
    try {
      const res = await apiRequest<{ data: { manifestDeadlineAt: string } }>(
        `/flight-opportunities/${activeOpp.id}/confirm`,
        {
          method: 'POST',
          body: {
            approverNote: confirmNote,
            leadTimeOverrideReason: overrideReason || undefined,
          },
        },
      );
      setConfirmNote('');
      setMsg({
        type: 'ok',
        text: `Flight Opportunity Confirmed! Manifest deadline set to ${formatDateTimePKT(res.data.manifestDeadlineAt)}.`,
      });
      await loadList();
    } catch (err) {
      if (err instanceof ApiError) {
        setMsg({ type: 'err', text: err.message, details: err.details });
      } else {
        setMsg({ type: 'err', text: 'Confirmation blocked.' });
      }
    }
  };

  const cancelFlight = async () => {
    if (!activeOpp || cancelReason.trim().length < 5) {
      setMsg({ type: 'err', text: 'Enter a cancellation reason (min 5 characters).' });
      return;
    }
    setMsg(null);
    try {
      const res = await apiRequest<{ data: { affectedReservations: number; refundsCreated: number } }>(
        `/flight-opportunities/${activeOpp.id}/cancel`,
        {
          method: 'POST',
          body: { trigger: 'MIN_NOT_REACHED', reason: cancelReason },
        },
      );
      setCancelReason('');
      setMsg({
        type: 'ok',
        text: `Opportunity Cancelled. ${res.data.affectedReservations} reservation(s) cancelled, ${res.data.refundsCreated} refund request(s) queued, notifications logged.`,
      });
      await loadList();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Cancellation failed.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Flight Opportunities, Economics &amp; Readiness</h1>
          <p className="text-sm text-[#475569]">
            Internal planning workspace (never a fixed public schedule). Break-even never auto-confirms a flight — confirmation requires checklist evidence and human approval.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#0F294A] text-white"
          >
            <Plus className="w-4 h-4" /> New Opportunity
          </button>
        )}
      </div>

      {msg && (
        <div
          className={`p-3.5 rounded-md text-sm border ${
            msg.type === 'ok'
              ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          <div className="font-semibold">{msg.text}</div>
          {msg.details && msg.details.length > 0 && (
            <ul className="mt-2 list-disc list-inside text-xs space-y-1">
              {msg.details.map((d, idx) => (
                <li key={idx}>
                  <span className="font-mono-data font-bold">{d.rule}</span>: {d.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateOpp} className="bg-white border border-[#0F294A] rounded-lg p-5 grid grid-cols-1 md:grid-cols-4 gap-3.5">
          <div className="md:col-span-4 font-bold text-[#0F294A]">Create Internal Flight Opportunity</div>
          <div>
            <label className="block text-xs font-semibold mb-1">Proposed Departure (Daytime)</label>
            <input
              required
              value={newOpp.proposedDepartureAt}
              onChange={(e) => setNewOpp({ ...newOpp, proposedDepartureAt: e.target.value })}
              className="w-full px-3 py-2 border rounded text-xs font-mono-data"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Proposed Return (Paired)</label>
            <input
              value={newOpp.proposedReturnAt}
              onChange={(e) => setNewOpp({ ...newOpp, proposedReturnAt: e.target.value })}
              className="w-full px-3 py-2 border rounded text-xs font-mono-data"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Aircraft Seats</label>
            <input
              type="number"
              min={1}
              max={200}
              value={newOpp.capacity}
              onChange={(e) => setNewOpp({ ...newOpp, capacity: Number(e.target.value) })}
              className="w-full px-3 py-2 border rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Reservation Mode</label>
            <select
              value={newOpp.reservationMode}
              onChange={(e) => setNewOpp({ ...newOpp, reservationMode: e.target.value as 'A' | 'B' | 'C' })}
              className="w-full px-3 py-2 border rounded text-sm bg-white"
            >
              <option value="A">Mode A (Institution Direct)</option>
              <option value="B">Mode B (Licensed Agency Partner)</option>
              <option value="C">Mode C (Company Booking — Clearance Gated)</option>
            </select>
          </div>
          <div className="md:col-span-4 flex gap-2">
            <button type="submit" className="px-4 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white">
              Create Draft Opportunity
            </button>
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-xs border rounded">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Opportunity Selector */}
      <div className="flex flex-wrap gap-2">
        {list.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              setActiveId(o.id);
              loadEconomics(o.id, seatsScenario).catch(() => {});
            }}
            className={`px-3.5 py-2 rounded-md border text-xs font-semibold flex items-center gap-2 ${
              activeId === o.id
                ? 'bg-[#0F294A] text-white border-[#0F294A]'
                : 'bg-white text-[#0F172A] border-[#E7DFCF] hover:bg-[#FAF8F4]'
            }`}
          >
            <span className="font-mono-data">{o.reference}</span>
            <span>· Mode {o.reservationMode}</span>
            <span className="opacity-80">({o.status.replace(/_/g, ' ')})</span>
          </button>
        ))}
      </div>

      {activeOpp && (
        <div className="bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-5">
          {/* Header & Non-Schedule Tag */}
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E7DFCF]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-data text-base font-bold text-[#0F294A]">{activeOpp.reference}</span>
                <StatusBadge status={activeOpp.status} kind="flight" />
                {activeOpp.status !== 'confirmed' && activeOpp.status !== 'completed' && (
                  <span className="text-xs font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 rounded">
                    Proposed: not confirmed (Not a schedule)
                  </span>
                )}
              </div>
              <div className="text-sm font-semibold text-[#0F172A] mt-1">{activeOpp.routeLabel}</div>
              <div className="text-xs text-[#475569] mt-0.5">
                Operating Airline: <strong>{activeOpp.operatorName ?? 'Unselected (requires quotation selection)'}</strong> · Aircraft: {activeOpp.aircraftType} ({activeOpp.capacity} seats) · Mode {activeOpp.reservationMode}
              </div>
            </div>
            <div className="flex gap-1.5">
              {(['overview', 'economics', 'readiness'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSubTab(t)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded capitalize ${
                    subTab === t ? 'bg-[#0F766E] text-white' : 'bg-[#FAF8F4] text-[#334155] border border-[#E7DFCF]'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {subTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-3.5 rounded bg-[#FAF8F4] border border-[#E7DFCF]">
                  <div className="text-[#64748B]">Proposed Departure</div>
                  <div className="font-bold text-[#0F172A] mt-1">{formatDateTimePKT(activeOpp.proposedDepartureAt)}</div>
                  <div className="text-[#64748B] mt-2">Proposed Return</div>
                  <div className="font-bold text-[#0F172A] mt-0.5">{formatDateTimePKT(activeOpp.proposedReturnAt)}</div>
                </div>
                <div className="p-3.5 rounded bg-[#FAF8F4] border border-[#E7DFCF]">
                  <div className="text-[#64748B]">Confirmed Outbound Seats</div>
                  <div className="text-2xl font-bold text-[#0F294A] tabular-nums mt-1">
                    {activeOpp.confirmedOutboundCount} / {activeOpp.capacity}
                  </div>
                  <div className="text-[#64748B] mt-1">Min Lead Time: {activeOpp.leadTimeDaysRequired} days · Manifest: T-{activeOpp.manifestDeadlineHours}h</div>
                </div>
                <div className="p-3.5 rounded bg-[#FAF8F4] border border-[#E7DFCF]">
                  <div className="text-[#64748B]">Readiness Gate Summary</div>
                  <div className="font-bold mt-1 text-[#0F294A]">
                    {activeOpp.readinessSummary.block.length === 0
                      ? 'All blocking checks passed'
                      : `${activeOpp.readinessSummary.block.length} blocking gate(s) open`}
                  </div>
                  <div className="text-[#64748B] mt-1">Pricing Approved: {activeOpp.pricingApproved ? 'Yes' : 'No'}</div>
                </div>
              </div>

              {canManage && activeOpp.status !== 'confirmed' && activeOpp.status !== 'cancelled' && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-xs font-semibold text-[#475569]">Move Lifecycle Stage:</span>
                  {(['proposed', 'demand_collection', 'awaiting_confirmation'] as OpportunityStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => transitionStatus(st)}
                      className="px-3 py-1.5 text-xs font-semibold rounded border border-[#CBD5E1] bg-white hover:bg-[#FAF8F4] capitalize"
                    >
                      {st.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-[#475569] mb-2">Status Timeline</div>
                <div className="space-y-1.5">
                  {activeOpp.statusHistory.map((h, i) => (
                    <div key={i} className="text-xs text-[#334155] flex flex-wrap gap-2">
                      <span className="font-mono-data text-[#64748B]">{formatDateTimePKT(h.changedAt)}</span>
                      <span className="font-semibold text-[#0F294A]">
                        {h.fromStatus} → {h.toStatus}
                      </span>
                      <span>by {h.changedBy}: {h.reason}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {subTab === 'economics' && (
            <div className="space-y-5">
              {/* Computed Economics Banner */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="p-4 rounded-md border border-[#E7DFCF] bg-[#FAF8F4]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#475569]">Total Charter Cost</span>
                    {economics?.cost.basis && <StatusBadge status={economics.cost.basis} kind="basis" />}
                  </div>
                  {economics?.cost.complete ? (
                    <div className="text-2xl font-bold text-[#0F294A] tabular-nums mt-2">
                      {formatPKR(economics.cost.total)}
                    </div>
                  ) : (
                    <div className="mt-2 text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] p-2.5 rounded">
                      <strong>INCOMPLETE (TC-15):</strong> Missing required cost input(s):{' '}
                      {economics?.cost.missingComponents.join(', ')}. The system never invents default commercial prices.
                    </div>
                  )}
                </div>

                <div className="p-4 rounded-md border border-[#E7DFCF] bg-[#FAF8F4]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#475569]">Fare Estimate ({seatsScenario} pax/leg)</span>
                    <input
                      type="number"
                      min={1}
                      max={activeOpp.capacity}
                      value={seatsScenario}
                      onChange={(e) => {
                        const v = Math.max(1, Number(e.target.value));
                        setSeatsScenario(v);
                        loadEconomics(activeOpp.id, v).catch(() => {});
                      }}
                      className="w-16 px-2 py-0.5 border rounded text-xs bg-white tabular-nums"
                    />
                  </div>
                  {economics?.fareEstimate.complete ? (
                    <>
                      <div className="text-2xl font-bold text-[#0F294A] tabular-nums mt-2">
                        {formatPKR(economics.fareEstimate.fullFare)}
                      </div>
                      <div className="text-xs text-[#475569] mt-1">
                        Base: {formatPKR(economics.fareEstimate.base)} + Disclosed Fee: {formatPKR(economics.fareEstimate.fee)}
                      </div>
                      <div className="text-[11px] font-semibold text-[#92400E] mt-1">
                        {economics.fareEstimate.label}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-[#64748B] mt-2">Enter charter, airport/handling &amp; admin cost lines to compute fare estimate.</div>
                  )}
                </div>

                <div className="p-4 rounded-md border border-[#E7DFCF] bg-[#FAF8F4]">
                  <div className="text-xs font-semibold text-[#475569]">Break-Even Indicator (Advisory Only)</div>
                  {economics?.breakEven.complete ? (
                    <>
                      <div className="text-2xl font-bold text-[#0F294A] tabular-nums mt-2">
                        {economics.breakEven.perLeg} pax / leg
                      </div>
                      <div className="text-xs text-[#475569] mt-1">
                        {economics.breakEven.breakEvenSeats} one-way seats across both legs ·{' '}
                        {economics.breakEven.feasible ? 'Within aircraft capacity' : 'Exceeds capacity'}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-[#64748B] mt-2">Awaiting complete cost inputs.</div>
                  )}
                  {canApprovePricing && !activeOpp.pricingApproved && economics?.cost.complete && (
                    <button
                      type="button"
                      onClick={approvePricing}
                      className="mt-3 w-full py-1.5 text-xs font-semibold rounded bg-[#0F766E] text-white"
                    >
                      Approve Pricing Inputs (Finance/Admin)
                    </button>
                  )}
                  {activeOpp.pricingApproved && (
                    <div className="mt-2 text-xs font-semibold text-[#166534]">
                      Approved by {activeOpp.pricingApprovedBy}
                    </div>
                  )}
                </div>
              </div>

              {/* Add Cost Line Form */}
              {(canManage || canApprovePricing) && (
                <form onSubmit={saveCostLine} className="p-4 rounded-md border border-[#E7DFCF] bg-[#FAF8F4] grid grid-cols-1 sm:grid-cols-5 gap-3">
                  <div className="sm:col-span-5 text-xs font-bold text-[#0F294A]">
                    Add / Update Versioned Cost Component (FR-PAY-01, FR-PAY-02)
                  </div>
                  <select
                    value={costInput.component}
                    onChange={(e) => setCostInput({ ...costInput, component: e.target.value as typeof costInput.component })}
                    className="px-2.5 py-2 border rounded text-xs bg-white"
                  >
                    <option value="charter">Aircraft Charter Cost</option>
                    <option value="airport_handling">Airport &amp; Handling</option>
                    <option value="admin">Administrative Costs</option>
                    <option value="ground">Ground Shuttle Costs</option>
                    <option value="other">Other / Taxes</option>
                  </select>
                  <input
                    required
                    type="number"
                    min={0}
                    placeholder="Amount (PKR)"
                    value={costInput.amount}
                    onChange={(e) => setCostInput({ ...costInput, amount: Number(e.target.value) })}
                    className="px-2.5 py-2 border rounded text-xs bg-white"
                  />
                  <select
                    value={costInput.basis}
                    onChange={(e) => setCostInput({ ...costInput, basis: e.target.value as CostBasis })}
                    className="px-2.5 py-2 border rounded text-xs bg-white"
                  >
                    <option value="estimate">Basis: Estimate</option>
                    <option value="quoted">Basis: Quoted</option>
                    <option value="actual">Basis: Actual</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    placeholder="Disclosed Fee/Seat (PKR)"
                    value={costInput.feeValue}
                    onChange={(e) => setCostInput({ ...costInput, feeValue: Number(e.target.value) })}
                    className="px-2.5 py-2 border rounded text-xs bg-white"
                  />
                  <button type="submit" className="px-3 py-2 text-xs font-semibold rounded bg-[#0F294A] text-white">
                    Save Cost Line
                  </button>
                </form>
              )}

              {/* Existing Cost Lines */}
              {activeOpp.costLines.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border border-[#E7DFCF]">
                    <thead className="bg-[#FAF8F4] text-[#475569]">
                      <tr>
                        <th className="p-2.5">Component</th>
                        <th className="p-2.5">Version</th>
                        <th className="p-2.5">Amount</th>
                        <th className="p-2.5">Basis</th>
                        <th className="p-2.5">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7DFCF]">
                      {activeOpp.costLines.map((cl) => (
                        <tr key={cl.id}>
                          <td className="p-2.5 font-semibold capitalize">{cl.component.replace('_', ' ')}</td>
                          <td className="p-2.5 font-mono-data">v{cl.version}</td>
                          <td className="p-2.5 tabular-nums font-semibold">{formatPKR(cl.amount)}</td>
                          <td className="p-2.5"><StatusBadge status={cl.basis} kind="basis" /></td>
                          <td className="p-2.5 text-[#475569]">{cl.note || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Clearly Marked Illustrative Design Note Regression Fixture (TC-14 / FR-PAY-05) */}
              <div className="border border-dashed border-[#B45309] rounded-md bg-[#FFFBEB] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#92400E]">
                    <Calculator className="w-4 h-4" />
                    Illustrative Design Note Regression Fixture (TC-14) — Never Used as Commercial Default
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFixture(!showFixture)}
                    className="text-xs font-semibold text-[#0F294A] underline"
                  >
                    {showFixture ? 'Hide Fixture' : 'Inspect Regression Numbers'}
                  </button>
                </div>
                {showFixture && economics?.illustrativeRegressionFixture && (
                  <div className="mt-3 space-y-2">
                    <p className="text-xs text-[#78350F]">{economics.illustrativeRegressionFixture.warning}</p>
                    <table className="w-full text-xs bg-white border border-[#FDE68A]">
                      <thead>
                        <tr className="bg-[#FEF3C7] text-[#92400E]">
                          <th className="p-2 text-left">Illustrative Charter Cost</th>
                          <th className="p-2 text-right">Net Profit @ 65 pax/leg</th>
                          <th className="p-2 text-right">Net Profit @ 50 pax/leg</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#FDE68A] tabular-nums">
                        {economics.illustrativeRegressionFixture.rows.map((r) => (
                          <tr key={r.charterCost}>
                            <td className="p-2 font-semibold">{formatPKR(r.charterCost)}</td>
                            <td className={`p-2 text-right font-semibold ${r.netAt65PaxPerLeg >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'}`}>
                              {r.netAt65PaxPerLeg >= 0 ? '+' : ''}{r.netAt65PaxPerLeg.toLocaleString('en-PK')}
                            </td>
                            <td className={`p-2 text-right font-semibold ${r.netAt50PaxPerLeg >= 0 ? 'text-[#166534]' : 'text-[#B91C1C]'}`}>
                              {r.netAt50PaxPerLeg >= 0 ? '+' : ''}{r.netAt50PaxPerLeg.toLocaleString('en-PK')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {subTab === 'readiness' && (
            <div className="space-y-5">
              {/* Blocking & Warning Summary */}
              {activeOpp.readinessSummary.block.length > 0 && (
                <div className="p-4 rounded-md bg-[#FEF2F2] border border-[#FECACA] space-y-1.5">
                  <div className="text-xs font-bold text-[#991B1B] flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    Blocking Confirmation Gates ({activeOpp.readinessSummary.block.length})
                  </div>
                  {activeOpp.readinessSummary.block.map((b, i) => (
                    <div key={i} className="text-xs text-[#7F1D1D]">
                      <span className="font-mono-data font-bold">{b.rule}</span> — {b.message}
                    </div>
                  ))}
                </div>
              )}

              {activeOpp.readinessSummary.warn.length > 0 && (
                <div className="p-3.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] space-y-1">
                  {activeOpp.readinessSummary.warn.map((w, i) => (
                    <div key={i}>
                      <span className="font-mono-data font-bold">{w.rule}</span> — {w.message}
                    </div>
                  ))}
                </div>
              )}

              {/* Checklist Items */}
              <div className="space-y-2">
                {activeOpp.readinessChecks.map((chk) => (
                  <div
                    key={chk.code}
                    className="p-3 rounded border border-[#E7DFCF] bg-[#FAF8F4] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-[#0F294A] flex items-center gap-2">
                        <ClipboardCheck className="w-3.5 h-3.5 text-[#0F766E]" />
                        {chk.label}
                        <StatusBadge status={chk.status} />
                      </div>
                      {chk.evidenceNote && <div className="text-[#475569] mt-0.5">{chk.evidenceNote}</div>}
                    </div>
                    {canConfirm && (
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateReadiness(chk.code, 'passed', `Verified by staff on ${new Date().toISOString().slice(0, 10)}`)}
                          className="px-2.5 py-1 rounded bg-[#15803D] text-white font-semibold"
                        >
                          Pass
                        </button>
                        <button
                          type="button"
                          onClick={() => updateReadiness(chk.code, 'waived', 'Waived with documented risk note')}
                          className="px-2.5 py-1 rounded border border-[#B45309] text-[#92400E] bg-white font-semibold"
                        >
                          Waive
                        </button>
                        <button
                          type="button"
                          onClick={() => updateReadiness(chk.code, 'failed', 'Blocked pending operator/airport action')}
                          className="px-2.5 py-1 rounded border border-[#DC2626] text-[#991B1B] bg-white font-semibold"
                        >
                          Fail
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Human Confirmation & Cancellation Actions */}
              {canConfirm && activeOpp.status !== 'cancelled' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                  <form onSubmit={confirmFlight} className="p-4 rounded-md border border-[#0F766E] bg-[#F0FDFA] space-y-3">
                    <div className="font-bold text-sm text-[#0F294A] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                      Authorised Human Flight Confirmation
                    </div>
                    <p className="text-xs text-[#334155]">
                      Operating Airline: <strong>{activeOpp.operatorName ?? 'Unselected'}</strong>. Confirming locks pricing inputs and starts the 72h manifest countdown.
                    </p>
                    <textarea
                      required
                      minLength={10}
                      rows={2}
                      placeholder="Approver confirmation note (min 10 chars)..."
                      value={confirmNote}
                      onChange={(e) => setConfirmNote(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded text-xs bg-white"
                    />
                    <input
                      placeholder="Optional Lead-Time Override Reason (only if < 5 days before departure)"
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      className="w-full px-3 py-2 border border-[#CBD5E1] rounded text-xs bg-white"
                    />
                    <button
                      type="submit"
                      className="w-full py-2 text-xs font-semibold rounded bg-[#0F766E] text-white hover:bg-[#115E59]"
                    >
                      Confirm Charter Flight
                    </button>
                  </form>

                  <div className="p-4 rounded-md border border-[#FECACA] bg-[#FEF2F2] space-y-3">
                    <div className="font-bold text-sm text-[#991B1B] flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4" />
                      Cancel Flight Opportunity (UC-15)
                    </div>
                    <p className="text-xs text-[#7F1D1D]">
                      Cancelling releases reservations, generates refund/rollover requests where funds were paid, marks ground transfers for replanning, and logs passenger notifications.
                    </p>
                    <textarea
                      rows={2}
                      placeholder="Reason for cancellation (insufficient demand, operator rejection, weather)..."
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      className="w-full px-3 py-2 border border-[#FECACA] rounded text-xs bg-white"
                    />
                    <button
                      type="button"
                      onClick={cancelFlight}
                      className="w-full py-2 text-xs font-semibold rounded bg-[#B91C1C] text-white hover:bg-[#991B1B]"
                    >
                      Cancel Opportunity &amp; Trigger Refunds
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
