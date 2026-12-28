import { Decimal } from 'decimal.js';

export interface Participation {
  id: string;
  borrower: string;
  lender: string;
  facilityLimit: number;
  participationAmount: number;
  ultimateLender: string | null;
  allocationPercentage: number | null;
}

export function calculate(row: Participation) {
  const amount = new Decimal(row.participationAmount);
  return {
    ...row,
    remainingBalance: new Decimal(row.facilityLimit).minus(amount).toNumber(),
    ultimateLenderAmount:
      row.allocationPercentage === null
        ? null
        : amount
            .times(row.allocationPercentage)
            .div(100)
            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
            .toNumber(),
  };
}

export type CalculatedRow = ReturnType<typeof calculate>;

export function totals(rows: CalculatedRow[]) {
  const sum = (
    field: 'facilityLimit' | 'participationAmount' | 'remainingBalance' | 'ultimateLenderAmount',
  ) => rows.reduce((total, row) => total.plus(row[field] ?? 0), new Decimal(0)).toNumber();

  return {
    facilityLimit: sum('facilityLimit'),
    participationAmount: sum('participationAmount'),
    remainingBalance: sum('remainingBalance'),
    ultimateLenderAmount: sum('ultimateLenderAmount'),
  };
}
