import { SEGMENT_META, SEGMENT_ORDER } from '../../lib/crm';
import type { CustomerSegment, CrmOverview } from '../../lib/api';

function safeMax(values: number[]): number {
  return Math.max(1, ...values);
}

function linePath(points: Array<{ x: number; y: number }>): string {
  return points
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ');
}

function areaPath(points: Array<{ x: number; y: number }>, baseline: number): string {
  if (points.length === 0) return '';
  const first = points[0]!;
  const last = points[points.length - 1]!;
  return `${linePath(points)} L ${last.x.toFixed(2)} ${baseline} L ${first.x.toFixed(2)} ${baseline} Z`;
}

export function RegistrationTrendChart({
  data,
}: {
  data: CrmOverview['registrationTrend'];
}) {
  const width = 460;
  const height = 190;
  const padding = { top: 18, right: 16, bottom: 30, left: 30 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const max = safeMax(data.map((item) => item.count));
  const step = data.length > 1 ? innerWidth / (data.length - 1) : 0;

  const points = data.map((item, index) => ({
    x: padding.left + (data.length === 1 ? innerWidth / 2 : index * step),
    y: padding.top + innerHeight - (item.count / max) * innerHeight,
  }));
  const baseline = padding.top + innerHeight;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full overflow-visible"
      role="img"
      aria-label="Customer registrations over the last six months"
    >
      <defs>
        <linearGradient id="crm-registration-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c56b3d" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#c56b3d" stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 0.5, 1].map((ratio) => {
        const y = padding.top + innerHeight - ratio * innerHeight;
        return (
          <g key={ratio}>
            <line
              x1={padding.left}
              x2={width - padding.right}
              y1={y}
              y2={y}
              stroke="rgba(242,233,218,0.08)"
              strokeDasharray={ratio === 0 ? undefined : '3 5'}
            />
            <text
              x={padding.left - 8}
              y={y + 3.5}
              textAnchor="end"
              className="fill-[#9c8f7d] text-[9px]"
            >
              {Math.round(max * ratio)}
            </text>
          </g>
        );
      })}

      {points.length > 1 && (
        <path d={areaPath(points, baseline)} fill="url(#crm-registration-fill)" />
      )}
      {points.length > 1 && (
        <path
          d={linePath(points)}
          fill="none"
          stroke="#d68a5b"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {data.map((item, index) => {
        const point = points[index]!;
        return (
          <g key={item.month}>
            <circle
              cx={point.x}
              cy={point.y}
              r="3.6"
              fill="#0d0b09"
              stroke="#c8a46a"
              strokeWidth="1.6"
            >
              <title>{`${item.label}: ${item.count} new ${item.count === 1 ? 'customer' : 'customers'}`}</title>
            </circle>
            <text
              x={point.x}
              y={point.y - 10}
              textAnchor="middle"
              className="fill-[#f2e9da] text-[10px] tabular-nums"
            >
              {item.count}
            </text>
            <text
              x={point.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-[#9c8f7d] text-[9px] uppercase"
            >
              {item.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function ReservationTrendChart({
  data,
}: {
  data: CrmOverview['reservationTrend'];
}) {
  const width = 460;
  const height = 190;
  const padding = { top: 16, right: 12, bottom: 30, left: 30 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const max = safeMax(data.map((item) => item.total));
  const slot = data.length > 0 ? innerWidth / data.length : innerWidth;
  const barWidth = Math.min(34, slot * 0.48);

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label="Reservation requests by month, split by status"
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = padding.top + innerHeight - ratio * innerHeight;
          return (
            <g key={ratio}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                stroke="rgba(242,233,218,0.08)"
                strokeDasharray={ratio === 0 ? undefined : '3 5'}
              />
              <text
                x={padding.left - 8}
                y={y + 3.5}
                textAnchor="end"
                className="fill-[#9c8f7d] text-[9px]"
              >
                {Math.round(max * ratio)}
              </text>
            </g>
          );
        })}

        {data.map((item, index) => {
          const x = padding.left + index * slot + (slot - barWidth) / 2;
          const scale = innerHeight / max;
          const confirmedHeight = item.confirmed * scale;
          const pendingHeight = item.pending * scale;
          const rejectedHeight = item.rejected * scale;
          const confirmedY = padding.top + innerHeight - confirmedHeight;
          const pendingY = confirmedY - pendingHeight;
          const rejectedY = pendingY - rejectedHeight;

          return (
            <g key={item.month}>
              <title>{`${item.label}: ${item.total} total · ${item.confirmed} confirmed · ${item.pending} pending · ${item.rejected} declined`}</title>
              {item.rejected > 0 && (
                <rect
                  x={x}
                  y={rejectedY}
                  width={barWidth}
                  height={Math.max(1.5, rejectedHeight)}
                  fill="#e58c74"
                  opacity="0.78"
                />
              )}
              {item.pending > 0 && (
                <rect
                  x={x}
                  y={pendingY}
                  width={barWidth}
                  height={Math.max(1.5, pendingHeight)}
                  fill="#c8a46a"
                  opacity="0.8"
                />
              )}
              {item.confirmed > 0 && (
                <rect
                  x={x}
                  y={confirmedY}
                  width={barWidth}
                  height={Math.max(1.5, confirmedHeight)}
                  fill="#c56b3d"
                />
              )}
              {item.total === 0 && (
                <rect
                  x={x}
                  y={padding.top + innerHeight - 1}
                  width={barWidth}
                  height="1"
                  fill="rgba(242,233,218,0.12)"
                />
              )}
              <text
                x={x + barWidth / 2}
                y={(item.total > 0 ? pendingY - 6 : padding.top + innerHeight - 8)}
                textAnchor="middle"
                className="fill-[#f2e9da] text-[10px] tabular-nums"
              >
                {item.total}
              </text>
              <text
                x={x + barWidth / 2}
                y={height - 8}
                textAnchor="middle"
                className="fill-[#9c8f7d] text-[9px] uppercase"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[9px] font-light uppercase tracking-wider2 text-smoke">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 bg-copper" aria-hidden="true" />
          Confirmed
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 bg-gold/80" aria-hidden="true" />
          Pending
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 bg-error/80" aria-hidden="true" />
          Declined
        </span>
      </div>
    </div>
  );
}

export function NewVsReturningChart({
  newCustomers,
  returningCustomers,
}: {
  newCustomers: number;
  returningCustomers: number;
}) {
  const total = newCustomers + returningCustomers;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const returningShare = total > 0 ? returningCustomers / total : 0;
  const newShare = total > 0 ? newCustomers / total : 0;
  const returningDash = circumference * returningShare;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
      <div className="relative h-[164px] w-[164px] shrink-0">
        <svg
          viewBox="0 0 160 160"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label={`${returningCustomers} returning customers and ${newCustomers} new customers`}
        >
          <circle
            cx="80"
            cy="80"
            r={radius}
            fill="none"
            stroke="rgba(242,233,218,0.09)"
            strokeWidth="14"
          />
          {total > 0 && (
            <>
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#c8a46a"
                strokeWidth="14"
                strokeDasharray={`${circumference * newShare} ${circumference}`}
                strokeDashoffset="0"
              />
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#c56b3d"
                strokeWidth="14"
                strokeDasharray={`${returningDash} ${circumference}`}
                strokeDashoffset={-circumference * newShare}
              />
            </>
          )}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-serif text-4xl font-light leading-none tabular-nums text-cream">
            {total}
          </span>
          <span className="mt-1 text-[8.5px] font-medium uppercase tracking-ultra text-smoke">
            Guests
          </span>
        </div>
      </div>

      <div className="w-full max-w-[220px] space-y-4">
        <div className="border border-white/10 bg-ink/40 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[10px] font-light uppercase tracking-wider2 text-smoke">
              <span className="h-2.5 w-2.5 bg-gold" aria-hidden="true" />
              Has not booked yet
            </span>
            <span className="font-serif text-xl font-light tabular-nums text-cream">
              {newCustomers}
            </span>
          </div>
          <p className="mt-1.5 text-[10px] font-light text-smoke/70">
            {total > 0 ? `${Math.round(newShare * 100)}% of registered guests` : 'No accounts yet'}
          </p>
        </div>
        <div className="border border-white/10 bg-ink/40 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-[10px] font-light uppercase tracking-wider2 text-smoke">
              <span className="h-2.5 w-2.5 bg-copper" aria-hidden="true" />
              Has booked before
            </span>
            <span className="font-serif text-xl font-light tabular-nums text-cream">
              {returningCustomers}
            </span>
          </div>
          <p className="mt-1.5 text-[10px] font-light text-smoke/70">
            {total > 0 ? `${Math.round(returningShare * 100)}% of registered guests` : 'No accounts yet'}
          </p>
        </div>
      </div>
    </div>
  );
}

const SEGMENT_COLORS: Record<CustomerSegment, string> = {
  new: 'linear-gradient(90deg,#8f7448,#c8a46a)',
  regular: 'linear-gradient(90deg,#586347,#7f8b6a)',
  vip: 'linear-gradient(90deg,#8b4a2b,#c56b3d)',
  inactive: 'linear-gradient(90deg,#3a342e,#6f6558)',
  celebration: 'linear-gradient(90deg,#8a734a,#d9b77f)',
};

export function SegmentationBars({
  segments,
  totalCustomers,
}: {
  segments: Record<CustomerSegment, number>;
  totalCustomers: number;
}) {
  const max = Math.max(1, ...SEGMENT_ORDER.map((segment) => segments[segment]));

  return (
    <ul className="space-y-4">
      {SEGMENT_ORDER.map((segment) => {
        const count = segments[segment];
        const width = count > 0 ? Math.max(4, (count / max) * 100) : 0;
        const share = totalCustomers > 0 ? Math.round((count / totalCustomers) * 100) : 0;
        return (
          <li key={segment}>
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2.5">
                <span
                  className={`inline-flex border px-2 py-0.5 text-[8.5px] font-medium uppercase tracking-wider2 ${SEGMENT_META[segment].badge}`}
                >
                  {SEGMENT_META[segment].label}
                </span>
                <span className="text-[10px] font-light text-smoke">
                  {share}% of guests
                </span>
              </span>
              <span className="font-serif text-lg font-light tabular-nums text-cream">
                {count}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden bg-white/[0.06]">
              <div
                className="h-full transition-[width] duration-700 ease-luxe"
                style={{ width: `${width}%`, background: SEGMENT_COLORS[segment] }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
