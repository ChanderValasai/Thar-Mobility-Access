import React, { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { apiRequest, formatDateTimePKT, formatPKR } from '../../lib/api.ts';
import { StatusBadge } from './AdminCoreModules.tsx';
import type {
  AuditLogRecord,
  DriverRecord,
  FlightOpportunityRecord,
  GroundTransferRecord,
  ManifestRecord,
  PassengerGroupRecord,
  PassengerInterestRecord,
  PassengerRecord,
  PaymentRecord,
  PickupPointRecord,
  RefundRecord,
  RegulatoryClearanceRecord,
  ReservationRecord,
  RoleCode,
  StaffUser,
  SupportTicketRecord,
  SystemSettingsRecord,
  TransferStatus,
  VehicleRecord,
} from '../../types/domain.ts';

function downloadCsv(filename: string, rows: string[][]) {
  const escaped = rows
    .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([escaped], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ============================================================================
// 7. INTERESTS, PASSENGERS & GROUPS (SCREENS 9 & 10)
// ============================================================================
export const PassengersGroupsView: React.FC<{
  canViewInterests: boolean;
  canManageInterests: boolean;
  canViewPassengers: boolean;
  canManagePassengers: boolean;
  canViewGroups: boolean;
  canManageGroups: boolean;
}> = ({
  canViewInterests,
  canManageInterests,
  canViewPassengers,
  canManagePassengers,
  canViewGroups,
  canManageGroups,
}) => {
  const [subTab, setSubTab] = useState<'interests' | 'passengers' | 'groups'>(
    canViewInterests ? 'interests' : canViewPassengers ? 'passengers' : 'groups',
  );
  const [interests, setInterests] = useState<PassengerInterestRecord[]>([]);
  const [passengers, setPassengers] = useState<PassengerRecord[]>([]);
  const [canReveal, setCanReveal] = useState(false);
  const [groups, setGroups] = useState<PassengerGroupRecord[]>([]);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [convertInt, setConvertInt] = useState<PassengerInterestRecord | null>(null);
  const [paxForm, setPaxForm] = useState({
    fullName: '',
    phone: '',
    dob: '',
    sex: 'M' as 'M' | 'F' | 'Other',
    cnic: '',
    email: '',
    specialAssistance: '',
  });

  const [revealTarget, setRevealTarget] = useState<{ id: string; name: string; field: 'cnic' | 'phone' } | null>(null);
  const [revealReason, setRevealReason] = useState('');
  const [revealedResult, setRevealedResult] = useState<{ name: string; field: string; value: string; notice: string } | null>(
    null,
  );

  const [grpForm, setGrpForm] = useState({
    name: '',
    type: 'institution' as 'institution' | 'event' | 'community' | 'sponsor',
    leadContactName: '',
    targetSize: 20,
  });

  const load = async () => {
    const jobs: Promise<void>[] = [];
    if (canViewInterests) {
      jobs.push(
        apiRequest<{ data: PassengerInterestRecord[] }>('/interests')
          .then((r) => setInterests(r.data))
          .catch(() => {}),
      );
    }
    if (canViewPassengers) {
      jobs.push(
        apiRequest<{ data: PassengerRecord[]; canRevealSensitive: boolean }>('/passengers')
          .then((r) => {
            setPassengers(r.data);
            setCanReveal(r.canRevealSensitive);
          })
          .catch(() => {}),
      );
    }
    if (canViewGroups) {
      jobs.push(
        apiRequest<{ data: PassengerGroupRecord[] }>('/groups')
          .then((r) => setGroups(r.data))
          .catch(() => {}),
      );
    }
    await Promise.all(jobs);
  };

  useEffect(() => {
    load();
  }, []);

  const verifyInterest = async (id: string) => {
    setMsg(null);
    try {
      await apiRequest(`/interests/${id}/verify`, { method: 'POST', body: {} });
      setMsg({ type: 'ok', text: 'Interest marked Verified via staff call-back.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Verification failed.' });
    }
  };

  const resolveDup = async (id: string, action: 'dismiss' | 'mark_withdrawn') => {
    setMsg(null);
    try {
      await apiRequest(`/interests/${id}/resolve-duplicate`, { method: 'POST', body: { action } });
      setMsg({ type: 'ok', text: `Duplicate flag resolved (${action.replace('_', ' ')}).` });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to resolve duplicate.' });
    }
  };

  const createPassenger = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/passengers', {
        method: 'POST',
        body: {
          interestId: convertInt?.id ?? null,
          fullName: paxForm.fullName,
          phone: paxForm.phone,
          dob: paxForm.dob || null,
          sex: paxForm.sex,
          idType: paxForm.cnic ? 'CNIC' : null,
          cnic: paxForm.cnic || null,
          email: paxForm.email || null,
          specialAssistance: paxForm.specialAssistance || null,
        },
      });
      setConvertInt(null);
      setPaxForm({ fullName: '', phone: '', dob: '', sex: 'M', cnic: '', email: '', specialAssistance: '' });
      setMsg({
        type: 'ok',
        text: 'Passenger master record created with AES-256-GCM field encryption and masked display.',
      });
      setSubTab('passengers');
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create passenger.' });
    }
  };

  const handleReveal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revealTarget) return;
    setMsg(null);
    try {
      const res = await apiRequest<{ data: { field: string; value: string; notice: string } }>(
        `/passengers/${revealTarget.id}/reveal`,
        {
          method: 'POST',
          body: { field: revealTarget.field, reason: revealReason },
        },
      );
      setRevealedResult({
        name: revealTarget.name,
        field: res.data.field.toUpperCase(),
        value: res.data.value,
        notice: res.data.notice,
      });
      setRevealTarget(null);
      setRevealReason('');
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Reveal denied.' });
    }
  };

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/groups', {
        method: 'POST',
        body: { ...grpForm, targetSize: Number(grpForm.targetSize) },
      });
      setGrpForm({ name: '', type: 'institution', leadContactName: '', targetSize: 20 });
      setMsg({ type: 'ok', text: 'Passenger group created.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to create group.' });
    }
  };

  const addMemberToGroup = async (groupId: string, passengerId: string) => {
    if (!passengerId) return;
    setMsg(null);
    try {
      await apiRequest(`/groups/${groupId}/members`, {
        method: 'POST',
        body: { passengerId, legNeed: 'both' },
      });
      setMsg({ type: 'ok', text: 'Passenger added to group.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to add member.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Passenger Interests, Master Records &amp; Groups</h1>
          <p className="text-sm text-[#475569]">
            Interests hold no CNIC (FR-PAX-02). Passenger identity fields are AES-256-GCM encrypted, masked by default, and audit-logged on reveal (FR-SEC-04).
          </p>
        </div>
        <div className="flex gap-1.5">
          {canViewInterests && (
            <button
              type="button"
              onClick={() => setSubTab('interests')}
              className={`px-3 py-1.5 text-xs font-semibold rounded ${
                subTab === 'interests' ? 'bg-[#0F294A] text-white' : 'bg-white border border-[#E7DFCF]'
              }`}
            >
              Interests ({interests.length})
            </button>
          )}
          {canViewPassengers && (
            <button
              type="button"
              onClick={() => setSubTab('passengers')}
              className={`px-3 py-1.5 text-xs font-semibold rounded ${
                subTab === 'passengers' ? 'bg-[#0F294A] text-white' : 'bg-white border border-[#E7DFCF]'
              }`}
            >
              Passengers ({passengers.length})
            </button>
          )}
          {canViewGroups && (
            <button
              type="button"
              onClick={() => setSubTab('groups')}
              className={`px-3 py-1.5 text-xs font-semibold rounded ${
                subTab === 'groups' ? 'bg-[#0F294A] text-white' : 'bg-white border border-[#E7DFCF]'
              }`}
            >
              Groups ({groups.length})
            </button>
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

      {revealedResult && (
        <div className="p-4 rounded-md bg-[#FFFBEB] border border-[#F59E0B] flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm">
            <div className="font-bold text-[#92400E]">
              Revealed {revealedResult.field} for {revealedResult.name}:{' '}
              <span className="font-mono-data text-[#0F294A] bg-white px-2 py-0.5 rounded border">
                {revealedResult.value}
              </span>
            </div>
            <div className="text-xs text-[#78350F] mt-0.5">{revealedResult.notice}</div>
          </div>
          <button
            type="button"
            onClick={() => setRevealedResult(null)}
            className="px-3 py-1 text-xs font-semibold rounded border border-[#92400E] text-[#92400E] bg-white"
          >
            Hide Value
          </button>
        </div>
      )}

      {/* Subtab: Interests */}
      {subTab === 'interests' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E7DFCF] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF8F4] border-b border-[#E7DFCF] uppercase text-[#475569]">
                  <tr>
                    <th className="p-3">Ref &amp; Traveller</th>
                    <th className="p-3">Route &amp; Period</th>
                    <th className="p-3">Purpose / Segment</th>
                    <th className="p-3">Count</th>
                    <th className="p-3">Status &amp; Flags</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DFCF]">
                  {interests.map((item) => (
                    <tr key={item.id} className="hover:bg-[#FAF8F4]">
                      <td className="p-3">
                        <div className="font-mono-data font-bold text-[#0F294A]">{item.reference}</div>
                        <div className="font-semibold text-[#0F172A] mt-0.5">{item.fullName}</div>
                        <div className="text-[#64748B] font-mono-data">{item.phoneMasked} · {item.language.toUpperCase()}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-medium">{item.routeLabel}</div>
                        <div className="text-[#64748B]">{item.preferredFrom} to {item.preferredTo}</div>
                      </td>
                      <td className="p-3">
                        <div>{item.travelPurpose}</div>
                        <div className="text-[#64748B] capitalize">{item.segment.replace(/_/g, ' ')}</div>
                      </td>
                      <td className="p-3 tabular-nums font-bold">{item.travellerCount}</td>
                      <td className="p-3 space-y-1">
                        <StatusBadge status={item.status} />
                        {item.possibleDuplicateOf && !item.duplicateResolved && (
                          <div className="text-[11px] font-semibold text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 rounded">
                            Possible dup of {item.possibleDuplicateOf} (hidden from public)
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                        {canManageInterests && item.status === 'registered' && (
                          <button
                            type="button"
                            onClick={() => verifyInterest(item.id)}
                            className="px-2 py-1 rounded bg-[#0F766E] text-white font-semibold"
                          >
                            Verify Call-Back
                          </button>
                        )}
                        {canManageInterests && item.possibleDuplicateOf && !item.duplicateResolved && (
                          <>
                            <button
                              type="button"
                              onClick={() => resolveDup(item.id, 'dismiss')}
                              className="px-2 py-1 rounded border border-[#CBD5E1] bg-white font-semibold"
                            >
                              Dismiss Dup
                            </button>
                            <button
                              type="button"
                              onClick={() => resolveDup(item.id, 'mark_withdrawn')}
                              className="px-2 py-1 rounded bg-[#B91C1C] text-white font-semibold"
                            >
                              Withdraw Dup
                            </button>
                          </>
                        )}
                        {canManagePassengers && item.status !== 'converted' && item.status !== 'withdrawn' && (
                          <button
                            type="button"
                            onClick={() => {
                              setConvertInt(item);
                              setPaxForm({
                                fullName: item.fullName,
                                phone: '0300-0000000',
                                dob: '',
                                sex: 'M',
                                cnic: '',
                                email: '',
                                specialAssistance: '',
                              });
                            }}
                            className="px-2 py-1 rounded bg-[#0F294A] text-white font-semibold"
                          >
                            Convert to Passenger
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {convertInt && (
            <form onSubmit={createPassenger} className="bg-white border-2 border-[#0F294A] rounded-lg p-5 grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="md:col-span-3">
                <div className="font-bold text-[#0F294A]">Convert Interest {convertInt.reference} to Passenger Master Record</div>
                <p className="text-xs text-[#475569] mt-0.5">
                  CNIC is collected only when assigning to a group/manifest profile. Validated by 13-digit format check only — no government identity verification API is assumed (FR-SEC-12).
                </p>
              </div>
              <input
                required
                placeholder="Full Name as on ID *"
                value={paxForm.fullName}
                onChange={(e) => setPaxForm({ ...paxForm, fullName: e.target.value })}
                className="px-3 py-2 border rounded text-sm"
              />
              <input
                required
                placeholder="Verified Mobile (+92 3XX or 03XX) *"
                value={paxForm.phone}
                onChange={(e) => setPaxForm({ ...paxForm, phone: e.target.value })}
                className="px-3 py-2 border rounded text-sm"
              />
              <input
                placeholder="CNIC (13 digits, optional until manifest)"
                value={paxForm.cnic}
                onChange={(e) => setPaxForm({ ...paxForm, cnic: e.target.value })}
                className="px-3 py-2 border rounded text-sm font-mono-data"
              />
              <input
                type="date"
                value={paxForm.dob}
                onChange={(e) => setPaxForm({ ...paxForm, dob: e.target.value })}
                className="px-3 py-2 border rounded text-sm"
              />
              <select
                value={paxForm.sex}
                onChange={(e) => setPaxForm({ ...paxForm, sex: e.target.value as 'M' | 'F' | 'Other' })}
                className="px-3 py-2 border rounded text-sm bg-white"
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
                <option value="Other">Other</option>
              </select>
              <input
                placeholder="Special Assistance Notes (optional)"
                value={paxForm.specialAssistance}
                onChange={(e) => setPaxForm({ ...paxForm, specialAssistance: e.target.value })}
                className="px-3 py-2 border rounded text-sm"
              />
              <div className="md:col-span-3 flex gap-2">
                <button type="submit" className="px-4 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white">
                  Create Encrypted Passenger Record
                </button>
                <button
                  type="button"
                  onClick={() => setConvertInt(null)}
                  className="px-4 py-2 text-xs border rounded"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Subtab: Passengers */}
      {subTab === 'passengers' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E7DFCF] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF8F4] border-b border-[#E7DFCF] uppercase text-[#475569]">
                  <tr>
                    <th className="p-3">Passenger Name</th>
                    <th className="p-3">DOB / Sex</th>
                    <th className="p-3">CNIC (Masked)</th>
                    <th className="p-3">Phone (Masked)</th>
                    <th className="p-3">Special Assistance</th>
                    <th className="p-3 text-right">Sensitive Reveal (Audited)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DFCF]">
                  {passengers.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAF8F4]">
                      <td className="p-3 font-semibold text-[#0F294A]">{p.fullName}</td>
                      <td className="p-3">{p.dob ?? 'Missing'} / {p.sex ?? '—'}</td>
                      <td className="p-3 font-mono-data">{p.cnicMasked ?? 'Not recorded'}</td>
                      <td className="p-3 font-mono-data">{p.phoneMasked}</td>
                      <td className="p-3">{p.specialAssistance ?? 'None'}</td>
                      <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                        {canReveal ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setRevealTarget({ id: p.id, name: p.fullName, field: 'cnic' })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#B45309] text-[#92400E] bg-[#FFFBEB] font-semibold"
                            >
                              <Eye className="w-3 h-3" /> Reveal CNIC
                            </button>
                            <button
                              type="button"
                              onClick={() => setRevealTarget({ id: p.id, name: p.fullName, field: 'phone' })}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#CBD5E1] bg-white font-semibold"
                            >
                              <Eye className="w-3 h-3" /> Phone
                            </button>
                          </>
                        ) : (
                          <span className="text-[#64748B] italic">Restricted to CA / OM</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {revealTarget && (
            <form onSubmit={handleReveal} className="bg-[#FFFBEB] border border-[#F59E0B] rounded-lg p-5 space-y-3">
              <div className="font-bold text-[#92400E] text-sm">
                Audit-Logged Reveal Request: {revealTarget.field.toUpperCase()} for {revealTarget.name}
              </div>
              <p className="text-xs text-[#78350F]">
                FR-SEC-04 requires a specific operational reason (min 10 characters). Your user ID, IP address, timestamp, and reason are permanently written to the append-only audit log.
              </p>
              <input
                required
                minLength={10}
                placeholder="Reason (e.g. Verifying passenger CNIC prior to ASF manifest submission)..."
                value={revealReason}
                onChange={(e) => setRevealReason(e.target.value)}
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded text-sm bg-white"
              />
              <div className="flex gap-2">
                <button type="submit" className="px-4 py-2 text-xs font-semibold rounded bg-[#0F294A] text-white">
                  Log &amp; Reveal Once
                </button>
                <button
                  type="button"
                  onClick={() => setRevealTarget(null)}
                  className="px-4 py-2 text-xs border rounded bg-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Subtab: Groups */}
      {subTab === 'groups' && (
        <div className="space-y-4">
          {canManageGroups && (
            <form onSubmit={createGroup} className="bg-white border border-[#E7DFCF] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-5 gap-3">
              <input
                required
                placeholder="Group Name (e.g. Diwali Community Group)"
                value={grpForm.name}
                onChange={(e) => setGrpForm({ ...grpForm, name: e.target.value })}
                className="sm:col-span-2 px-3 py-2 border rounded text-xs"
              />
              <select
                value={grpForm.type}
                onChange={(e) => setGrpForm({ ...grpForm, type: e.target.value as typeof grpForm.type })}
                className="px-3 py-2 border rounded text-xs bg-white"
              >
                <option value="institution">Institution</option>
                <option value="event">Event (Eid/Holi/Diwali)</option>
                <option value="community">Community</option>
                <option value="sponsor">Sponsor</option>
              </select>
              <input
                required
                placeholder="Group Lead Contact"
                value={grpForm.leadContactName}
                onChange={(e) => setGrpForm({ ...grpForm, leadContactName: e.target.value })}
                className="px-3 py-2 border rounded text-xs"
              />
              <button type="submit" className="px-3 py-2 text-xs font-semibold rounded bg-[#0F294A] text-white">
                + Create Group
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groups.map((g) => (
              <div key={g.id} className="bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-[#0F294A] flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#0F766E]" />
                      {g.name}
                    </div>
                    <div className="text-xs text-[#64748B] capitalize">
                      {g.type} · Lead: {g.leadContactName} · Target: {g.targetSize} seats
                    </div>
                  </div>
                  <StatusBadge status={g.status} />
                </div>
                <div className="text-xs">
                  <div className="font-semibold text-[#334155] mb-1">Members ({g.members.length})</div>
                  {g.members.length === 0 ? (
                    <div className="text-[#64748B]">No members assigned yet.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {g.members.map((m) => (
                        <span key={m.passengerId} className="px-2 py-0.5 rounded bg-[#FAF8F4] border border-[#E7DFCF]">
                          {m.passengerName} ({m.legNeed})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {g.sponsoredSeats.length > 0 && (
                  <div className="p-2.5 rounded bg-[#F0FDFA] border border-[#99F6E4] text-xs text-[#115E59]">
                    <strong>Sponsored Community Seats:</strong>{' '}
                    {g.sponsoredSeats.map((s) => `${s.seats} seats by ${s.sponsorName} (${s.conditions})`).join('; ')}
                  </div>
                )}
                {canManageGroups && passengers.length > 0 && (
                  <div className="pt-1 flex gap-2">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) addMemberToGroup(g.id, e.target.value);
                        e.target.value = '';
                      }}
                      className="flex-1 px-2.5 py-1.5 border rounded text-xs bg-white"
                    >
                      <option value="">+ Add passenger to group...</option>
                      {passengers.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.fullName} ({p.phoneMasked})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 8. MODE-GATED RESERVATIONS, APPEND-ONLY PAYMENTS & REFUNDS (SCREENS 11 & 12)
// ============================================================================
export const ReservationsFinanceView: React.FC<{
  canManageReservations: boolean;
  canViewPayments: boolean;
  canManagePayments: boolean;
}> = ({ canManageReservations, canViewPayments, canManagePayments }) => {
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [opportunities, setOpportunities] = useState<FlightOpportunityRecord[]>([]);
  const [passengers, setPassengers] = useState<PassengerRecord[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [paymentCollectionEnabled, setPaymentCollectionEnabled] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [resForm, setResForm] = useState({
    opportunityId: '',
    passengerId: '',
    leg: 'outbound' as 'outbound' | 'return',
    fareCategory: 'full' as 'full' | 'community' | 'sponsored',
    fareAmount: 0,
  });

  const [payForm, setPayForm] = useState({
    reservationId: '',
    amount: 0,
    method: 'institution_direct' as 'bank_transfer' | 'cash_office' | 'institution_direct' | 'partner_agency',
    reference: '',
  });

  const [refundPreview, setRefundPreview] = useState<{
    paid: number;
    deduction: number;
    refundable: number;
    options: string[];
    termsApplied: string;
  } | null>(null);

  const load = async () => {
    const [rRes, oRes, pRes] = await Promise.all([
      apiRequest<{ data: ReservationRecord[] }>('/reservations').catch(() => ({ data: [] })),
      apiRequest<{ data: FlightOpportunityRecord[] }>('/flight-opportunities').catch(() => ({ data: [] })),
      apiRequest<{ data: PassengerRecord[] }>('/passengers').catch(() => ({ data: [] })),
    ]);
    setReservations(rRes.data);
    setOpportunities(oRes.data);
    setPassengers(pRes.data);
    if (!resForm.opportunityId && oRes.data[0]) setResForm((f) => ({ ...f, opportunityId: oRes.data[0].id }));
    if (!resForm.passengerId && pRes.data[0]) setResForm((f) => ({ ...f, passengerId: pRes.data[0].id }));
    if (!payForm.reservationId && rRes.data[0]) setPayForm((f) => ({ ...f, reservationId: rRes.data[0].id }));

    if (canViewPayments) {
      const payRes = await apiRequest<{
        data: PaymentRecord[];
        refunds: RefundRecord[];
        paymentCollectionEnabled: boolean;
      }>('/payments').catch(() => ({ data: [], refunds: [], paymentCollectionEnabled: false }));
      setPayments(payRes.data);
      setRefunds(payRes.refunds);
      setPaymentCollectionEnabled(payRes.paymentCollectionEnabled);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await apiRequest<{ data: ReservationRecord }>('/reservations', {
        method: 'POST',
        body: { ...resForm, fareAmount: Number(resForm.fareAmount) },
      });
      setMsg({
        type: 'ok',
        text: `Reservation ${res.data.reference} created under Mode ${res.data.mode} (Operating Airline: ${res.data.operatingAirline}).`,
      });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Reservation blocked.' });
    }
  };

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/payments', {
        method: 'POST',
        body: { ...payForm, amount: Number(payForm.amount) },
      });
      setPayForm((f) => ({ ...f, amount: 0, reference: '' }));
      setMsg({ type: 'ok', text: 'Receipt recorded in append-only payments ledger.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Payment blocked.' });
    }
  };

  const reversePayment = async (paymentId: string) => {
    setMsg(null);
    try {
      await apiRequest(`/payments/${paymentId}/reverse`, {
        method: 'POST',
        body: { reason: 'Reversed by Finance Manager (bounced / corrected entry)' },
      });
      setMsg({ type: 'ok', text: 'Negative reversal entry appended. Original receipt preserved.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Reversal failed.' });
    }
  };

  const reconcilePayment = async (paymentId: string) => {
    setMsg(null);
    try {
      await apiRequest(`/payments/${paymentId}/reconcile`, {
        method: 'POST',
        body: { statementRef: `STMT-${new Date().toISOString().slice(0, 10)}` },
      });
      setMsg({ type: 'ok', text: 'Payment marked reconciled against bank statement.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Reconciliation failed.' });
    }
  };

  const previewRefund = async (reservationId: string) => {
    try {
      const res = await apiRequest<{ data: typeof refundPreview }>('/refunds/preview', {
        method: 'POST',
        body: { reservationId, trigger: 'PASSENGER_CANCELLED' },
      });
      setRefundPreview(res.data);
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Preview unavailable.' });
    }
  };

  const approveRefund = async (ref: RefundRecord) => {
    setMsg(null);
    try {
      await apiRequest(`/refunds/${ref.id}/approve`, {
        method: 'POST',
        body: {
          amountApproved: ref.amountCalculated,
          payoutReference: `PAYOUT-${Date.now().toString().slice(-6)}`,
        },
      });
      setMsg({ type: 'ok', text: `Refund ${ref.reservationRef} approved and marked executed.` });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Refund approval blocked.' });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F294A]">Mode-Gated Reservations, Payments &amp; Refunds</h1>
        <p className="text-sm text-[#475569]">
          Supports Mode A (Institution direct), Mode B (Licensed Agency Partner), and Clearance-Gated Mode C. Financial ledger is strictly append-only; card data is never stored (FR-PAY-16).
        </p>
      </div>

      {/* Prominent Mode & Payment Collection Gating Banner */}
      <div className="p-4 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3">
        <Lock className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
        <div className="text-xs text-[#78350F] space-y-1">
          <div className="font-bold text-sm text-[#92400E]">
            {paymentCollectionEnabled
              ? 'Company Payment Collection (Mode C) is ENABLED under an active regulatory clearance.'
              : 'Payment collection is not enabled for company-collected flights (Mode C & Company Payments OFF by default).'}
          </div>
          <p>
            During the closed-group pilot, Mode A holds seat assignments while the institution contracts and pays the licensed airline directly. Mode B tracks bookings managed by a licensed travel agency partner.
          </p>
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

      {/* Create Reservation (tests Mode C 403 & Capacity Guard 409) */}
      {canManageReservations && (
        <form onSubmit={createReservation} className="bg-white border border-[#E7DFCF] rounded-lg p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="md:col-span-5 text-sm font-bold text-[#0F294A]">Create Closed-Group Reservation</div>
          <select
            value={resForm.opportunityId}
            onChange={(e) => setResForm({ ...resForm, opportunityId: e.target.value })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            {opportunities.map((o) => (
              <option key={o.id} value={o.id}>
                {o.reference} (Mode {o.reservationMode}, {o.status})
              </option>
            ))}
          </select>
          <select
            value={resForm.passengerId}
            onChange={(e) => setResForm({ ...resForm, passengerId: e.target.value })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            {passengers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
          <select
            value={resForm.leg}
            onChange={(e) => setResForm({ ...resForm, leg: e.target.value as 'outbound' | 'return' })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            <option value="outbound">Outbound Leg</option>
            <option value="return">Return Leg</option>
          </select>
          <select
            value={resForm.fareCategory}
            onChange={(e) => setResForm({ ...resForm, fareCategory: e.target.value as 'full' | 'community' | 'sponsored' })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            <option value="full">Full Fare</option>
            <option value="community">Community Fare</option>
            <option value="sponsored">Sponsored Seat</option>
          </select>
          <button type="submit" className="px-3 py-2 text-xs font-semibold rounded bg-[#0F294A] text-white">
            Hold / Assign Seat
          </button>
        </form>
      )}

      {/* Reservations Table */}
      <div className="bg-white border border-[#E7DFCF] rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E7DFCF] font-bold text-sm text-[#0F294A]">
          Reservations ({reservations.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF8F4] border-b border-[#E7DFCF] uppercase text-[#475569]">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Passenger &amp; Leg</th>
                <th className="p-3">Operating Airline &amp; Mode</th>
                <th className="p-3">Status</th>
                <th className="p-3">Net Paid / Fare</th>
                <th className="p-3 text-right">Refund Calc</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DFCF]">
              {reservations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#64748B]">
                    No reservations recorded yet. Move an opportunity to Demand Collection and assign a passenger.
                  </td>
                </tr>
              ) : (
                reservations.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 font-mono-data font-bold text-[#0F294A]">
                      {r.reference}
                      <div className="text-[11px] font-normal text-[#64748B]">{r.opportunityRef}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold">{r.passengerName}</div>
                      <div className="text-[#64748B] capitalize">{r.leg} · {r.fareCategory}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-[#0F294A]">{r.operatingAirline}</div>
                      <div className="text-[11px] text-[#64748B]">Mode {r.mode} · {r.conditionsOfCarriageRef}</div>
                    </td>
                    <td className="p-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="p-3 tabular-nums">
                      <div>{formatPKR(r.amountPaid)} / {formatPKR(r.fareAmount)}</div>
                      <StatusBadge status={r.paymentStatus} />
                    </td>
                    <td className="p-3 text-right">
                      {canManagePayments && (
                        <button
                          type="button"
                          onClick={() => previewRefund(r.id)}
                          className="px-2.5 py-1 rounded border border-[#CBD5E1] bg-white font-semibold"
                        >
                          Preview Refund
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

      {refundPreview && (
        <div className="p-4 rounded-md bg-[#F0FDFA] border border-[#99F6E4] text-xs text-[#115E59] space-y-1">
          <div className="font-bold">Refund / Rollover Preview (Not Saved)</div>
          <div>
            Net Paid: <strong>{formatPKR(refundPreview.paid)}</strong> · Deduction: <strong>{formatPKR(refundPreview.deduction)}</strong> · Refundable: <strong>{formatPKR(refundPreview.refundable)}</strong>
          </div>
          <div>Options: {refundPreview.options.join(' / ')} · {refundPreview.termsApplied}</div>
        </div>
      )}

      {/* Payments & Refunds (Visible to FM & CA) */}
      {canViewPayments && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-4">
            <div className="font-bold text-sm text-[#0F294A]">Append-Only Payments Ledger ({payments.length})</div>
            {canManagePayments && reservations.length > 0 && (
              <form onSubmit={recordPayment} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 rounded bg-[#FAF8F4] border border-[#E7DFCF]">
                <select
                  value={payForm.reservationId}
                  onChange={(e) => setPayForm({ ...payForm, reservationId: e.target.value })}
                  className="px-2 py-1.5 border rounded text-xs bg-white"
                >
                  {reservations.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.reference} (Mode {r.mode})
                    </option>
                  ))}
                </select>
                <input
                  required
                  type="number"
                  min={1}
                  placeholder="Amount (PKR)"
                  value={payForm.amount || ''}
                  onChange={(e) => setPayForm({ ...payForm, amount: Number(e.target.value) })}
                  className="px-2 py-1.5 border rounded text-xs bg-white"
                />
                <select
                  value={payForm.method}
                  onChange={(e) => setPayForm({ ...payForm, method: e.target.value as typeof payForm.method })}
                  className="px-2 py-1.5 border rounded text-xs bg-white"
                >
                  <option value="institution_direct">Institution Direct</option>
                  <option value="partner_agency">Licensed Agency Partner</option>
                  <option value="bank_transfer">Bank Transfer (Customer Acct)</option>
                  <option value="cash_office">Cash Office</option>
                </select>
                <input
                  required
                  placeholder="Receipt Ref *"
                  value={payForm.reference}
                  onChange={(e) => setPayForm({ ...payForm, reference: e.target.value })}
                  className="px-2 py-1.5 border rounded text-xs bg-white"
                />
                <button type="submit" className="sm:col-span-4 py-1.5 text-xs font-semibold rounded bg-[#0F766E] text-white">
                  Append Payment Receipt
                </button>
              </form>
            )}
            <div className="space-y-2">
              {payments.length === 0 ? (
                <p className="text-xs text-[#64748B]">No receipts recorded yet.</p>
              ) : (
                payments.map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded border border-[#E7DFCF] flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono-data font-bold text-[#0F294A]">{p.reference}</span> ·{' '}
                      <span className={`font-bold tabular-nums ${p.amount < 0 ? 'text-[#B91C1C]' : 'text-[#166534]'}`}>
                        {formatPKR(p.amount)}
                      </span>
                      <div className="text-[#64748B]">
                        {p.reservationRef} · {p.method.replace('_', ' ')} · Recorded by {p.recordedBy}
                        {p.statementRef && ` · Reconciled (${p.statementRef})`}
                      </div>
                    </div>
                    {canManagePayments && p.amount > 0 && (
                      <div className="flex gap-1.5">
                        {!p.reconciledAt && (
                          <button
                            type="button"
                            onClick={() => reconcilePayment(p.id)}
                            className="px-2 py-1 rounded border border-[#0F766E] text-[#0F766E] font-semibold"
                          >
                            Reconcile
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => reversePayment(p.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#DC2626] text-[#991B1B] font-semibold"
                        >
                          <RotateCcw className="w-3 h-3" /> Reverse
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-3">
            <div className="font-bold text-sm text-[#0F294A]">Refund &amp; Rollover Queue ({refunds.length})</div>
            {refunds.length === 0 ? (
              <p className="text-xs text-[#64748B]">No refund or rollover requests pending.</p>
            ) : (
              refunds.map((rf) => (
                <div key={rf.id} className="p-3 rounded border border-[#E7DFCF] bg-[#FAF8F4] text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-data font-bold text-[#0F294A]">{rf.reservationRef}</span>
                    <StatusBadge status={rf.status} />
                  </div>
                  <div>
                    Calculated: <strong className="tabular-nums">{formatPKR(rf.amountCalculated)}</strong> · Trigger: {rf.trigger}
                  </div>
                  <div className="text-[#475569]">{rf.reason}</div>
                  {canManagePayments && rf.status === 'requested' && (
                    <button
                      type="button"
                      onClick={() => approveRefund(rf)}
                      className="px-3 py-1 rounded bg-[#0F294A] text-white font-semibold"
                    >
                      Approve &amp; Record Payout
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 9. VERSIONED PASSENGER MANIFESTS (SCREEN 13 — TC-16, TC-17, TC-18)
// ============================================================================
export const ManifestsView: React.FC<{ canManage: boolean }> = ({ canManage }) => {
  const [manifests, setManifests] = useState<ManifestRecord[]>([]);
  const [canExport, setCanExport] = useState(false);
  const [opportunities, setOpportunities] = useState<FlightOpportunityRecord[]>([]);
  const [selectedOppId, setSelectedOppId] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [subTarget, setSubTarget] = useState<string | null>(null);
  const [subForm, setSubForm] = useState({
    recipientType: 'operator' as 'operator' | 'airport' | 'asf',
    method: 'email' as 'email' | 'hand_delivery' | 'portal',
    acknowledgementRef: '',
  });

  const load = async () => {
    const [mRes, oRes] = await Promise.all([
      apiRequest<{ data: ManifestRecord[]; canExport: boolean }>('/manifests'),
      apiRequest<{ data: FlightOpportunityRecord[] }>('/flight-opportunities').catch(() => ({ data: [] })),
    ]);
    setManifests(mRes.data);
    setCanExport(mRes.canExport);
    setOpportunities(oRes.data);
    if (!selectedOppId && oRes.data[0]) setSelectedOppId(oRes.data[0].id);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const generateManifest = async () => {
    if (!selectedOppId) return;
    setMsg(null);
    try {
      const res = await apiRequest<{ data: ManifestRecord }>(`/flight-opportunities/${selectedOppId}/manifests`, {
        method: 'POST',
        body: {},
      });
      setMsg({
        type: 'ok',
        text: `Generated Manifest v${res.data.version} (SHA-256: ${res.data.contentSha256.slice(0, 12)}...). Previous versions marked superseded.`,
      });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Generation failed.' });
    }
  };

  const approveManifest = async (id: string) => {
    setMsg(null);
    try {
      await apiRequest(`/manifests/${id}/approve`, { method: 'POST', body: {} });
      setMsg({ type: 'ok', text: 'Manifest approved and locked.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Approval failed.' });
    }
  };

  const submitManifest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subTarget) return;
    setMsg(null);
    try {
      await apiRequest(`/manifests/${subTarget}/submissions`, {
        method: 'POST',
        body: subForm,
      });
      setSubTarget(null);
      setSubForm({ recipientType: 'operator', method: 'email', acknowledgementRef: '' });
      setMsg({ type: 'ok', text: 'External submission recorded with acknowledgement reference.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Submission log failed.' });
    }
  };

  const exportManifest = async (id: string, format: 'csv' | 'pdf') => {
    setMsg(null);
    try {
      const res = await apiRequest<{ data: { manifest: ManifestRecord; watermark: string } }>(`/manifests/${id}/export`);
      const { manifest, watermark } = res.data;
      if (format === 'csv') {
        downloadCsv(`manifest-${manifest.opportunityRef}-v${manifest.version}.csv`, [
          ['WATERMARK', watermark],
          ['Full Name', 'DOB', 'Sex', 'ID Type', 'CNIC (Masked)', 'Phone (Masked)', 'Leg', 'Validation Issues'],
          ...manifest.passengers.map((p) => [
            p.fullName,
            p.dob ?? '',
            p.sex ?? '',
            p.idType ?? '',
            p.cnicMasked ?? '',
            p.phoneMasked,
            p.leg,
            p.validationIssues.join('; '),
          ]),
        ]);
      } else {
        const doc = new jsPDF();
        doc.setFontSize(13);
        doc.setTextColor(15, 41, 74);
        doc.text(`Thar Air Access — Passenger Manifest v${manifest.version}`, 14, 16);
        doc.setFontSize(8);
        doc.setTextColor(153, 27, 27);
        doc.text(watermark, 14, 23);
        doc.setTextColor(51, 65, 85);
        doc.text(
          `Opportunity: ${manifest.opportunityRef} | Operating Airline: ${manifest.operatingAirline} | SHA-256: ${manifest.contentSha256.slice(0, 16)}`,
          14,
          29,
        );
        autoTable(doc, {
          startY: 34,
          head: [['Name', 'DOB', 'Sex', 'ID (Masked)', 'Phone', 'Leg', 'Validation']],
          body: manifest.passengers.map((p) => [
            p.fullName,
            p.dob ?? 'Missing',
            p.sex ?? '—',
            p.cnicMasked ?? 'Missing',
            p.phoneMasked,
            p.leg,
            p.validationIssues.length ? p.validationIssues.join(', ') : 'OK',
          ]),
          styles: { fontSize: 8 },
          headStyles: { fillColor: [15, 41, 74] },
        });
        doc.save(`manifest-${manifest.opportunityRef}-v${manifest.version}.pdf`);
      }
      setMsg({ type: 'ok', text: `Watermarked ${format.toUpperCase()} manifest exported and audit-logged.` });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Export denied.' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Versioned Passenger Manifests (T-72h)</h1>
          <p className="text-sm text-[#475569]">
            Immutable versioned snapshots with SHA-256 hashes, field validation, external submission logs (Operator, PAA, ASF), and watermarked exports. Every view/export is audit-logged.
          </p>
        </div>
        {canManage && opportunities.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value={selectedOppId}
              onChange={(e) => setSelectedOppId(e.target.value)}
              className="min-h-[40px] px-3 py-1.5 border rounded-md text-xs bg-white font-mono-data"
            >
              {opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.reference} ({o.status})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={generateManifest}
              className="px-3.5 py-2 text-xs font-semibold rounded-md bg-[#0F294A] text-white"
            >
              Generate Snapshot Version
            </button>
          </div>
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
          {msg.text}
        </div>
      )}

      {manifests.length === 0 ? (
        <div className="bg-white border border-[#E7DFCF] rounded-lg p-8 text-center text-sm text-[#475569]">
          No manifest versions generated yet. Select a flight opportunity above and generate a draft manifest snapshot.
        </div>
      ) : (
        <div className="space-y-4">
          {manifests.map((m) => (
            <div key={m.id} className="bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-data font-bold text-[#0F294A]">
                      {m.opportunityRef} — Manifest v{m.version}
                    </span>
                    <StatusBadge status={m.status} />
                  </div>
                  <div className="text-xs text-[#475569] mt-0.5">
                    Operating Airline: <strong>{m.operatingAirline}</strong> · Generated by {m.generatedBy} ({formatDateTimePKT(m.generatedAt)})
                  </div>
                  <div className="text-[11px] font-mono-data text-[#64748B] mt-0.5">
                    SHA-256: {m.contentSha256}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canManage && m.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => approveManifest(m.id)}
                      className="px-3 py-1.5 text-xs font-semibold rounded bg-[#15803D] text-white"
                    >
                      Approve Snapshot
                    </button>
                  )}
                  {canManage && (m.status === 'approved' || m.status === 'submitted') && (
                    <button
                      type="button"
                      onClick={() => setSubTarget(m.id)}
                      className="px-3 py-1.5 text-xs font-semibold rounded border border-[#0F294A] text-[#0F294A] bg-white"
                    >
                      Record Submission (Operator/PAA/ASF)
                    </button>
                  )}
                  {canExport ? (
                    <>
                      <button
                        type="button"
                        onClick={() => exportManifest(m.id, 'pdf')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded bg-[#0F766E] text-white"
                      >
                        <Download className="w-3.5 h-3.5" /> Watermarked PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => exportManifest(m.id, 'csv')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded border border-[#0F766E] text-[#0F766E] bg-white"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" /> CSV
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-[#64748B] italic self-center">Export requires manifest.export (OM/CA)</span>
                  )}
                </div>
              </div>

              {/* Passenger snapshot rows */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border border-[#E7DFCF]">
                  <thead className="bg-[#FAF8F4] text-[#475569]">
                    <tr>
                      <th className="p-2.5">Passenger</th>
                      <th className="p-2.5">DOB / Sex</th>
                      <th className="p-2.5">CNIC (Masked)</th>
                      <th className="p-2.5">Leg</th>
                      <th className="p-2.5">Validation Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7DFCF]">
                    {m.passengers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-3 text-center text-[#64748B]">
                          No active reservations on this opportunity at snapshot time.
                        </td>
                      </tr>
                    ) : (
                      m.passengers.map((p) => (
                        <tr key={`${p.passengerId}-${p.leg}`}>
                          <td className="p-2.5 font-semibold">{p.fullName}</td>
                          <td className="p-2.5">{p.dob ?? 'Missing'} / {p.sex ?? '—'}</td>
                          <td className="p-2.5 font-mono-data">{p.cnicMasked ?? 'Missing'}</td>
                          <td className="p-2.5 capitalize">{p.leg}</td>
                          <td className="p-2.5">
                            {p.validationIssues.length === 0 ? (
                              <span className="text-[#166534] font-semibold">Valid</span>
                            ) : (
                              <span className="text-[#B91C1C] font-semibold">{p.validationIssues.join(', ')}</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {m.submissions.length > 0 && (
                <div className="text-xs bg-[#FAF8F4] p-3 rounded border border-[#E7DFCF] space-y-1">
                  <div className="font-semibold text-[#0F294A]">External Submission Log (Manual — No Automated Airport/ASF API)</div>
                  {m.submissions.map((s) => (
                    <div key={s.id} className="text-[#334155]">
                      <strong className="uppercase">{s.recipientType}</strong> via {s.method} · Ack Ref:{' '}
                      <span className="font-mono-data font-semibold">{s.acknowledgementRef}</span> by {s.submittedBy} ({formatDateTimePKT(s.submittedAt)})
                    </div>
                  ))}
                </div>
              )}

              {subTarget === m.id && (
                <form onSubmit={submitManifest} className="p-4 rounded bg-[#FAF8F4] border border-[#0F294A] grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <select
                    value={subForm.recipientType}
                    onChange={(e) => setSubForm({ ...subForm, recipientType: e.target.value as 'operator' | 'airport' | 'asf' })}
                    className="px-2.5 py-2 border rounded text-xs bg-white"
                  >
                    <option value="operator">Operating Airline</option>
                    <option value="airport">Airport Manager (PAA)</option>
                    <option value="asf">Airport Security Force (ASF)</option>
                  </select>
                  <select
                    value={subForm.method}
                    onChange={(e) => setSubForm({ ...subForm, method: e.target.value as 'email' | 'hand_delivery' | 'portal' })}
                    className="px-2.5 py-2 border rounded text-xs bg-white"
                  >
                    <option value="email">Email</option>
                    <option value="hand_delivery">Hand Delivery</option>
                    <option value="portal">Operator Portal</option>
                  </select>
                  <input
                    required
                    placeholder="Acknowledgement Ref *"
                    value={subForm.acknowledgementRef}
                    onChange={(e) => setSubForm({ ...subForm, acknowledgementRef: e.target.value })}
                    className="px-2.5 py-2 border rounded text-xs bg-white"
                  />
                  <div className="flex gap-2">
                    <button type="submit" className="px-3 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white">
                      Save
                    </button>
                    <button type="button" onClick={() => setSubTarget(null)} className="px-3 py-2 text-xs border rounded bg-white">
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 10. GROUND TRANSPORTATION (SCREEN 14 — FR-GND)
// ============================================================================
export const GroundView: React.FC<{ canManage: boolean }> = ({ canManage }) => {
  const [pickupPoints, setPickupPoints] = useState<PickupPointRecord[]>([]);
  const [vehicles, setVehicles] = useState<VehicleRecord[]>([]);
  const [drivers, setDrivers] = useState<DriverRecord[]>([]);
  const [transfers, setTransfers] = useState<GroundTransferRecord[]>([]);
  const [opportunities, setOpportunities] = useState<FlightOpportunityRecord[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    opportunityId: '',
    direction: 'to_airport' as 'to_airport' | 'from_airport',
    pickupPointId: '',
    scheduledAt: '2027-02-20T06:30:00+05:00',
    vehicleId: '',
    driverId: '',
    costAmount: 18000,
  });

  const load = async () => {
    const [gRes, oRes] = await Promise.all([
      apiRequest<{
        data: {
          pickupPoints: PickupPointRecord[];
          vehicles: VehicleRecord[];
          drivers: DriverRecord[];
          transfers: GroundTransferRecord[];
        };
      }>('/ground'),
      apiRequest<{ data: FlightOpportunityRecord[] }>('/flight-opportunities').catch(() => ({ data: [] })),
    ]);
    setPickupPoints(gRes.data.pickupPoints);
    setVehicles(gRes.data.vehicles);
    setDrivers(gRes.data.drivers);
    setTransfers(gRes.data.transfers);
    setOpportunities(oRes.data);
    setForm((f) => ({
      ...f,
      opportunityId: f.opportunityId || oRes.data[0]?.id || '',
      pickupPointId: f.pickupPointId || gRes.data.pickupPoints[0]?.id || '',
      vehicleId: f.vehicleId || gRes.data.vehicles[0]?.id || '',
      driverId: f.driverId || gRes.data.drivers[0]?.id || '',
    }));
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const createTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/transfers', {
        method: 'POST',
        body: { ...form, costAmount: Number(form.costAmount) },
      });
      setMsg('Airport shuttle transfer scheduled.');
      await load();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Unable to create transfer.');
    }
  };

  const updateStatus = async (id: string, status: TransferStatus) => {
    await apiRequest(`/transfers/${id}/status`, { method: 'PATCH', body: { status } });
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F294A]">Ground Transportation &amp; Airport Shuttles</h1>
        <p className="text-sm text-[#475569]">
          Coordinate passenger shuttles between Mithi, Chachro, Nagarparkar, and Mai Bakhtawar Airport (Islamkot). Ground coordinators see passenger names and pickup points only — never CNIC or payment records.
        </p>
      </div>

      {msg && (
        <div className="p-3.5 rounded-md bg-[#F0FDFA] border border-[#99F6E4] text-sm text-[#115E59]">{msg}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        {pickupPoints.map((pp) => (
          <div key={pp.id} className="bg-white border border-[#E7DFCF] rounded-lg p-3.5">
            <div className="font-bold text-sm text-[#0F294A]">{pp.name}</div>
            <div className="text-xs text-[#64748B] mt-0.5">{pp.coordinatesLabel}</div>
          </div>
        ))}
      </div>

      {canManage && opportunities.length > 0 && (
        <form onSubmit={createTransfer} className="bg-white border border-[#E7DFCF] rounded-lg p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-3 font-bold text-sm text-[#0F294A]">Plan New Shuttle Transfer</div>
          <select
            value={form.opportunityId}
            onChange={(e) => setForm({ ...form, opportunityId: e.target.value })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            {opportunities.map((o) => (
              <option key={o.id} value={o.id}>{o.reference}</option>
            ))}
          </select>
          <select
            value={form.pickupPointId}
            onChange={(e) => setForm({ ...form, pickupPointId: e.target.value })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            {pickupPoints.map((pp) => (
              <option key={pp.id} value={pp.id}>{pp.name}</option>
            ))}
          </select>
          <select
            value={form.direction}
            onChange={(e) => setForm({ ...form, direction: e.target.value as 'to_airport' | 'from_airport' })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            <option value="to_airport">To Mai Bakhtawar Airport</option>
            <option value="from_airport">From Airport to District</option>
          </select>
          <select
            value={form.vehicleId}
            onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{v.label} ({v.capacity} seats)</option>
            ))}
          </select>
          <select
            value={form.driverId}
            onChange={(e) => setForm({ ...form, driverId: e.target.value })}
            className="px-2.5 py-2 border rounded text-xs bg-white"
          >
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>{d.name} ({d.phoneMasked})</option>
            ))}
          </select>
          <button type="submit" className="px-3 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white">
            + Schedule Transfer
          </button>
        </form>
      )}

      <div className="space-y-3">
        {transfers.length === 0 ? (
          <div className="bg-white border border-[#E7DFCF] rounded-lg p-6 text-center text-sm text-[#64748B]">
            No ground transfers planned yet.
          </div>
        ) : (
          transfers.map((t) => (
            <div key={t.id} className="bg-white border border-[#E7DFCF] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <Bus className="w-4 h-4 text-[#0F766E]" />
                  <span className="font-bold text-sm text-[#0F294A]">{t.pickupPointName}</span>
                  <span className="text-[#475569]">({t.direction.replace('_', ' ')})</span>
                  <StatusBadge status={t.status} />
                </div>
                <div className="text-[#475569] mt-1">
                  Opportunity: <span className="font-mono-data">{t.opportunityRef}</span> · Pickup: {formatDateTimePKT(t.scheduledAt)} · Vehicle: {t.vehicleLabel ?? 'Unassigned'} · Driver: {t.driverName ?? 'Unassigned'} · Cost: {formatPKR(t.costAmount)}
                </div>
              </div>
              {canManage && (
                <select
                  value={t.status}
                  onChange={(e) => updateStatus(t.id, e.target.value as TransferStatus)}
                  className="px-2.5 py-1.5 border rounded text-xs bg-white"
                >
                  <option value="planned">Planned</option>
                  <option value="assigned">Assigned</option>
                  <option value="notified">Notified</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="delayed">Delayed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 11. SUPPORT TICKETS & NOTIFICATIONS (FR-COM)
// ============================================================================
export const SupportCommsView: React.FC<{ canManage: boolean }> = ({ canManage }) => {
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [notifications, setNotifications] = useState<
    { id: string; templateCode: string; language: string; channel: string; recipientLabel: string; subject: string; bodyPreview: string; status: string; sentAt: string }[]
  >([]);
  const [replyTarget, setReplyTarget] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');

  const load = async () => {
    const res = await apiRequest<{ data: SupportTicketRecord[]; notifications: typeof notifications }>('/tickets');
    setTickets(res.data);
    setNotifications(res.notifications || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyTarget) return;
    await apiRequest(`/tickets/${replyTarget}/reply`, {
      method: 'POST',
      body: { body: replyBody, status: 'in_progress' },
    });
    setReplyBody('');
    setReplyTarget(null);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F294A]">Customer Support Tickets &amp; Communications</h1>
        <p className="text-sm text-[#475569]">
          Support records submitted via the Public Contact Us page or logged from WhatsApp/phone calls (Sindhi, Urdu, English, and Dhatki call-back support).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-sm font-bold text-[#0F294A]">Support Tickets ({tickets.length})</h2>
          {tickets.map((t) => (
            <div key={t.id} className="bg-white border border-[#E7DFCF] rounded-lg p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#0F766E]" />
                  <span className="font-mono-data font-bold text-[#0F294A]">{t.reference}</span>
                  <span className="font-semibold text-[#0F172A]">{t.subject}</span>
                </div>
                <StatusBadge status={t.status} />
              </div>
              <div className="text-[#64748B]">
                From: {t.senderName} ({t.senderContactMasked}) · Channel: {t.channel} · Lang: {t.language.toUpperCase()}
              </div>
              <div className="space-y-1.5 bg-[#FAF8F4] p-3 rounded border border-[#E7DFCF]">
                {t.messages.map((m) => (
                  <div key={m.id}>
                    <span className={`font-semibold ${m.sender === 'staff' ? 'text-[#0F766E]' : 'text-[#0F294A]'}`}>
                      {m.sender === 'staff' ? 'Staff' : t.senderName}:
                    </span>{' '}
                    {m.body}
                  </div>
                ))}
              </div>
              {canManage && (
                <div>
                  {replyTarget === t.id ? (
                    <form onSubmit={sendReply} className="flex gap-2">
                      <input
                        required
                        placeholder="Write reply note..."
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 border rounded bg-white"
                      />
                      <button type="submit" className="px-3 py-1.5 rounded bg-[#0F766E] text-white font-semibold">
                        Send
                      </button>
                      <button type="button" onClick={() => setReplyTarget(null)} className="px-2.5 py-1.5 border rounded">
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setReplyTarget(t.id)}
                      className="text-[#0F766E] font-semibold hover:underline"
                    >
                      Reply / Log Follow-Up
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-3 h-fit">
          <h2 className="text-sm font-bold text-[#0F294A]">Outbound Notification Log ({notifications.length})</h2>
          <p className="text-xs text-[#64748B]">
            SMS &amp; WhatsApp Business API adapters stay inactive until accounts &amp; approvals are configured (FR-COM-02, FR-COM-03).
          </p>
          {notifications.length === 0 ? (
            <p className="text-xs text-[#64748B]">No outbound notifications dispatched yet.</p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className="p-3 rounded bg-[#FAF8F4] border border-[#E7DFCF] text-xs space-y-1">
                <div className="font-bold text-[#0F294A]">{n.subject}</div>
                <div className="text-[#475569]">{n.bodyPreview}</div>
                <div className="text-[11px] text-[#64748B]">
                  To: {n.recipientLabel} · {formatDateTimePKT(n.sentAt)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 12. REPORTS & ANONYMISED DEMAND EVIDENCE PACK (SCREEN 15 — FR-REP)
// ============================================================================
export const ReportsView: React.FC<{ canGenerateEvidencePack: boolean }> = ({ canGenerateEvidencePack }) => {
  const [report, setReport] = useState<{
    asOf: string;
    basisNote: string;
    byRoute: { route: string; total: number; verified: number; unverified: number }[];
    bySegment: { segment: string; total: number; verified: number }[];
    funnel: Record<string, number>;
    inquiriesByStatus: Record<string, number>;
  } | null>(null);
  const [pack, setPack] = useState<{
    title: string;
    preparedFor: string;
    legalEntity: string;
    asOf: string;
    privacyGuarantee: string;
    disclaimer: string;
    totals: Record<string, number>;
    byRoute: { route: string; statedTravellers: number | string }[];
    bySegment: { segment: string; statedTravellers: number | string }[];
  } | null>(null);

  useEffect(() => {
    apiRequest<{ data: typeof report }>('/reports/overview')
      .then((r) => setReport(r.data))
      .catch(() => {});
  }, []);

  const generateEvidencePack = async (downloadPdf: boolean) => {
    const res = await apiRequest<{ data: NonNullable<typeof pack> }>('/reports/evidence-pack');
    setPack(res.data);
    if (downloadPdf) {
      const p = res.data;
      const doc = new jsPDF();
      doc.setFontSize(14);
      doc.setTextColor(15, 41, 74);
      doc.text('Thar Air Access — Anonymised Demand Evidence Pack', 14, 18);
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text(`Prepared for: ${p.preparedFor}`, 14, 25);
      doc.text(`Proposed Entity: ${p.legalEntity} | As of: ${formatDateTimePKT(p.asOf)}`, 14, 31);
      doc.setTextColor(15, 118, 110);
      doc.text(p.privacyGuarantee, 14, 38, { maxWidth: 180 });
      autoTable(doc, {
        startY: 48,
        head: [['Route', 'Stated Non-Binding Travellers']],
        body: p.byRoute.map((r) => [r.route, String(r.statedTravellers)]),
        headStyles: { fillColor: [15, 41, 74] },
      });
      autoTable(doc, {
        startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8,
        head: [['Working Segment', 'Stated Non-Binding Travellers']],
        body: p.bySegment.map((s) => [s.segment.replace(/_/g, ' '), String(s.statedTravellers)]),
        headStyles: { fillColor: [15, 118, 110] },
      });
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        p.disclaimer,
        14,
        (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12,
        { maxWidth: 180 },
      );
      doc.save('thar-air-access-demand-evidence-pack.pdf');
    }
  };

  if (!report) return <div className="p-6 text-sm text-[#475569]">Loading demand analytics...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Demand Analytics &amp; Evidence Pack</h1>
          <p className="text-sm text-[#475569]">Data currency: {formatDateTimePKT(report.asOf)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv('thar-air-access-demand-report.csv', [
                ['As Of', report.asOf],
                ['Note', report.basisNote],
                ['Route', 'Total Stated Pax', 'Verified Pax', 'Unverified Pax'],
                ...report.byRoute.map((r) => [r.route, String(r.total), String(r.verified), String(r.unverified)]),
              ])
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded border border-[#CBD5E1] bg-white"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export Demand CSV
          </button>
          {canGenerateEvidencePack && (
            <button
              type="button"
              onClick={() => generateEvidencePack(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white"
            >
              <FileText className="w-3.5 h-3.5" /> Generate Anonymised Evidence Pack PDF
            </button>
          )}
        </div>
      </div>

      <div className="p-3.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#78350F]">
        <strong>Basis &amp; Verification Notice (UA-10, FR-REP-12):</strong> {report.basisNote}
      </div>

      {/* Conversion Funnel */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Interest Records', val: report.funnel.interestsRegistered },
          { label: 'Verified Contacts', val: report.funnel.interestsVerified },
          { label: 'Passengers Created', val: report.funnel.passengersConverted },
          { label: 'Active Reservations', val: report.funnel.reservationsActive },
          { label: 'Confirmed Flights', val: report.funnel.flightsConfirmed },
        ].map((f) => (
          <div key={f.label} className="bg-white border border-[#E7DFCF] rounded-lg p-4">
            <div className="text-xs text-[#64748B]">{f.label}</div>
            <div className="text-2xl font-bold text-[#0F294A] tabular-nums mt-1">{f.val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E7DFCF] rounded-lg p-5">
          <h2 className="font-bold text-sm text-[#0F294A] mb-3">Verified vs Unverified Demand by Route</h2>
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF8F4] text-[#475569]">
              <tr>
                <th className="p-2.5">Route</th>
                <th className="p-2.5 text-right">Verified</th>
                <th className="p-2.5 text-right">Unverified</th>
                <th className="p-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DFCF] tabular-nums">
              {report.byRoute.map((r) => (
                <tr key={r.route}>
                  <td className="p-2.5 font-medium">{r.route}</td>
                  <td className="p-2.5 text-right text-[#166534] font-semibold">{r.verified}</td>
                  <td className="p-2.5 text-right text-[#92400E]">{r.unverified}</td>
                  <td className="p-2.5 text-right font-bold">{r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white border border-[#E7DFCF] rounded-lg p-5">
          <h2 className="font-bold text-sm text-[#0F294A] mb-3">Stated Demand by Customer Segment</h2>
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FAF8F4] text-[#475569]">
              <tr>
                <th className="p-2.5">Segment</th>
                <th className="p-2.5 text-right">Verified</th>
                <th className="p-2.5 text-right">Total Stated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DFCF] tabular-nums">
              {report.bySegment.map((s) => (
                <tr key={s.segment}>
                  <td className="p-2.5 capitalize font-medium">{s.segment.replace(/_/g, ' ')}</td>
                  <td className="p-2.5 text-right text-[#166534] font-semibold">{s.verified}</td>
                  <td className="p-2.5 text-right font-bold">{s.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {pack && (
        <div className="bg-white border border-[#0F766E] rounded-lg p-5 space-y-2 text-xs">
          <div className="font-bold text-sm text-[#0F294A]">{pack.title}</div>
          <div className="text-[#115E59] font-medium">{pack.privacyGuarantee}</div>
          <div className="text-[#475569]">
            Small-cell privacy suppression (&lt;5 suppressed) applied for Airlines, CAA, PAA, and Government of Sindh advocacy.
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 13. USERS, RBAC, SETTINGS, CLEARANCES & AUDIT LOGS (SCREENS 16 & 17)
// ============================================================================
export const GovernanceAuditView: React.FC<{
  canManageUsers: boolean;
  canViewAudit: boolean;
}> = ({ canManageUsers, canViewAudit }) => {
  const [subTab, setSubTab] = useState<'settings' | 'users' | 'audit'>('settings');
  const [settings, setSettings] = useState<SystemSettingsRecord | null>(null);
  const [clearances, setClearances] = useState<RegulatoryClearanceRecord[]>([]);
  const [canEditSettings, setCanEditSettings] = useState(false);
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [roleMatrix, setRoleMatrix] = useState<Record<string, string[]>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [chainValid, setChainValid] = useState(true);
  const [auditFilter, setAuditFilter] = useState('');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [clrForm, setClrForm] = useState({
    scope: 'mode_c' as 'mode_c' | 'payment_collection' | 'public_sales',
    title: '',
    issuer: 'Pakistan Civil Aviation Authority (CAA) / Counsel',
    issuedOn: '2027-01-15',
    referenceNumber: '',
  });

  const [userForm, setUserForm] = useState({
    fullName: '',
    email: '',
    role: 'CS' as RoleCode,
    password: '',
  });

  const load = async () => {
    const sRes = await apiRequest<{
      data: SystemSettingsRecord;
      clearances: RegulatoryClearanceRecord[];
      canEditSettings: boolean;
    }>('/settings');
    setSettings(sRes.data);
    setClearances(sRes.clearances);
    setCanEditSettings(sRes.canEditSettings);

    if (canManageUsers) {
      const uRes = await apiRequest<{ data: StaffUser[]; roleMatrix: Record<string, string[]> }>('/users').catch(() => ({
        data: [],
        roleMatrix: {},
      }));
      setUsers(uRes.data);
      setRoleMatrix(uRes.roleMatrix);
    }
    if (canViewAudit) {
      const aRes = await apiRequest<{ data: AuditLogRecord[]; chainValid: boolean }>('/audit-logs').catch(() => ({
        data: [],
        chainValid: true,
      }));
      setAuditLogs(aRes.data);
      setChainValid(aRes.chainValid);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const toggleFlag = async (key: 'modeCEnabled' | 'paymentCollectionEnabled' | 'publicSalesEnabled', nextVal: boolean) => {
    setMsg(null);
    try {
      await apiRequest('/settings', { method: 'PATCH', body: { [key]: nextVal } });
      setMsg({ type: 'ok', text: `Feature flag ${key} updated to ${nextVal ? 'ON' : 'OFF'} (audit-logged).` });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Flag change blocked.' });
    }
  };

  const recordClearance = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/clearances', { method: 'POST', body: clrForm });
      setClrForm({ ...clrForm, title: '', referenceNumber: '' });
      setMsg({ type: 'ok', text: 'Regulatory clearance recorded. Corresponding feature flag can now be toggled.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed to record clearance.' });
    }
  };

  const revokeClearance = async (id: string) => {
    setMsg(null);
    try {
      await apiRequest(`/clearances/${id}/revoke`, { method: 'POST', body: {} });
      setMsg({ type: 'ok', text: 'Clearance revoked and its regulated feature flag automatically disabled (TC-11).' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Revocation failed.' });
    }
  };

  const createStaffUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    try {
      await apiRequest('/users', { method: 'POST', body: userForm });
      setUserForm({ fullName: '', email: '', role: 'CS', password: '' });
      setMsg({ type: 'ok', text: 'Staff account created with salted scrypt password hash.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'User creation failed.' });
    }
  };

  const deactivateUser = async (id: string) => {
    setMsg(null);
    try {
      await apiRequest(`/users/${id}/deactivate`, { method: 'POST', body: {} });
      setMsg({ type: 'ok', text: 'User deactivated and active sessions immediately revoked.' });
      await load();
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Deactivation failed.' });
    }
  };

  const filteredAudit = auditFilter
    ? auditLogs.filter(
        (l) =>
          l.action.toLowerCase().includes(auditFilter.toLowerCase()) ||
          l.actorEmail.toLowerCase().includes(auditFilter.toLowerCase()) ||
          l.entityType.toLowerCase().includes(auditFilter.toLowerCase()),
      )
    : auditLogs;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F294A]">Governance, Regulatory Clearances &amp; Audit Logs</h1>
          <p className="text-sm text-[#475569]">
            Super Admin controls regulated flags and clearances (FR-RES-02, FR-SEC-11). Audit logs are append-only and hash-chained with zero edit/delete controls.
          </p>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('settings')}
            className={`px-3 py-1.5 text-xs font-semibold rounded ${
              subTab === 'settings' ? 'bg-[#0F294A] text-white' : 'bg-white border border-[#E7DFCF]'
            }`}
          >
            Flags &amp; Clearances
          </button>
          {canManageUsers && (
            <button
              type="button"
              onClick={() => setSubTab('users')}
              className={`px-3 py-1.5 text-xs font-semibold rounded ${
                subTab === 'users' ? 'bg-[#0F294A] text-white' : 'bg-white border border-[#E7DFCF]'
              }`}
            >
              Staff Users &amp; RBAC
            </button>
          )}
          {canViewAudit && (
            <button
              type="button"
              onClick={() => setSubTab('audit')}
              className={`px-3 py-1.5 text-xs font-semibold rounded ${
                subTab === 'audit' ? 'bg-[#0F294A] text-white' : 'bg-white border border-[#E7DFCF]'
              }`}
            >
              Audit Log ({auditLogs.length})
            </button>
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

      {/* Subtab: Feature Flags & Regulatory Clearances */}
      {subTab === 'settings' && settings && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm text-[#0F294A]">Regulated Feature Flags (Default OFF — Clearance Required)</h2>
              {!canEditSettings && (
                <span className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] px-2 py-0.5 rounded">
                  View-only (Sign in as Super Admin SA to modify)
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  key: 'modeCEnabled' as const,
                  title: 'Reservation Mode C',
                  desc: 'Approved Company Booking Arrangement (UA-01, UA-02)',
                  val: settings.modeCEnabled,
                },
                {
                  key: 'paymentCollectionEnabled' as const,
                  title: 'Company Payment Collection',
                  desc: 'Dedicated customer account receipts for Mode C (FR-RES-02)',
                  val: settings.paymentCollectionEnabled,
                },
                {
                  key: 'publicSalesEnabled' as const,
                  title: 'Public Ticket Sales',
                  desc: 'Open public ticket purchase (BR-13, UA-03 Red Line)',
                  val: settings.publicSalesEnabled,
                },
              ].map((fl) => (
                <div key={fl.key} className="p-4 rounded-md border border-[#E7DFCF] bg-[#FAF8F4] flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[#0F294A]">{fl.title}</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                          fl.val ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#FEE2E2] text-[#991B1B]'
                        }`}
                      >
                        {fl.val ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-xs text-[#475569] mt-1">{fl.desc}</p>
                  </div>
                  {canEditSettings && (
                    <button
                      type="button"
                      onClick={() => toggleFlag(fl.key, !fl.val)}
                      className="w-full py-1.5 text-xs font-semibold rounded border border-[#0F294A] text-[#0F294A] bg-white hover:bg-[#0F294A] hover:text-white transition-colors"
                    >
                      {fl.val ? 'Disable Flag' : 'Attempt to Enable Flag'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E7DFCF] rounded-lg p-5 space-y-4">
            <h2 className="font-bold text-sm text-[#0F294A]">Recorded Regulatory Clearances ({clearances.length})</h2>
            {canEditSettings && (
              <form onSubmit={recordClearance} className="grid grid-cols-1 md:grid-cols-5 gap-2.5 p-3.5 rounded bg-[#FAF8F4] border border-[#E7DFCF]">
                <select
                  value={clrForm.scope}
                  onChange={(e) => setClrForm({ ...clrForm, scope: e.target.value as typeof clrForm.scope })}
                  className="px-2.5 py-2 border rounded text-xs bg-white"
                >
                  <option value="mode_c">Scope: mode_c</option>
                  <option value="payment_collection">Scope: payment_collection</option>
                  <option value="public_sales">Scope: public_sales</option>
                </select>
                <input
                  required
                  minLength={5}
                  placeholder="Clearance / Licence Title *"
                  value={clrForm.title}
                  onChange={(e) => setClrForm({ ...clrForm, title: e.target.value })}
                  className="px-2.5 py-2 border rounded text-xs bg-white"
                />
                <input
                  required
                  placeholder="Issuer (CAA / DTS / Counsel) *"
                  value={clrForm.issuer}
                  onChange={(e) => setClrForm({ ...clrForm, issuer: e.target.value })}
                  className="px-2.5 py-2 border rounded text-xs bg-white"
                />
                <input
                  required
                  placeholder="Document Ref # *"
                  value={clrForm.referenceNumber}
                  onChange={(e) => setClrForm({ ...clrForm, referenceNumber: e.target.value })}
                  className="px-2.5 py-2 border rounded text-xs bg-white font-mono-data"
                />
                <button type="submit" className="px-3 py-2 text-xs font-semibold rounded bg-[#0F766E] text-white">
                  + Record Clearance
                </button>
              </form>
            )}

            {clearances.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No regulatory clearances recorded yet. Regulated flags remain locked OFF until a Super Admin records an approved regulatory or legal clearance document.
              </p>
            ) : (
              <div className="space-y-2">
                {clearances.map((c) => (
                  <div key={c.id} className="p-3 rounded border border-[#E7DFCF] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono-data font-bold text-[#0F294A]">{c.scope}</span> ·{' '}
                      <span className="font-semibold">{c.title}</span> ({c.referenceNumber})
                      <div className="text-[#64748B]">
                        Issuer: {c.issuer} · Issued: {c.issuedOn} · Recorded by {c.recordedBy}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={c.active ? 'active' : 'revoked'} />
                      {canEditSettings && c.active && (
                        <button
                          type="button"
                          onClick={() => revokeClearance(c.id)}
                          className="px-2.5 py-1 rounded bg-[#B91C1C] text-white font-semibold"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Subtab: Staff Users & RBAC */}
      {subTab === 'users' && canManageUsers && (
        <div className="space-y-5">
          <form onSubmit={createStaffUser} className="bg-white border border-[#E7DFCF] rounded-lg p-5 grid grid-cols-1 md:grid-cols-5 gap-3">
            <div className="md:col-span-5 font-bold text-sm text-[#0F294A]">Create Staff Account (Min 12-Char Password per FR-AUTH-03)</div>
            <input
              required
              placeholder="Full Name *"
              value={userForm.fullName}
              onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })}
              className="px-3 py-2 border rounded text-xs"
            />
            <input
              required
              type="email"
              placeholder="Staff Email *"
              value={userForm.email}
              onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
              className="px-3 py-2 border rounded text-xs"
            />
            <select
              value={userForm.role}
              onChange={(e) => setUserForm({ ...userForm, role: e.target.value as RoleCode })}
              className="px-3 py-2 border rounded text-xs bg-white"
            >
              <option value="CA">CA — Company Admin</option>
              <option value="OM">OM — Operations Manager</option>
              <option value="CC">CC — Charter Coordinator</option>
              <option value="FM">FM — Finance Manager</option>
              <option value="GC">GC — Ground Coordinator</option>
              <option value="CS">CS — Customer Support</option>
              <option value="SA">SA — Super Admin</option>
            </select>
            <input
              required
              type="password"
              minLength={12}
              placeholder="Password (12+ chars) *"
              value={userForm.password}
              onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
              className="px-3 py-2 border rounded text-xs"
            />
            <button type="submit" className="px-3 py-2 text-xs font-semibold rounded bg-[#0F294A] text-white">
              <Plus className="w-3.5 h-3.5 inline mr-1" /> Create User
            </button>
          </form>

          <div className="bg-white border border-[#E7DFCF] rounded-lg overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#FAF8F4] border-b border-[#E7DFCF] uppercase text-[#475569]">
                <tr>
                  <th className="p-3">Staff Member</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Last Sign-In</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7DFCF]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="p-3">
                      <div className="font-semibold text-[#0F294A]">{u.fullName}</div>
                      <div className="font-mono-data text-[#64748B]">{u.email}</div>
                    </td>
                    <td className="p-3 font-mono-data font-bold">{u.role}</td>
                    <td className="p-3"><StatusBadge status={u.status} /></td>
                    <td className="p-3">{formatDateTimePKT(u.lastLoginAt)}</td>
                    <td className="p-3 text-right">
                      {u.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => deactivateUser(u.id)}
                          className="px-2.5 py-1 rounded border border-[#DC2626] text-[#991B1B] font-semibold"
                        >
                          Deactivate &amp; Revoke Sessions
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-[#E7DFCF] rounded-lg p-5">
            <h2 className="font-bold text-sm text-[#0F294A] mb-3">Server-Enforced RBAC Permission Matrix (SDS Table 38)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {Object.entries(roleMatrix).map(([role, perms]) => (
                <div key={role} className="p-3 rounded bg-[#FAF8F4] border border-[#E7DFCF]">
                  <div className="font-mono-data font-bold text-[#0F294A] mb-1.5">{role} ({perms.length} permissions)</div>
                  <div className="text-[11px] font-mono-data text-[#475569] leading-relaxed">
                    {perms.join(', ')}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Subtab: Append-Only Audit Log Explorer */}
      {subTab === 'audit' && canViewAudit && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              {chainValid ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#DCFCE7] text-[#166534] font-semibold border border-[#BBF7D0]">
                  <ShieldCheck className="w-4 h-4" /> SHA-256 Hash Chain Integrity Verified ({auditLogs.length} entries)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#FEE2E2] text-[#991B1B] font-semibold border border-[#FECACA]">
                  <AlertTriangle className="w-4 h-4" /> Hash Chain Discrepancy Detected
                </span>
              )}
              <span className="text-[#64748B]">Read-only · No edit or delete controls (FR-SEC-02)</span>
            </div>
            <div className="flex gap-2">
              <input
                placeholder="Filter by action, actor, or entity..."
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                className="px-3 py-1.5 border rounded text-xs bg-white min-w-[220px]"
              />
              <button
                type="button"
                onClick={load}
                className="inline-flex items-center gap-1 px-3 py-1.5 border rounded text-xs bg-white font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E7DFCF] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#FAF8F4] border-b border-[#E7DFCF] uppercase text-[#475569]">
                  <tr>
                    <th className="p-3">#</th>
                    <th className="p-3">Timestamp (PKT)</th>
                    <th className="p-3">Actor &amp; Role</th>
                    <th className="p-3">Action</th>
                    <th className="p-3">Entity</th>
                    <th className="p-3">Change Detail &amp; Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DFCF]">
                  {filteredAudit.slice(0, 80).map((log) => (
                    <tr key={log.id} className="hover:bg-[#FAF8F4]">
                      <td className="p-3 font-mono-data text-[#64748B]">{log.id}</td>
                      <td className="p-3 whitespace-nowrap">{formatDateTimePKT(log.at)}</td>
                      <td className="p-3">
                        <div className="font-medium text-[#0F172A]">{log.actorEmail}</div>
                        <div className="text-[11px] font-mono-data text-[#64748B]">{log.actorRole} · {log.actorIp}</div>
                      </td>
                      <td className="p-3 font-mono-data font-bold text-[#0F294A]">{log.action}</td>
                      <td className="p-3 font-mono-data">
                        {log.entityType}:{log.entityId}
                      </td>
                      <td className="p-3 max-w-[300px]">
                        {log.after && (
                          <div className="text-[11px] font-mono-data text-[#334155] truncate" title={JSON.stringify(log.after)}>
                            {JSON.stringify(log.after)}
                          </div>
                        )}
                        <div className="text-[10px] font-mono-data text-[#94A3B8] mt-0.5">
                          hash:{log.rowHash.slice(0, 14)}…
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
