import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  AirportRecord,
  AuditLogRecord,
  CharterInquiryRecord,
  CharterRequestRecord,
  DriverRecord,
  FlightOpportunityRecord,
  GroundTransferRecord,
  ManifestRecord,
  OperatorQuotationRecord,
  OperatorRecord,
  OrganizationRecord,
  PassengerGroupRecord,
  PassengerInterestRecord,
  PassengerRecord,
  PaymentRecord,
  PickupPointRecord,
  ReadinessCheckItem,
  RefundRecord,
  RegulatoryClearanceRecord,
  ReservationRecord,
  RoleCode,
  RouteRecord,
  StaffUser,
  SupportTicketRecord,
  SystemSettingsRecord,
  VehicleRecord,
} from '../types/domain.ts';
import {
  blindIndex,
  encryptField,
  hashPassword,
  maskCnic,
  maskPhone,
  sha256Hex,
} from './security.ts';

export interface InternalStaffUser extends StaffUser {
  passwordHash: string;
  failedAttempts: number;
  lockedUntil: string | null;
}

export interface InternalSession {
  tokenHash: string;
  userId: string;
  csrfToken: string;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  ip: string;
  userAgent: string;
  revokedAt: string | null;
}

export interface InternalPassengerInterest extends PassengerInterestRecord {
  phoneEnc: string;
  phoneHash: string;
  phoneLast4: string;
  idempotencyKey: string;
}

export interface InternalPassenger extends PassengerRecord {
  cnicEnc: string | null;
  cnicHash: string | null;
  phoneEnc: string;
  phoneHash: string;
}

export interface InternalContactPhone {
  phoneEnc: string;
}

export interface NotificationLogRecord {
  id: string;
  templateCode: string;
  language: 'en' | 'ur' | 'sd';
  channel: 'email' | 'whatsapp_manual' | 'sms_disabled';
  recipientLabel: string;
  subject: string;
  bodyPreview: string;
  status: 'logged' | 'queued' | 'sent';
  sentAt: string;
  sentBy: string;
}

export interface PlatformDatabase {
  users: InternalStaffUser[];
  sessions: InternalSession[];
  airports: AirportRecord[];
  routes: RouteRecord[];
  organizations: OrganizationRecord[];
  operators: OperatorRecord[];
  inquiries: CharterInquiryRecord[];
  charterRequests: CharterRequestRecord[];
  quotations: OperatorQuotationRecord[];
  opportunities: FlightOpportunityRecord[];
  interests: InternalPassengerInterest[];
  passengers: InternalPassenger[];
  groups: PassengerGroupRecord[];
  reservations: ReservationRecord[];
  payments: PaymentRecord[];
  refunds: RefundRecord[];
  manifests: ManifestRecord[];
  pickupPoints: PickupPointRecord[];
  vehicles: VehicleRecord[];
  drivers: DriverRecord[];
  transfers: GroundTransferRecord[];
  tickets: SupportTicketRecord[];
  notifications: NotificationLogRecord[];
  clearances: RegulatoryClearanceRecord[];
  auditLogs: AuditLogRecord[];
  settings: SystemSettingsRecord;
  idempotencyCache: Record<string, { route: string; response: unknown; createdAt: string }>;
  counters: {
    interest: number;
    inquiry: number;
    request: number;
    opportunity: number;
    reservation: number;
    ticket: number;
    audit: number;
  };
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'thar-air-access-store.json');

export function createDefaultReadinessChecks(): ReadinessCheckItem[] {
  return [
    {
      code: 'OPERATOR_CONFIRMATION',
      label: 'Written operator confirmation & aircraft assignment (FR-CH-15)',
      status: 'pending',
      evidenceNote: '',
      checkedBy: null,
      checkedAt: null,
    },
    {
      code: 'AIRCRAFT_CAPACITY',
      label: 'Aircraft seating capacity matches confirmed demand (BR-07)',
      status: 'pending',
      evidenceNote: '',
      checkedBy: null,
      checkedAt: null,
    },
    {
      code: 'AIRPORT_READINESS',
      label: 'Mai Bakhtawar Airport hours, RFF fire category & ASF clearance confirmed (UA-05, UA-06, UA-07)',
      status: 'pending',
      evidenceNote: '',
      checkedBy: null,
      checkedAt: null,
    },
    {
      code: 'MODE_CLEARANCE',
      label: 'Legal & regulatory clearance verified for chosen reservation mode (UA-01..03)',
      status: 'pending',
      evidenceNote: '',
      checkedBy: null,
      checkedAt: null,
    },
    {
      code: 'PAYMENT_ARRANGEMENT',
      label: 'Direct institutional payment (Mode A) or licensed partner arrangement (Mode B) in place',
      status: 'pending',
      evidenceNote: '',
      checkedBy: null,
      checkedAt: null,
    },
    {
      code: 'MANIFEST_PLAN',
      label: '72-hour passenger manifest plan for Operator, PAA & ASF ready (FR-MAN-06)',
      status: 'pending',
      evidenceNote: '',
      checkedBy: null,
      checkedAt: null,
    },
    {
      code: 'RETURN_ARRANGEMENT',
      label: 'Return flight paired or round-trip return date agreed (BR-09)',
      status: 'pending',
      evidenceNote: '',
      checkedBy: null,
      checkedAt: null,
    },
    {
      code: 'GROUND_TRANSPORT',
      label: 'Mithi / Chachro / Nagarparkar shuttle transfer plan ready (FR-GND-01)',
      status: 'pending',
      evidenceNote: '',
      checkedBy: null,
      checkedAt: null,
    },
  ];
}

function buildSeedDatabase(): PlatformDatabase {
  const now = new Date().toISOString();
  const futureDate = (daysAhead: number, hourUtc = 5) => {
    const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    d.setUTCHours(hourUtc, 0, 0, 0);
    return d.toISOString();
  };

  // Staff accounts covering all 7 SDS roles so RBAC can be demonstrated & tested immediately
  const users: InternalStaffUser[] = [
    {
      id: 'usr_founder_ca',
      email: 'valasaict582@gmail.com',
      fullName: 'Ganpat Meghwar (Company Admin)',
      role: 'CA',
      status: 'active',
      mfaEnabled: false,
      lastLoginAt: null,
      createdAt: now,
      passwordHash: hashPassword('TharAccess#2026'),
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: 'usr_super_admin',
      email: 'superadmin@tharairaccess.pk',
      fullName: 'System Governance (Super Admin)',
      role: 'SA',
      status: 'active',
      mfaEnabled: true,
      lastLoginAt: null,
      createdAt: now,
      passwordHash: hashPassword('TharAccess#2026'),
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: 'usr_ops_mgr',
      email: 'ops@tharairaccess.pk',
      fullName: 'Kamran Soomro (Operations Manager)',
      role: 'OM',
      status: 'active',
      mfaEnabled: false,
      lastLoginAt: null,
      createdAt: now,
      passwordHash: hashPassword('TharAccess#2026'),
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: 'usr_charter_coord',
      email: 'charters@tharairaccess.pk',
      fullName: 'Sadia Junejo (Charter Coordinator)',
      role: 'CC',
      status: 'active',
      mfaEnabled: false,
      lastLoginAt: null,
      createdAt: now,
      passwordHash: hashPassword('TharAccess#2026'),
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: 'usr_finance_mgr',
      email: 'finance@tharairaccess.pk',
      fullName: 'Ramesh Kumar (Finance Manager)',
      role: 'FM',
      status: 'active',
      mfaEnabled: true,
      lastLoginAt: null,
      createdAt: now,
      passwordHash: hashPassword('TharAccess#2026'),
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: 'usr_ground_coord',
      email: 'ground@tharairaccess.pk',
      fullName: 'Niaz Halepoto (Ground Coordinator)',
      role: 'GC',
      status: 'active',
      mfaEnabled: false,
      lastLoginAt: null,
      createdAt: now,
      passwordHash: hashPassword('TharAccess#2026'),
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: 'usr_support',
      email: 'support@tharairaccess.pk',
      fullName: 'Bhawani Shankar (Customer Support)',
      role: 'CS',
      status: 'active',
      mfaEnabled: false,
      lastLoginAt: null,
      createdAt: now,
      passwordHash: hashPassword('TharAccess#2026'),
      failedAttempts: 0,
      lockedUntil: null,
    },
  ];

  // Airports (SDS Table 9 + UA-05, UA-06, UA-07)
  const airports: AirportRecord[] = [
    {
      id: 'apt_opis',
      icao: 'OPIS',
      iata: 'IKT',
      name: 'Mai Bakhtawar Airport, Islamkot',
      city: 'Islamkot, Tharparkar',
      runwayNote:
        'Built by Government of Sindh, opened 2018 (~7,000 ft runway). Operating hours, RFF fire category, ASF arrangements and charges remain unconfirmed [UA-05, UA-06, UA-07].',
      hoursConfirmed: false,
      nightOpsConfirmed: null, // null strictly means unknown, not false
      fireCategory: null,
      confirmationSource: null,
      confirmedAt: null,
    },
    {
      id: 'apt_opkc',
      icao: 'OPKC',
      iata: 'KHI',
      name: 'Jinnah International Airport',
      city: 'Karachi',
      runwayNote: 'Major international hub; charter handling confirmed per selected operator.',
      hoursConfirmed: true,
      nightOpsConfirmed: true,
      fireCategory: 'CAT 9',
      confirmationSource: 'AIP Pakistan (Reference)',
      confirmedAt: now,
    },
  ];

  const routes: RouteRecord[] = [
    {
      id: 'rt_isl_khi',
      originAirportId: 'apt_opis',
      destinationAirportId: 'apt_opkc',
      label: 'Islamkot (Tharparkar) → Karachi',
      active: true,
    },
    {
      id: 'rt_khi_isl',
      originAirportId: 'apt_opkc',
      destinationAirportId: 'apt_opis',
      label: 'Karachi → Islamkot (Tharparkar)',
      active: true,
    },
    {
      id: 'rt_round_trip',
      originAirportId: 'apt_opis',
      destinationAirportId: 'apt_opkc',
      label: 'Islamkot ↔ Karachi (Paired Round Trip)',
      active: true,
    },
  ];

  // Candidate operators from Design Note Section 8 (all marked operator_provided, unverified [UA-08])
  const operators: OperatorRecord[] = [
    {
      id: 'op_assl',
      legalName: 'Aircraft Sales & Services Limited (ASSL)',
      tradingName: 'ASSL Air',
      status: 'approved_for_quoting',
      statusReason: 'Charter specialist serving remote energy & project sites; fleet and permits pending independent verification [UA-08].',
      exclusivityClauseNote: 'No exclusivity accepted prior to comparing at least two written quotations (FR-QUO-11).',
      notes: 'Candidate for smaller turboprop daytime pilot into Islamkot (~7,000 ft runway). Current fleet & permits must be independently verified.',
      contacts: [
        {
          id: 'opc_1',
          name: 'Charter Operations Desk',
          role: 'Commercial Charters',
          email: 'charters@assl-candidate.example',
          phoneMasked: '+9221*** **40',
        },
      ],
      aircraft: [
        {
          id: 'ac_assl_1',
          operatorId: 'op_assl',
          type: 'Beechcraft 1900D / Regional Turboprop (Verify)',
          registration: null,
          seats: 19,
          capabilityNotes: 'Suitable for ~7,000 ft runway; current availability and airworthiness unverified [UA-08].',
          provenance: 'operator_provided',
          verifiedBy: null,
          verifiedAt: null,
          evidenceNote: null,
        },
      ],
      documents: [
        {
          id: 'opd_1',
          operatorId: 'op_assl',
          docType: 'Charter AOC / Air Operator Certificate',
          number: 'Pending Verification',
          issuedOn: '2025-01-01',
          expiresOn: '2027-06-30',
          provenance: 'operator_provided',
          verifiedBy: null,
          verifiedAt: null,
        },
      ],
      communications: [
        {
          id: 'comm_1',
          operatorId: 'op_assl',
          channel: 'email',
          direction: 'outbound',
          summary: 'Sent initial Thar Air Access pilot charter partnership proposal and Islamkot route brief.',
          occurredAt: now,
          recordedBy: 'Ganpat Meghwar (Company Admin)',
        },
      ],
      createdAt: now,
    },
    {
      id: 'op_southair',
      legalName: 'South Air (Private) Limited',
      tradingName: 'South Air',
      status: 'approved_for_quoting',
      statusReason: 'Approached for competitive charter comparison alongside ASSL Air and PIA.',
      exclusivityClauseNote: null,
      notes: 'Approached for regional turboprop charter quotes on Islamkot ↔ Karachi.',
      contacts: [
        {
          id: 'opc_2',
          name: 'Charter Sales Desk',
          role: 'Charter Inquiries',
          email: 'charter@southair-candidate.example',
          phoneMasked: '+9221*** **82',
        },
      ],
      aircraft: [
        {
          id: 'ac_south_1',
          operatorId: 'op_southair',
          type: 'ATR 42 / Regional Turboprop (Verify)',
          registration: null,
          seats: 48,
          capabilityNotes: 'Turboprop suitable for ~7,000 ft runway; verify operator fleet & Islamkot handling [UA-08].',
          provenance: 'operator_provided',
          verifiedBy: null,
          verifiedAt: null,
          evidenceNote: null,
        },
      ],
      documents: [],
      communications: [
        {
          id: 'comm_2',
          operatorId: 'op_southair',
          channel: 'email',
          direction: 'outbound',
          summary: 'Dispatched institutional pilot partnership proposal; 3–4 working day follow-up scheduled.',
          occurredAt: now,
          recordedBy: 'Sadia Junejo (Charter Coordinator)',
        },
      ],
      createdAt: now,
    },
    {
      id: 'op_pia',
      legalName: 'Pakistan International Airlines Corporation Limited',
      tradingName: 'PIA',
      status: 'approached',
      statusReason: 'National carrier approached for ATR charter comparison.',
      exclusivityClauseNote: null,
      notes: 'ATR 42/72 capability; awaiting formal written charter response.',
      contacts: [
        {
          id: 'opc_3',
          name: 'Special Charters Cell',
          role: 'Charter Coordinator',
          email: 'charters@pia-candidate.example',
          phoneMasked: '+9221*** **11',
        },
      ],
      aircraft: [
        {
          id: 'ac_pia_1',
          operatorId: 'op_pia',
          type: 'ATR 42-500 (Verify Availability)',
          registration: null,
          seats: 48,
          capabilityNotes: 'Confirmed regional turboprop class; charter slot availability must be confirmed per flight.',
          provenance: 'operator_provided',
          verifiedBy: null,
          verifiedAt: null,
          evidenceNote: null,
        },
      ],
      documents: [],
      communications: [
        {
          id: 'comm_3',
          operatorId: 'op_pia',
          channel: 'email',
          direction: 'outbound',
          summary: 'Sent initial charter partnership inquiry for Tharparkar institutional pilot.',
          occurredAt: now,
          recordedBy: 'Sadia Junejo (Charter Coordinator)',
        },
      ],
      createdAt: now,
    },
  ];

  // Sample institutional organizations (Prospects for closed-group pilot)
  const organizations: OrganizationRecord[] = [
    {
      id: 'org_thar_energy',
      name: 'Thar Block-II Subcontractors Consortium (Sample Prospect)',
      category: 'energy_company',
      ntn: null,
      address: 'Islamkot Site Office, District Tharparkar',
      city: 'Islamkot',
      status: 'prospect',
      statusReason: 'Initial demand discovery — rotation staff & project engineers.',
      travelNotes: 'Mid-level managers and technical contractors rotating fortnightly between Islamkot and Karachi. Requires daytime return rotations.',
      contacts: [
        {
          id: 'oc_1',
          name: 'Engr. Tariq Memon',
          designation: 'Site Logistics Lead',
          phoneMasked: '+9230*** **19',
          email: 'logistics@thar-consortium.example',
          language: 'en',
          channel: 'whatsapp',
          isPrimary: true,
        },
      ],
      agreements: [],
      createdAt: now,
    },
    {
      id: 'org_indus_health',
      name: 'Thar Maternal & Specialist Health Network (Sample Prospect)',
      category: 'hospital_health',
      ntn: null,
      address: 'Civil Hospital Road, Mithi',
      city: 'Mithi',
      status: 'prospect',
      statusReason: 'Visiting specialist doctors & urgent medical referral block inquiry.',
      travelNotes: 'Visiting doctors from Karachi twice monthly; requests 10–15 seats per shared institutional rotation.',
      contacts: [
        {
          id: 'oc_2',
          name: 'Dr. Kavita Maheshwari',
          designation: 'Program Coordinator',
          phoneMasked: '+9233*** **84',
          email: 'coordinator@thar-health.example',
          language: 'en',
          channel: 'phone',
          isPrimary: true,
        },
      ],
      agreements: [],
      createdAt: now,
    },
  ];

  // Sample Charter Inquiry (for immediate workflow visibility — NO prices)
  const inquiries: CharterInquiryRecord[] = [
    {
      id: 'inq_pilot_01',
      reference: 'TAA-INQ-2026-0001',
      organizationId: 'org_thar_energy',
      organizationName: 'Thar Block-II Subcontractors Consortium (Sample Prospect)',
      organizationCategory: 'energy_company',
      contactName: 'Engr. Tariq Memon',
      contactDesignation: 'Site Logistics Lead',
      contactEmail: 'logistics@thar-consortium.example',
      contactPhoneMasked: '+9230*** **19',
      originText: 'Mai Bakhtawar Airport, Islamkot',
      destinationText: 'Jinnah International Airport, Karachi',
      dateFrom: futureDate(21).slice(0, 10),
      dateTo: futureDate(24).slice(0, 10),
      tripType: 'return',
      paxEstimate: 35,
      paxCategory: 'Energy & project sector staff / contractors',
      baggageNotes: 'Standard 15 kg check-in + 7 kg hand carry per passenger',
      assistanceNotes: 'Shuttle pickup required from Mithi & Islamkot site gate',
      additionalInfo: 'Interested in Mode A institutional pilot — direct airline contract with Thar Air Access coordination.',
      source: 'public_web',
      status: 'approved_for_quotation',
      decisionReason: 'Suitable for closed-group daytime pilot; approved to solicit comparative operator quotations.',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const charterRequests: CharterRequestRecord[] = [
    {
      id: 'cr_pilot_01',
      reference: 'TAA-CR-2026-0001',
      inquiryIds: ['inq_pilot_01'],
      routeId: 'rt_round_trip',
      windowFrom: futureDate(21).slice(0, 10),
      windowTo: futureDate(24).slice(0, 10),
      paxEstimate: 35,
      requirements:
        'Daytime-only non-scheduled institutional charter (Mai Bakhtawar Airport, Islamkot ↔ Karachi). Paired return flight (Thu out, Sun back). Mode A direct institutional contracting.',
      status: 'rfq_sent',
      rfqs: [
        {
          id: 'rfq_1',
          operatorId: 'op_assl',
          operatorName: 'ASSL Air',
          sentAt: now,
          channel: 'email',
          status: 'sent',
          reminderAt: futureDate(4),
          rfqText:
            'RFQ TAA-CR-2026-0001: Requesting itemized charter quotation for Islamkot (OPIS) ↔ Karachi (OPKC), ~35 passengers (or smallest suitable turboprop), daytime window only. Please state aircraft type, seats, inclusions/exclusions, validity, cancellation & payment terms. (No personal passenger data included.)',
        },
        {
          id: 'rfq_2',
          operatorId: 'op_southair',
          operatorName: 'South Air',
          sentAt: now,
          channel: 'email',
          status: 'sent',
          reminderAt: futureDate(4),
          rfqText:
            'RFQ TAA-CR-2026-0001: Requesting itemized charter quotation for Islamkot (OPIS) ↔ Karachi (OPKC), ~35–48 passengers, daytime window only. Please state aircraft type, seats, inclusions/exclusions, validity, cancellation & payment terms. (No personal passenger data included.)',
        },
      ],
      createdAt: now,
    },
  ];

  // Flight Opportunity (strictly in early Proposed / DemandCollection planning state — NO default commercial prices per FR-PAY-05!)
  const opportunities: FlightOpportunityRecord[] = [
    {
      id: 'fo_pilot_01',
      reference: 'TAA-OPP-2026-0001',
      routeId: 'rt_round_trip',
      routeLabel: 'Islamkot ↔ Karachi (Paired Round Trip)',
      charterRequestId: 'cr_pilot_01',
      operatorId: null,
      operatorName: null,
      selectedQuotationId: null,
      aircraftType: 'Pending operator quotation selection',
      pairedOpportunityId: null,
      tripType: 'return',
      proposedDepartureAt: futureDate(21, 5), // 10:00 PKT (daytime)
      proposedReturnAt: futureDate(24, 10), // 15:00 PKT (daytime)
      capacity: 40,
      status: 'demand_collection',
      reservationMode: 'A',
      institutionContractRef: null,
      partnerAgreementRef: null,
      feeType: 'fixed',
      feeValue: 0,
      pricingApproved: false,
      pricingApprovedBy: null,
      leadTimeDaysRequired: 5,
      leadTimeOverrideReason: null,
      manifestDeadlineHours: 72,
      costLines: [], // ZERO default commercial prices per FR-PAY-05!
      readinessChecks: createDefaultReadinessChecks(),
      confirmedAt: null,
      confirmedBy: null,
      approverNote: null,
      cancelledReason: null,
      clearanceId: null,
      statusHistory: [
        {
          fromStatus: 'draft',
          toStatus: 'demand_collection',
          reason: 'Opened internal closed-group demand discovery pending written operator quotations (Proposed: not confirmed).',
          changedBy: 'Ganpat Meghwar (Company Admin)',
          changedAt: now,
        },
      ],
      createdAt: now,
    },
  ];

  // Sample non-binding passenger interests (NO CNIC!)
  const seedInterests: {
    ref: string;
    name: string;
    phone: string;
    routeId: string;
    routeLabel: string;
    purpose: string;
    segment: PassengerInterestRecord['segment'];
    count: number;
    inst: string | null;
    lang: 'en' | 'ur' | 'sd';
    verified: boolean;
  }[] = [
    {
      ref: 'TAA-INT-2026-00001',
      name: 'Dr. Rajesh Kumar',
      phone: '+923002145678',
      routeId: 'rt_round_trip',
      routeLabel: 'Islamkot ↔ Karachi (Paired Round Trip)',
      purpose: 'Specialist medical consultation & hospital visit',
      segment: 'patients_families',
      count: 2,
      inst: 'Mithi Health Circle',
      lang: 'sd',
      verified: true,
    },
    {
      ref: 'TAA-INT-2026-00002',
      name: 'Engr. Farhan Shaikh',
      phone: '+923212987654',
      routeId: 'rt_isl_khi',
      routeLabel: 'Islamkot (Tharparkar) → Karachi',
      purpose: 'Energy project rotation & site work',
      segment: 'energy_project',
      count: 4,
      inst: 'Thar Block-II Subcontractors Consortium',
      lang: 'en',
      verified: true,
    },
    {
      ref: 'TAA-INT-2026-00003',
      name: 'Advocate Saima Bajeer',
      phone: '+923332445566',
      routeId: 'rt_round_trip',
      routeLabel: 'Islamkot ↔ Karachi (Paired Round Trip)',
      purpose: 'High Court hearing & legal work in Karachi',
      segment: 'professionals_students',
      count: 1,
      inst: 'Tharparkar Bar Association',
      lang: 'ur',
      verified: false,
    },
    {
      ref: 'TAA-INT-2026-00004',
      name: 'Narain Das',
      phone: '+923452119900',
      routeId: 'rt_khi_isl',
      routeLabel: 'Karachi → Islamkot (Tharparkar)',
      purpose: 'Family festival travel (Diwali / Holi)',
      segment: 'festival_event',
      count: 3,
      inst: 'Thari Community Association Karachi',
      lang: 'sd',
      verified: true,
    },
  ];

  const interests: InternalPassengerInterest[] = seedInterests.map((item, idx) => ({
    id: `int_seed_${idx + 1}`,
    reference: item.ref,
    fullName: item.name,
    phoneEnc: encryptField(item.phone),
    phoneHash: blindIndex(item.phone),
    phoneLast4: item.phone.slice(-4),
    phoneMasked: maskPhone(item.phone),
    routeId: item.routeId,
    routeLabel: item.routeLabel,
    travelPurpose: item.purpose,
    segment: item.segment,
    preferredFrom: futureDate(15).slice(0, 10),
    preferredTo: futureDate(45).slice(0, 10),
    travellerCount: item.count,
    institutionText: item.inst,
    language: item.lang,
    status: item.verified ? 'verified' : 'registered',
    verifiedAt: item.verified ? now : null,
    possibleDuplicateOf: null,
    duplicateResolved: false,
    consentVersion: 'v1.0-draft',
    consentGivenAt: now,
    idempotencyKey: `seed_int_${idx + 1}`,
    createdAt: now,
  }));

  // Seed one passenger record (converted from verified institutional interest) for Manifest/Group demonstration
  const p1Cnic = '4430312345671';
  const p1Phone = '+923212987654';
  const passengers: InternalPassenger[] = [
    {
      id: 'pax_seed_1',
      interestId: 'int_seed_2',
      fullName: 'Farhan Shaikh',
      dob: '1988-05-14',
      sex: 'M',
      idType: 'CNIC',
      cnicEnc: encryptField(p1Cnic),
      cnicHash: blindIndex(p1Cnic),
      cnicMasked: maskCnic(p1Cnic),
      phoneEnc: encryptField(p1Phone),
      phoneHash: blindIndex(p1Phone),
      phoneMasked: maskPhone(p1Phone),
      email: 'farhan.shaikh@thar-consortium.example',
      specialAssistance: null,
      erasedAt: null,
      createdAt: now,
    },
  ];

  const groups: PassengerGroupRecord[] = [
    {
      id: 'grp_pilot_01',
      name: 'Pilot Institutional Cohort A (Thar Block-II + Health)',
      type: 'institution',
      organizationId: 'org_thar_energy',
      opportunityId: 'fo_pilot_01',
      leadContactName: 'Engr. Tariq Memon',
      targetSize: 35,
      status: 'forming',
      members: [
        {
          passengerId: 'pax_seed_1',
          passengerName: 'Farhan Shaikh',
          legNeed: 'both',
          status: 'confirmed',
        },
      ],
      sponsoredSeats: [
        {
          id: 'sp_1',
          sponsorName: 'Community Medical Support Pool (Proposed)',
          seats: 4,
          conditions: 'Reserved for Tharparkar patients needing specialist hospital care in Karachi.',
        },
      ],
      createdAt: now,
    },
  ];

  // Ground Transport seed data (SDS Table 9 + FR-GND-02: Mithi, Chachro, Nagarparkar, Mai Bakhtawar Airport)
  const pickupPoints: PickupPointRecord[] = [
    { id: 'pp_mithi', name: 'Mithi (Kashmir Chowk / City Help Desk)', coordinatesLabel: '24.7400° N, 69.8000° E', active: true },
    { id: 'pp_chachro', name: 'Chachro Town Center', coordinatesLabel: '25.1167° N, 70.2500° E', active: true },
    { id: 'pp_nagarparkar', name: 'Nagarparkar Main Bus Stand', coordinatesLabel: '24.3572° N, 70.7556° E', active: true },
    { id: 'pp_airport', name: 'Mai Bakhtawar Airport, Islamkot', coordinatesLabel: '24.8490° N, 70.3510° E', active: true },
  ];

  const vehicles: VehicleRecord[] = [
    { id: 'veh_1', label: 'Thar Coaster #1', type: 'Toyota Coaster (28-Seater)', capacity: 28, registration: 'SINDH-TH-01 (TBD)', active: true },
    { id: 'veh_2', label: 'Mithi Hiace Shuttle', type: 'Toyota Hiace High-Roof (14-Seater)', capacity: 14, registration: 'SINDH-TH-02 (TBD)', active: true },
  ];

  const drivers: DriverRecord[] = [
    { id: 'drv_1', name: 'Haji Allah Dino', phoneMasked: '+9230*** **71', licenceRef: 'LTV-SINDH-4419', active: true },
    { id: 'drv_2', name: 'Prem Chand', phoneMasked: '+9233*** **52', licenceRef: 'LTV-SINDH-8821', active: true },
  ];

  const transfers: GroundTransferRecord[] = [
    {
      id: 'trf_1',
      opportunityId: 'fo_pilot_01',
      opportunityRef: 'TAA-OPP-2026-0001',
      direction: 'to_airport',
      pickupPointId: 'pp_mithi',
      pickupPointName: 'Mithi (Kashmir Chowk / City Help Desk)',
      scheduledAt: futureDate(21, 3), // 08:00 PKT
      vehicleId: 'veh_2',
      vehicleLabel: 'Mithi Hiace Shuttle',
      vehicleCapacity: 14,
      driverId: 'drv_1',
      driverName: 'Haji Allah Dino',
      status: 'planned',
      costAmount: 0,
      passengers: [
        {
          passengerId: 'pax_seed_1',
          fullName: 'Farhan Shaikh',
          pickupPointName: 'Mithi (Kashmir Chowk / City Help Desk)',
        },
      ],
    },
  ];

  const settings: SystemSettingsRecord = {
    legalEntityName: 'Thar Mobility Access (SMC-Private) Limited (Proposed — Not Yet Registered)',
    companyRegistrationStatus: 'Planning Stage — SECP company registration & name approval pending [UA-04]',
    disclosureStrip:
      'Thar Air Access is a charter facilitation service. Flights are operated by licensed airlines, which are responsible for aircraft, crew, safety and conditions of carriage. This is not a flight booking site and no timetable is published.',
    interestBanner: 'Register your interest. No payment now. This is not a reservation.',
    whatsappNumber: '+92 300 000 0000',
    supportPhone: '+92 300 000 0000',
    supportEmail: 'contact@tharairaccess.pk',
    supportHours: 'Mon–Sat, 09:00–18:00 PKT (Sindhi, Urdu, Dhatki & English)',
    minLeadTimeDays: 5,
    manifestDeadlineHours: 72,
    daytimeStart: '07:00',
    daytimeEnd: '17:30',
    modeCEnabled: false,
    paymentCollectionEnabled: false,
    publicSalesEnabled: false,
    publicOpportunitiesEnabled: false,
    privacyNoticeVersion: 'v1.0-draft',
    updatedBy: 'System Initialization',
    updatedAt: now,
  };

  const firstAuditPayload = JSON.stringify({
    id: 1,
    at: now,
    actor: 'system',
    action: 'PLATFORM_INITIALIZED',
    entityType: 'system_settings',
    entityId: 'global',
  });
  const firstHash = sha256Hex(`GENESIS:${firstAuditPayload}`);

  return {
    users,
    sessions: [],
    airports,
    routes,
    organizations,
    operators,
    inquiries,
    charterRequests,
    quotations: [],
    opportunities,
    interests,
    passengers,
    groups,
    reservations: [],
    payments: [],
    refunds: [],
    manifests: [],
    pickupPoints,
    vehicles,
    drivers,
    transfers,
    tickets: [],
    notifications: [],
    clearances: [], // Zero active clearances at launch — Mode C, payment collection, public sales ALL OFF!
    auditLogs: [
      {
        id: 1,
        at: now,
        actorUserId: null,
        actorEmail: 'system@tharairaccess.pk',
        actorRole: 'SYSTEM',
        actorIp: '127.0.0.1',
        action: 'PLATFORM_INITIALIZED',
        entityType: 'system_settings',
        entityId: 'global',
        before: null,
        after: {
          modeCEnabled: false,
          paymentCollectionEnabled: false,
          publicSalesEnabled: false,
          defaultCommercialPrices: 'NONE',
        },
        requestId: 'init-0001',
        prevHash: 'GENESIS',
        rowHash: firstHash,
      },
    ],
    settings,
    idempotencyCache: {},
    counters: {
      interest: 4,
      inquiry: 1,
      request: 1,
      opportunity: 1,
      reservation: 0,
      ticket: 0,
      audit: 1,
    },
  };
}

class StoreManager {
  private db: PlatformDatabase;

  constructor() {
    this.db = this.load();
  }

  private load(): PlatformDatabase {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(raw) as PlatformDatabase;
      }
    } catch {
      // Fallback to fresh seed if corrupted
    }
    const seed = buildSeedDatabase();
    this.persist(seed);
    return seed;
  }

  private persist(data: PlatformDatabase) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmp = `${DATA_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmp, DATA_FILE);
    } catch (err) {
      console.error('Store persistence error:', err);
    }
  }

  public get(): PlatformDatabase {
    return this.db;
  }

  public save() {
    this.persist(this.db);
  }

  public nextId(prefix: string): string {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }

  public nextReference(kind: 'interest' | 'inquiry' | 'request' | 'opportunity' | 'reservation' | 'ticket'): string {
    const year = new Date().getFullYear();
    this.db.counters[kind] += 1;
    const seq = this.db.counters[kind];
    const map: Record<typeof kind, { code: string; pad: number }> = {
      interest: { code: 'INT', pad: 5 },
      inquiry: { code: 'INQ', pad: 4 },
      request: { code: 'CR', pad: 4 },
      opportunity: { code: 'OPP', pad: 4 },
      reservation: { code: 'RES', pad: 5 },
      ticket: { code: 'TKT', pad: 4 },
    };
    const cfg = map[kind];
    return `TAA-${cfg.code}-${year}-${String(seq).padStart(cfg.pad, '0')}`;
  }

  public appendAudit(entry: {
    actorUserId: string | null;
    actorEmail: string;
    actorRole: RoleCode | 'PUBLIC' | 'SYSTEM';
    actorIp: string;
    action: string;
    entityType: string;
    entityId: string;
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
    requestId: string;
  }) {
    this.db.counters.audit += 1;
    const id = this.db.counters.audit;
    const at = new Date().toISOString();
    const prevHash =
      this.db.auditLogs.length > 0
        ? this.db.auditLogs[this.db.auditLogs.length - 1].rowHash
        : 'GENESIS';
    const payload = JSON.stringify({
      id,
      at,
      actorUserId: entry.actorUserId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      before: entry.before ?? null,
      after: entry.after ?? null,
    });
    const rowHash = sha256Hex(`${prevHash}:${payload}`);
    this.db.auditLogs.push({
      id,
      at,
      actorUserId: entry.actorUserId,
      actorEmail: entry.actorEmail,
      actorRole: entry.actorRole,
      actorIp: entry.actorIp,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      before: entry.before ?? null,
      after: entry.after ?? null,
      requestId: entry.requestId,
      prevHash,
      rowHash,
    });
    this.save();
  }
}

export const store = new StoreManager();
