import type {
  AirportRecord,
  CostBasis,
  FlightOpportunityRecord,
  OperatorQuotationRecord,
  OperatorRecord,
  RegulatoryClearanceRecord,
  SystemSettingsRecord,
} from '../types/domain.ts';

const BASIS_RANK: Record<CostBasis, number> = {
  estimate: 1,
  quoted: 2,
  actual: 3,
};

export function weakestBasis(bases: CostBasis[]): CostBasis {
  if (bases.length === 0) return 'estimate';
  return bases.reduce((min, cur) => (BASIS_RANK[cur] < BASIS_RANK[min] ? cur : min), bases[0]);
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function roundUpTo(val: number, step = 100): number {
  if (step <= 0) return round2(val);
  return Math.ceil(val / step) * step;
}

export interface CharterCostResult {
  complete: boolean;
  missingComponents: string[];
  parts: {
    charter: number;
    airportHandling: number;
    admin: number;
    ground: number;
    other: number;
  };
  total: number | null;
  basis: CostBasis | null;
}

/**
 * SDS §7.1 charterCost() — Never guesses missing required cost lines.
 */
export function computeCharterCost(
  opportunity: FlightOpportunityRecord,
  includeGroundInFare = false,
): CharterCostResult {
  const latestByComponent = new Map<string, { amount: number; basis: CostBasis; version: number }>();
  for (const line of opportunity.costLines) {
    const existing = latestByComponent.get(line.component);
    if (!existing || line.version >= existing.version) {
      latestByComponent.set(line.component, {
        amount: line.amount,
        basis: line.basis,
        version: line.version,
      });
    }
  }

  const requiredComponents = ['charter', 'airport_handling', 'admin'];
  const missingComponents = requiredComponents.filter((c) => !latestByComponent.has(c));

  const parts = {
    charter: latestByComponent.get('charter')?.amount ?? 0,
    airportHandling: latestByComponent.get('airport_handling')?.amount ?? 0,
    admin: latestByComponent.get('admin')?.amount ?? 0,
    ground: latestByComponent.get('ground')?.amount ?? 0,
    other: latestByComponent.get('other')?.amount ?? 0,
  };

  if (missingComponents.length > 0) {
    return {
      complete: false,
      missingComponents,
      parts,
      total: null,
      basis: null,
    };
  }

  let total = parts.charter + parts.airportHandling + parts.admin + parts.other;
  if (includeGroundInFare) total += parts.ground;

  const usedBases: CostBasis[] = [];
  for (const [comp, item] of latestByComponent.entries()) {
    if (comp === 'ground' && !includeGroundInFare) continue;
    usedBases.push(item.basis);
  }

  return {
    complete: true,
    missingComponents: [],
    parts,
    total: round2(total),
    basis: weakestBasis(usedBases),
  };
}

export interface FareEstimateResult {
  complete: boolean;
  missingComponents?: string[];
  error?: string;
  basePerSeat?: number;
  facilitationFee?: number;
  fullFare?: number;
  basis?: CostBasis;
  label?: 'APPROVED' | 'ESTIMATE, NOT A PRICE';
  divisor?: number;
}

/**
 * SDS §7.2 fareEstimate() — Default divisor policy: one_way_seats_all_legs
 */
export function computeFareEstimate(
  opportunity: FlightOpportunityRecord,
  seatsSoldPerLeg: number,
  fareRounding = 100,
): FareEstimateResult {
  const cost = computeCharterCost(opportunity);
  if (!cost.complete || cost.total === null || cost.basis === null) {
    return { complete: false, missingComponents: cost.missingComponents };
  }
  const legs = opportunity.tripType === 'return' ? 2 : 1;
  const divisor = seatsSoldPerLeg * legs;
  if (divisor < 1) {
    return { complete: false, error: 'NO_SEATS' };
  }
  const base = round2(cost.total / divisor);
  const fee =
    opportunity.feeType === 'fixed'
      ? round2(opportunity.feeValue)
      : round2((base * opportunity.feeValue) / 100);
  const fullFare = roundUpTo(base + fee, fareRounding);

  return {
    complete: true,
    basePerSeat: base,
    facilitationFee: fee,
    fullFare,
    basis: cost.basis,
    label: opportunity.pricingApproved ? 'APPROVED' : 'ESTIMATE, NOT A PRICE',
    divisor,
  };
}

export interface BreakEvenResult {
  complete: boolean;
  missingComponents?: string[];
  viable?: boolean;
  reason?: string;
  breakEvenSeatsAcrossLegs?: number;
  breakEvenPerLeg?: number;
  feasible?: boolean;
  basis?: CostBasis;
}

/**
 * SDS §7.3 breakEven()
 */
export function computeBreakEven(
  opportunity: FlightOpportunityRecord,
  pricePerSeat: number,
): BreakEvenResult {
  const cost = computeCharterCost(opportunity);
  if (!cost.complete || cost.total === null || cost.basis === null) {
    return { complete: false, missingComponents: cost.missingComponents };
  }
  const fee =
    opportunity.feeType === 'fixed'
      ? opportunity.feeValue
      : round2((pricePerSeat * opportunity.feeValue) / (100 + opportunity.feeValue));
  const contribution = pricePerSeat - fee;
  if (contribution <= 0) {
    return { complete: true, viable: false, reason: 'PRICE_BELOW_COST_SHARE', basis: cost.basis };
  }
  const legs = opportunity.tripType === 'return' ? 2 : 1;
  const breakEvenSeatsAcrossLegs = Math.ceil(cost.total / contribution);
  const breakEvenPerLeg = Math.ceil(breakEvenSeatsAcrossLegs / legs);

  return {
    complete: true,
    viable: true,
    breakEvenSeatsAcrossLegs,
    breakEvenPerLeg,
    feasible: breakEvenPerLeg <= opportunity.capacity,
    basis: cost.basis,
  };
}

/**
 * SDS §7.3 Regression Fixture (TC-14) — Explicitly marked illustrative only; NEVER used as commercial defaults.
 */
export function runIllustrativeDesignNoteFixture() {
  const fare = 19500;
  const registrationFees = 100000;
  const otherCosts = 225000;
  const legs = 2;
  const charterCosts = [1450000, 2000000, 2500000, 3000000];
  const paxScenarios = [65, 50];
  return {
    isIllustrativeOnly: true,
    warning:
      'Design Note Section 9.2 illustrative regression fixture ONLY — NOT commercial quotes or approved fares (FR-PAY-05, UA-09).',
    inputs: { fare, registrationFees, otherCosts, legs },
    rows: charterCosts.map((charter) => ({
      charterCost: charter,
      netAt65PaxPerLeg: fare * 65 * legs + registrationFees - charter - otherCosts,
      netAt50PaxPerLeg: fare * 50 * legs + registrationFees - charter - otherCosts,
      byPax: paxScenarios.map((pax) => ({
        pax,
        net: fare * pax * legs + registrationFees - charter - otherCosts,
      })),
    })),
  };
}

/**
 * SDS §7.5 validateReadiness() — Three separate gates: economic indicator, readiness checklist, human confirmation.
 */
export function validateFlightReadiness(params: {
  opportunity: FlightOpportunityRecord;
  selectedQuotation: OperatorQuotationRecord | null;
  operator: OperatorRecord | null;
  originAirport: AirportRecord | null;
  activeClearances: RegulatoryClearanceRecord[];
  confirmedPaxCount: number;
  settings: SystemSettingsRecord;
  now?: Date;
}) {
  const {
    opportunity,
    selectedQuotation,
    operator,
    originAirport,
    activeClearances,
    confirmedPaxCount,
    settings,
  } = params;
  const now = params.now ?? new Date();
  const block: { rule: string; message: string }[] = [];
  const warn: { rule: string; message: string }[] = [];

  if (opportunity.status !== 'awaiting_confirmation') {
    block.push({
      rule: 'WRONG_STATE',
      message: 'Opportunity must be in Awaiting Confirmation status before confirmation.',
    });
  }

  if (!selectedQuotation || selectedQuotation.status !== 'selected') {
    block.push({
      rule: 'QUOTATION_NOT_VALID',
      message: 'No selected operator quotation is linked to this opportunity.',
    });
  } else if (new Date(selectedQuotation.validUntil) < now) {
    block.push({
      rule: 'QUOTATION_EXPIRED',
      message: `Selected quotation expired on ${selectedQuotation.validUntil}. Revalidation required.`,
    });
  }

  if (!operator || !['approved_for_quoting', 'active'].includes(operator.status)) {
    block.push({
      rule: 'OPERATOR_NOT_ELIGIBLE',
      message: 'Selected operator must be Approved for Quoting or Active.',
    });
  }

  const getCheck = (code: string) => opportunity.readinessChecks.find((c) => c.code === code);

  if (getCheck('OPERATOR_CONFIRMATION')?.status !== 'passed') {
    block.push({
      rule: 'OPERATOR_CONFIRMATION_MISSING',
      message: 'Written operator confirmation is not recorded as passed (FR-CH-15).',
    });
  }

  const airportCheck = getCheck('AIRPORT_READINESS');
  if (airportCheck?.status !== 'passed' && airportCheck?.status !== 'waived') {
    block.push({
      rule: 'AIRPORT_READINESS_UNCONFIRMED',
      message: 'Airport readiness (operating hours, RFF category, ASF arrangements) is unconfirmed (UA-05, UA-06, UA-07).',
    });
  }

  if (originAirport && !originAirport.hoursConfirmed) {
    warn.push({
      rule: 'AIRPORT_HOURS_UNCONFIRMED',
      message: `${originAirport.name} operating hours and night capability remain unconfirmed in airport records (UA-05, UA-06).`,
    });
  }

  if (opportunity.reservationMode === 'C') {
    const hasClearance = activeClearances.some((c) => c.scope === 'mode_c' && c.active);
    if (!hasClearance || !settings.modeCEnabled) {
      block.push({
        rule: 'MODE_CLEARANCE_MISSING',
        message: 'Reservation Mode C requires an active recorded regulatory clearance and Super Admin activation (FR-RES-02).',
      });
    }
  } else if (opportunity.reservationMode === 'A' && !opportunity.institutionContractRef) {
    block.push({
      rule: 'INSTITUTION_CONTRACT_MISSING',
      message: 'Mode A requires a recorded institutional direct contract reference with the operator.',
    });
  } else if (opportunity.reservationMode === 'B' && !opportunity.partnerAgreementRef) {
    block.push({
      rule: 'PARTNER_AGREEMENT_MISSING',
      message: 'Mode B requires a recorded licensed travel-agency partner agreement reference.',
    });
  }

  if (!opportunity.pricingApproved) {
    block.push({
      rule: 'PRICING_NOT_APPROVED',
      message: 'Final cost inputs and fare configuration have not been approved by Finance (FR-PAY-05).',
    });
  }

  const departureDate = new Date(opportunity.proposedDepartureAt);
  const daysUntilDeparture = (departureDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  if (daysUntilDeparture < opportunity.leadTimeDaysRequired && !opportunity.leadTimeOverrideReason) {
    block.push({
      rule: 'LEAD_TIME_BELOW_MINIMUM',
      message: `Departure is ${Math.max(0, Math.floor(daysUntilDeparture))} days away; minimum lead time is ${opportunity.leadTimeDaysRequired} days unless an audited override is recorded (BR-08, FR-CH-14).`,
    });
  }

  // Daytime window check (07:00 - 17:30 PKT / UTC+5)
  const pktHour = (departureDate.getUTCHours() + 5) % 24;
  if (pktHour < 7 || pktHour >= 17) {
    warn.push({
      rule: 'OUTSIDE_DAYTIME_WINDOW',
      message: 'Proposed departure falls outside the configured daytime operating window (BR-05, UA-05).',
    });
  }

  const returnCheck = getCheck('RETURN_ARRANGEMENT');
  if (
    opportunity.tripType === 'one_way' &&
    !opportunity.pairedOpportunityId &&
    returnCheck?.status !== 'passed' &&
    returnCheck?.status !== 'waived'
  ) {
    block.push({
      rule: 'RETURN_ARRANGEMENT_MISSING',
      message: 'One-way opportunity has no paired return flight or recorded return arrangement check (BR-09, FR-CH-12).',
    });
  }

  // Break-even / minimum demand check
  const cost = computeCharterCost(opportunity);
  let minRequired = Math.max(1, Math.ceil(opportunity.capacity * 0.6));
  if (cost.complete) {
    const est = computeFareEstimate(opportunity, Math.max(1, Math.ceil(opportunity.capacity * 0.7)));
    if (est.complete && est.fullFare) {
      const be = computeBreakEven(opportunity, est.fullFare);
      if (be.complete && be.viable && be.breakEvenPerLeg) {
        minRequired = be.breakEvenPerLeg;
      }
    }
  }
  if (confirmedPaxCount < minRequired) {
    block.push({
      rule: 'BELOW_MINIMUM_DEMAND',
      message: `Confirmed demand (${confirmedPaxCount}) is below the calculated minimum passenger count (${minRequired}) (BR-06, FR-CH-15).`,
    });
  }

  const manifestDeadline = new Date(
    departureDate.getTime() - opportunity.manifestDeadlineHours * 60 * 60 * 1000,
  );
  if (now > manifestDeadline) {
    block.push({
      rule: 'MANIFEST_DEADLINE_PASSED',
      message: `The ${opportunity.manifestDeadlineHours}-hour manifest deadline has already passed.`,
    });
  }

  return {
    block,
    warn,
    minimumRequiredPax: minRequired,
    confirmedPaxCount,
    manifestDeadlineAt: manifestDeadline.toISOString(),
    canRequestApproval: block.length === 0,
  };
}

/**
 * SDS §7.6 calcRefund() & rollover()
 */
export function calculateRefundPreview(params: {
  netPaid: number;
  trigger:
    | 'MIN_NOT_REACHED'
    | 'CANCELLED_BY_COMPANY'
    | 'CANCELLED_BY_OPERATOR'
    | 'PASSENGER_CANCELLED'
    | 'WEATHER'
    | 'AIRPORT_LIMITATION';
  daysBeforeDeparture: number;
  operatorDeductionPercent?: number;
}) {
  const { netPaid, trigger, daysBeforeDeparture, operatorDeductionPercent } = params;
  let deduction = 0;
  let ruleExplanation = '';

  if (
    trigger === 'MIN_NOT_REACHED' ||
    trigger === 'CANCELLED_BY_COMPANY' ||
    trigger === 'CANCELLED_BY_OPERATOR'
  ) {
    deduction = 0;
    ruleExplanation = 'Full refund or rollover eligible when minimum demand is not met or flight is cancelled by company/operator (BR-10).';
  } else if (trigger === 'PASSENGER_CANCELLED') {
    const pct =
      operatorDeductionPercent !== undefined
        ? operatorDeductionPercent
        : daysBeforeDeparture >= 7
          ? 10
          : daysBeforeDeparture >= 3
            ? 25
            : 50;
    deduction = round2((netPaid * pct) / 100);
    ruleExplanation = `Passenger cancellation (${Math.max(0, Math.floor(daysBeforeDeparture))} days prior): ${pct}% airline cancellation tier applied per configured operator terms.`;
  } else {
    const pct = operatorDeductionPercent ?? 10;
    deduction = round2((netPaid * pct) / 100);
    ruleExplanation = 'Weather / airport disruption: only non-recoverable operator charges deducted per airline disruption policy.';
  }

  deduction = Math.min(deduction, netPaid);
  const refundable = round2(Math.max(0, netPaid - deduction));

  return {
    netPaid: round2(netPaid),
    deduction,
    refundable,
    options: ['refund', 'rollover'] as const,
    ruleExplanation,
  };
}
