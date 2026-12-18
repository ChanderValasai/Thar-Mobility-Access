export function RouteSchematic() {
  return (
    <div
      className="rounded-xl border border-[#E7DFCF] bg-white p-5 sm:p-6 shadow-xs"
      dir="ltr"
      aria-label="Route schematic comparing Tharparkar to Karachi road travel and charter flight"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
            Primary Charter Corridor
          </p>
          <p className="text-sm font-semibold text-[#0F294A]">
            Mai Bakhtawar Airport, Islamkot (OPIS) ↔ Jinnah Int&apos;l, Karachi (OPKC)
          </p>
        </div>
        <span className="font-mono-data text-xs text-slate-600">
          Runway ~7,000 ft · Daytime Pilot
        </span>
      </div>

      <svg
        viewBox="0 0 640 190"
        className="w-full h-auto mt-4"
        role="img"
        aria-labelledby="route-svg-title"
      >
        <title id="route-svg-title">
          Mithi and Islamkot Airport connected by ~1 hour charter flight to Karachi versus 6–7 hour road route
        </title>

        {/* Subtle warm sand desert horizon band */}
        <rect x="0" y="132" width="640" height="58" rx="8" fill="#FAF8F4" />

        {/* Road route dashed line (6-7 hours) */}
        <path
          d="M 105 135 Q 320 172 535 135"
          fill="none"
          stroke="#94A3B8"
          strokeWidth="2"
          strokeDasharray="6 6"
        />
        <text
          x="320"
          y="168"
          textAnchor="middle"
          fill="#64748B"
          fontSize="12"
          fontFamily="Public Sans, sans-serif"
        >
          Road journey via Mithi / Badin / Thatta · 6–7 hours
        </text>

        {/* Air charter arc (~1 hour) */}
        <path
          d="M 185 92 Q 360 18 535 92"
          fill="none"
          stroke="#0F766E"
          strokeWidth="2.5"
        />
        {/* Shuttle feeder line Mithi -> Islamkot */}
        <line
          x1="72"
          y1="92"
          x2="185"
          y2="92"
          stroke="#B45309"
          strokeWidth="2"
          strokeDasharray="4 4"
        />

        {/* Flight time label on arc */}
        <rect x="275" y="34" width="170" height="26" rx="13" fill="#0F294A" />
        <text
          x="360"
          y="51"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="12"
          fontWeight="600"
          fontFamily="Public Sans, sans-serif"
        >
          ~1 hr Licensed Charter
        </text>

        {/* Node 1: Mithi / Chachro / Nagarparkar */}
        <circle cx="72" cy="92" r="7" fill="#B45309" />
        <text
          x="72"
          y="115"
          textAnchor="middle"
          fill="#0F294A"
          fontSize="12"
          fontWeight="600"
          fontFamily="Public Sans, sans-serif"
        >
          Mithi / Thar
        </text>
        <text
          x="72"
          y="129"
          textAnchor="middle"
          fill="#64748B"
          fontSize="10"
          fontFamily="Public Sans, sans-serif"
        >
          Shuttle Pickup
        </text>

        {/* Node 2: Mai Bakhtawar Airport, Islamkot */}
        <circle cx="185" cy="92" r="9" fill="#0F766E" stroke="#FFFFFF" strokeWidth="3" />
        <text
          x="185"
          y="115"
          textAnchor="middle"
          fill="#0F294A"
          fontSize="12"
          fontWeight="700"
          fontFamily="Public Sans, sans-serif"
        >
          Islamkot (IKT)
        </text>
        <text
          x="185"
          y="129"
          textAnchor="middle"
          fill="#475569"
          fontSize="10"
          fontFamily="Public Sans, sans-serif"
        >
          Mai Bakhtawar Airport
        </text>

        {/* Node 3: Karachi */}
        <circle cx="535" cy="92" r="9" fill="#0F294A" stroke="#FFFFFF" strokeWidth="3" />
        <text
          x="535"
          y="115"
          textAnchor="middle"
          fill="#0F294A"
          fontSize="12"
          fontWeight="700"
          fontFamily="Public Sans, sans-serif"
        >
          Karachi (KHI)
        </text>
        <text
          x="535"
          y="129"
          textAnchor="middle"
          fill="#475569"
          fontSize="10"
          fontFamily="Public Sans, sans-serif"
        >
          Jinnah International
        </text>
      </svg>

      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>Demand-triggered only · No fixed schedule published</span>
        <span className="text-[#B45309] font-medium">
          Airport hours &amp; night capability unconfirmed (daytime pilot)
        </span>
      </div>
    </div>
  );
}
