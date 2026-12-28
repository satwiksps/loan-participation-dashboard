import { Building2, ChartPie, Wallet, Layers3 } from 'lucide-react';
import type { totals } from '../shared/participation.ts';
import { money } from './format.ts';

function SummaryLines() {
  return (
    <svg
      className="summary-lines"
      viewBox="0 0 320 126"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {Array.from({ length: 26 }, (_, i) => (
        <path
          key={i}
          d={`M 25 ${170 + i * 2} C 180 ${58 + i * 5}, 236 ${200 - i * 5}, 335 ${-25 + i * 4}`}
        />
      ))}
    </svg>
  );
}

const metrics = [
  ['participationAmount', 'Total participation', Layers3],
  ['facilityLimit', 'Facility limit', Building2],
  ['remainingBalance', 'Remaining balance', Wallet],
  ['ultimateLenderAmount', 'Ultimate lender amount', ChartPie],
] as const;

export function Summary({ values }: { values: ReturnType<typeof totals> }) {
  return (
    <dl className="summary" aria-label="Filtered totals">
      {metrics.map(([field, label, Icon]) => (
        <div key={field} className={'metric ' + field}>
          {field === 'participationAmount' && <SummaryLines />}
          <dt>
            <Icon size={18} />
            {label}
          </dt>
          <dd>{money(values[field])}</dd>
        </div>
      ))}
    </dl>
  );
}
