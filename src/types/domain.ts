export type RoleCode = 'SA' | 'CA' | 'OM' | 'CC' | 'FM' | 'GC' | 'CS';

export type LanguageCode = 'en' | 'ur' | 'sd';

export type CostBasis = 'estimate' | 'quoted' | 'actual';

export type ReservationMode = 'A' | 'B' | 'C';

export type OrganizationCategory =
  | 'energy_company'
  | 'ngo_development'
  | 'hospital_health'
  | 'educational'
  | 'corporate'
  | 'government'
  | 'community_association'
  | 'other';

export type OrganizationStatus = 'prospect' | 'active' | 'inactive' | 'blocked';

export type OperatorStatus =
  | 'prospect'
  | 'approached'
  | 'responded'
  | 'approved_for_quoting'
  | 'active'
  | 'suspended'
  | 'do_not_use';

export type InquiryStatus =
  | 'new'
  | 'under_review'
  | 'information_requested'
  | 'approved_for_quotation'
  | 'rejected'
  | 'converted'
  | 'closed';

export type QuotationStatus =
  | 'requested'
  | 'received'
  | 'under_review'
  | 'shortlisted'
  | 'selected'
  | 'rejected'
  | 'expired'
  | 'withdrawn';

export type OpportunityStatus =
  | 'draft'
  | 'inquiry'
  | 'quotation_requested'
  | 'under_negotiation'
  | 'proposed'
  | 'demand_collection'
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'cancelled'
  | 'completed';

export type InterestStatus = 'registered' | 'verified' | 'withdrawn' | 'converted';

export type DemandSegment =
  | 'energy_project'
  | 'ngo_health_dev'
  | 'patients_families'
  | 'professionals_students'
  | 'festival_event'
  | 'other';

export type ReservationStatus =
  | 'requested'
  | 'held'
  | 'awaiting_payment'
  | 'confirmed'
  | 'cancelled'
  | 'no_show'
  | 'completed'
  | 'rolled_over';

export type PaymentStatus =
  | 'pending'
  | 'awaiting_payment'
  | 'partially_paid'
  | 'paid'
  | 'refunded'
  | 'partially_refunded'
  | 'rolled_over';

export type ManifestStatus = 'draft' | 'approved' | 'submitted' | 'superseded';

export type TransferStatus =
  | 'planned'
  | 'assigned'
  | 'notified'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'delayed';

export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export type ReadinessCheckCode =
  | 'OPERATOR_CONFIRMATION'
  | 'AIRCRAFT_CAPACITY'
  | 'AIRPORT_READINESS'
  | 'MODE_CLEARANCE'
  | 'PAYMENT_ARRANGEMENT'
  | 'MANIFEST_PLAN'
  | 'RETURN_ARRANGEMENT'
  | 'GROUND_TRANSPORT';

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: RoleCode;
  status: 'invited' | 'active' | 'deactivated';
  mfaEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface SiteConfigPublic {
  brandName: string;
  legalEntityName: string;
  companyRegistrationStatus: string;
  disclosureStrip: string;
  interestBanner: string;
  whatsappNumber: string;
  supportPhone: string;
  supportEmail: string;
  supportHours: string;
  languages: { code: LanguageCode; label: string; nativeLabel: string; dir: 'ltr' | 'rtl' }[];
  dhatkiNote: string;
  routes: { id: string; code: string; label: string; origin: string; destination: string }[];
  featureFlags: {
    publicSalesEnabled: boolean;
    modeCEnabled: boolean;
    paymentCollectionEnabled: boolean;
    publicOpportunitiesEnabled: boolean;
  };
  privacyNoticeVersion: string;
}

export interface AirportRecord {
  id: string;
  icao: string;
  iata: string;
  name: string;
  city: string;
  runwayNote: string;
  hoursConfirmed: boolean;
  nightOpsConfirmed: boolean | null; // null = unknown (UA-05)
  fireCategory: string | null;
  confirmationSource: string | null;
  confirmedAt: string | null;
}

export interface RouteRecord {
  id: string;
  originAirportId: string;
  destinationAirportId: string;
  label: string;
  active: boolean;
}

export interface OrganizationRecord {
  id: string;
  name: string;
  category: OrganizationCategory;
  ntn: string | null;
  address: string;
  city: string;
  status: OrganizationStatus;
  statusReason: string | null;
  travelNotes: string;
  contacts: {
    id: string;
    name: string;
    designation: string;
    phoneMasked: string;
    email: string;
    language: LanguageCode;
    channel: 'phone' | 'whatsapp' | 'email';
    isPrimary: boolean;
  }[];
  agreements: {
    id: string;
    type: string;
    reference: string;
    startDate: string;
    endDate: string;
    status: 'draft' | 'active' | 'expired';
  }[];
  createdAt: string;
}

export interface AircraftRecord {
  id: string;
  operatorId: string;
  type: string;
  registration: string | null;
  seats: number;
  capabilityNotes: string;
  provenance: 'operator_provided' | 'verified';
  verifiedBy: string | null;
  verifiedAt: string | null;
  evidenceNote: string | null;
}

export interface OperatorDocumentRecord {
  id: string;
  operatorId: string;
  docType: string;
  number: string;
  issuedOn: string;
  expiresOn: string;
  provenance: 'operator_provided' | 'verified';
  verifiedBy: string | null;
  verifiedAt: string | null;
}

export interface OperatorCommunicationRecord {
  id: string;
  operatorId: string;
  channel: 'email' | 'phone' | 'meeting' | 'whatsapp';
  direction: 'outbound' | 'inbound';
  summary: string;
  occurredAt: string;
  recordedBy: string;
}

export interface OperatorRecord {
  id: string;
  legalName: string;
  tradingName: string;
  status: OperatorStatus;
  statusReason: string | null;
  exclusivityClauseNote: string | null;
  notes: string;
  contacts: { id: string; name: string; role: string; email: string; phoneMasked: string }[];
  aircraft: AircraftRecord[];
  documents: OperatorDocumentRecord[];
  communications: OperatorCommunicationRecord[];
  createdAt: string;
}

export interface CharterInquiryRecord {
  id: string;
  reference: string;
  organizationId: string;
  organizationName: string;
  organizationCategory: OrganizationCategory;
  contactName: string;
  contactDesignation: string;
  contactEmail: string;
  contactPhoneMasked: string;
  originText: string;
  destinationText: string;
  dateFrom: string;
  dateTo: string;
  tripType: 'one_way' | 'return';
  paxEstimate: number;
  paxCategory: string;
  baggageNotes: string;
  assistanceNotes: string;
  additionalInfo: string;
  source: 'public_web' | 'phone' | 'whatsapp' | 'email' | 'in_person';
  status: InquiryStatus;
  decisionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CharterRequestRecord {
  id: string;
  reference: string;
  inquiryIds: string[];
  routeId: string;
  windowFrom: string;
  windowTo: string;
  paxEstimate: number;
  requirements: string;
  status: 'open' | 'rfq_sent' | 'quoted' | 'selected' | 'closed';
  rfqs: {
    id: string;
    operatorId: string;
    operatorName: string;
    sentAt: string;
    channel: 'email' | 'phone';
    status: 'draft' | 'sent' | 'responded' | 'declined' | 'unresponsive';
    reminderAt: string;
    rfqText: string;
  }[];
  createdAt: string;
}

export interface QuotationItemRecord {
  id: string;
  itemType: 'charter' | 'landing' | 'parking' | 'handling' | 'security' | 'tax' | 'other';
  description: string;
  amount: number;
  included: boolean;
  isTax: boolean;
}

export interface OperatorQuotationRecord {
  id: string;
  charterRequestId: string;
  operatorId: string;
  operatorName: string;
  aircraftId: string | null;
  aircraftType: string;
  aircraftProvenance: 'operator_provided' | 'verified';
  version: number;
  supersedesId: string | null;
  status: QuotationStatus;
  currency: string;
  totalAmount: number;
  seatsOffered: number;
  proposedDeparture: string;
  proposedReturn: string | null;
  availabilityNotes: string;
  validUntil: string;
  cancellationTerms: string;
  paymentTerms: string;
  inclusions: string[];
  exclusions: string[];
  items: QuotationItemRecord[];
  exclusivityProposed: boolean;
  receivedAt: string;
  selectedBy: string | null;
  selectionRationale: string | null;
}

export interface OpportunityCostLine {
  id: string;
  component: 'charter' | 'airport_handling' | 'admin' | 'ground' | 'other';
  amount: number;
  basis: CostBasis;
  sourceQuotationId: string | null;
  version: number;
  note: string;
  updatedAt: string;
}

export interface ReadinessCheckItem {
  code: ReadinessCheckCode;
  label: string;
  status: 'pending' | 'passed' | 'failed' | 'waived';
  evidenceNote: string;
  checkedBy: string | null;
  checkedAt: string | null;
}

export interface FlightOpportunityRecord {
  id: string;
  reference: string;
  routeId: string;
  routeLabel: string;
  charterRequestId: string | null;
  operatorId: string | null;
  operatorName: string | null;
  selectedQuotationId: string | null;
  aircraftType: string | null;
  pairedOpportunityId: string | null;
  tripType: 'one_way' | 'return';
  proposedDepartureAt: string;
  proposedReturnAt: string | null;
  capacity: number;
  status: OpportunityStatus;
  reservationMode: ReservationMode;
  institutionContractRef: string | null;
  partnerAgreementRef: string | null;
  feeType: 'fixed' | 'percent';
  feeValue: number;
  pricingApproved: boolean;
  pricingApprovedBy: string | null;
  leadTimeDaysRequired: number;
  leadTimeOverrideReason: string | null;
  manifestDeadlineHours: number;
  costLines: OpportunityCostLine[];
  readinessChecks: ReadinessCheckItem[];
  confirmedAt: string | null;
  confirmedBy: string | null;
  approverNote: string | null;
  cancelledReason: string | null;
  clearanceId: string | null;
  statusHistory: {
    fromStatus: string;
    toStatus: string;
    reason: string;
    changedBy: string;
    changedAt: string;
  }[];
  createdAt: string;
}

export interface PassengerInterestRecord {
  id: string;
  reference: string;
  fullName: string;
  phoneMasked: string;
  routeId: string;
  routeLabel: string;
  travelPurpose: string;
  segment: DemandSegment;
  preferredFrom: string;
  preferredTo: string;
  travellerCount: number;
  institutionText: string | null;
  language: LanguageCode;
  status: InterestStatus;
  verifiedAt: string | null;
  possibleDuplicateOf: string | null;
  duplicateResolved: boolean;
  consentVersion: string;
  consentGivenAt: string;
  createdAt: string;
}

export interface PassengerRecord {
  id: string;
  interestId: string | null;
  fullName: string;
  dob: string | null;
  sex: 'M' | 'F' | 'Other' | null;
  idType: 'CNIC' | 'Passport' | 'B-Form' | null;
  cnicMasked: string | null;
  phoneMasked: string;
  email: string | null;
  specialAssistance: string | null;
  erasedAt: string | null;
  createdAt: string;
}

export interface PassengerGroupRecord {
  id: string;
  name: string;
  type: 'institution' | 'event' | 'community' | 'sponsor';
  organizationId: string | null;
  opportunityId: string | null;
  leadContactName: string;
  targetSize: number;
  status: 'forming' | 'ready' | 'confirmed' | 'closed';
  members: {
    passengerId: string;
    passengerName: string;
    legNeed: 'outbound' | 'return' | 'both';
    status: 'invited' | 'unconfirmed' | 'confirmed' | 'withdrawn';
  }[];
  sponsoredSeats: {
    id: string;
    sponsorName: string;
    seats: number;
    conditions: string;
  }[];
  createdAt: string;
}

export interface ReservationRecord {
  id: string;
  reference: string;
  opportunityId: string;
  opportunityRef: string;
  operatingAirline: string;
  conditionsOfCarriageRef: string;
  passengerId: string;
  passengerName: string;
  groupId: string | null;
  leg: 'outbound' | 'return';
  fareCategory: 'full' | 'community' | 'sponsored';
  status: ReservationStatus;
  mode: ReservationMode;
  fareAmount: number;
  amountPaid: number;
  amountRefunded: number;
  paymentStatus: PaymentStatus;
  heldUntil: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  reservationId: string;
  reservationRef: string;
  opportunityId: string;
  amount: number;
  method: 'bank_transfer' | 'cash_office' | 'institution_direct' | 'partner_agency';
  reference: string;
  receivedAt: string;
  recordedBy: string;
  reversesPaymentId: string | null;
  reversalReason: string | null;
  reconciledAt: string | null;
  reconciledBy: string | null;
  statementRef: string | null;
}

export interface RefundRecord {
  id: string;
  reservationId: string;
  reservationRef: string;
  type: 'refund' | 'rollover';
  trigger:
    | 'MIN_NOT_REACHED'
    | 'CANCELLED_BY_COMPANY'
    | 'CANCELLED_BY_OPERATOR'
    | 'PASSENGER_CANCELLED'
    | 'WEATHER'
    | 'AIRPORT_LIMITATION';
  amountCalculated: number;
  amountApproved: number | null;
  reason: string;
  status: 'requested' | 'approved' | 'executed' | 'rejected';
  approvedBy: string | null;
  executedAt: string | null;
  payoutReference: string | null;
  rolloverOpportunityId: string | null;
  createdAt: string;
}

export interface ManifestRecord {
  id: string;
  opportunityId: string;
  opportunityRef: string;
  operatingAirline: string;
  version: number;
  status: ManifestStatus;
  fieldProfile: string[];
  contentSha256: string;
  generatedBy: string;
  generatedAt: string;
  approvedBy: string | null;
  approvedAt: string | null;
  passengers: {
    passengerId: string;
    fullName: string;
    dob: string | null;
    sex: string | null;
    idType: string | null;
    cnicMasked: string | null;
    phoneMasked: string;
    leg: string;
    validationIssues: string[];
  }[];
  submissions: {
    id: string;
    recipientType: 'operator' | 'airport' | 'asf';
    method: 'email' | 'hand_delivery' | 'portal';
    submittedAt: string;
    submittedBy: string;
    acknowledgementRef: string;
  }[];
}

export interface PickupPointRecord {
  id: string;
  name: string;
  coordinatesLabel: string;
  active: boolean;
}

export interface VehicleRecord {
  id: string;
  label: string;
  type: string;
  capacity: number;
  registration: string;
  active: boolean;
}

export interface DriverRecord {
  id: string;
  name: string;
  phoneMasked: string;
  licenceRef: string;
  active: boolean;
}

export interface GroundTransferRecord {
  id: string;
  opportunityId: string;
  opportunityRef: string;
  direction: 'to_airport' | 'from_airport';
  pickupPointId: string;
  pickupPointName: string;
  scheduledAt: string;
  vehicleId: string | null;
  vehicleLabel: string | null;
  vehicleCapacity: number;
  driverId: string | null;
  driverName: string | null;
  status: TransferStatus;
  costAmount: number;
  passengers: { passengerId: string; fullName: string; pickupPointName: string }[];
}

export interface SupportTicketRecord {
  id: string;
  reference: string;
  channel: 'web' | 'whatsapp' | 'phone' | 'email';
  category: string;
  language: LanguageCode;
  senderName: string;
  senderContactMasked: string;
  subject: string;
  status: SupportTicketStatus;
  assigneeName: string | null;
  messages: {
    id: string;
    sender: 'customer' | 'staff';
    body: string;
    sentAt: string;
  }[];
  createdAt: string;
}

export interface RegulatoryClearanceRecord {
  id: string;
  scope: 'mode_c' | 'payment_collection' | 'public_sales';
  title: string;
  issuer: string;
  issuedOn: string;
  referenceNumber: string;
  active: boolean;
  recordedBy: string;
  recordedAt: string;
  revokedAt: string | null;
}

export interface AuditLogRecord {
  id: number;
  at: string;
  actorUserId: string | null;
  actorEmail: string;
  actorRole: string;
  actorIp: string;
  action: string;
  entityType: string;
  entityId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  requestId: string;
  prevHash: string;
  rowHash: string;
}

export interface SystemSettingsRecord {
  legalEntityName: string;
  companyRegistrationStatus: string;
  disclosureStrip: string;
  interestBanner: string;
  whatsappNumber: string;
  supportPhone: string;
  supportEmail: string;
  supportHours: string;
  minLeadTimeDays: number;
  manifestDeadlineHours: number;
  daytimeStart: string;
  daytimeEnd: string;
  modeCEnabled: boolean;
  paymentCollectionEnabled: boolean;
  publicSalesEnabled: boolean;
  publicOpportunitiesEnabled: boolean;
  privacyNoticeVersion: string;
  updatedBy: string;
  updatedAt: string;
}
