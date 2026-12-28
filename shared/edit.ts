import { Decimal } from 'decimal.js';
import type { Participation } from './participation.ts';

const editable = ['participationAmount', 'ultimateLender', 'allocationPercentage'] as const;
export type EditableField = (typeof editable)[number];
export type Edit = Partial<Pick<Participation, EditableField>>;

export class InvalidEdit extends Error {}

export function applyEdit(current: Participation, patch: unknown): Participation {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch) || !Object.keys(patch).length) {
    throw new InvalidEdit('Supply at least one field to update.');
  }
  if (Object.keys(patch).some((key) => !editable.some((field) => field === key))) {
    throw new InvalidEdit(
      'Only participationAmount, ultimateLender and allocationPercentage can change.',
    );
  }

  const next = { ...current };
  if ('participationAmount' in patch) {
    const value = patch.participationAmount;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      throw new InvalidEdit('Participation must be a non-negative number.');
    }
    if (value > current.facilityLimit) {
      throw new InvalidEdit('Participation cannot exceed the facility limit.');
    }
    if (new Decimal(value).decimalPlaces() > 2) {
      throw new InvalidEdit('Participation can have at most two decimal places.');
    }
    next.participationAmount = value;
  }

  if ('ultimateLender' in patch) {
    const lender = patch.ultimateLender;
    if (lender !== null && typeof lender !== 'string') {
      throw new InvalidEdit('Ultimate lender must be a name or null.');
    }
    next.ultimateLender = lender?.trim() || null;
    // Naming a lender does not allocate any funds until a percentage is set.
    next.allocationPercentage = next.ultimateLender ? (current.allocationPercentage ?? 0) : null;
  }

  if ('allocationPercentage' in patch) {
    const percent = patch.allocationPercentage;
    if (percent === null && !next.ultimateLender) return next;
    if (typeof percent !== 'number' || !Number.isFinite(percent) || percent < 0 || percent > 100) {
      throw new InvalidEdit('Allocation must be a number from 0 to 100.');
    }
    if (!next.ultimateLender) {
      if ('ultimateLender' in patch) return next; // Clearing wins over a stale percentage.
      throw new InvalidEdit('Set an ultimate lender before allocating funds.');
    }
    next.allocationPercentage = percent;
  }

  return next;
}
