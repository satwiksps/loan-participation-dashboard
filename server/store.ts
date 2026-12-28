import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import seed from '../data/seed.json' with { type: 'json' };
import { applyEdit } from '../shared/edit.ts';
import { calculate, type Participation } from '../shared/participation.ts';

async function persist(file: string, rows: Participation[]) {
  const temp = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    await writeFile(temp, JSON.stringify(rows, null, 2) + '\n', { flush: true });
    await rename(temp, file);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

async function load(file: string): Promise<Participation[]> {
  let contents: string;
  try {
    contents = await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    await mkdir(dirname(file), { recursive: true });
    await persist(file, seed);
    return seed;
  }

  const rows: Participation[] = JSON.parse(contents);
  if (!Array.isArray(rows)) throw new Error('Expected a list of participations.');
  const ids = new Set<string>();
  for (const row of rows) {
    if (
      ![row.id, row.borrower, row.lender].every(
        (value) => typeof value === 'string' && value.trim(),
      ) ||
      !Number.isFinite(row.facilityLimit) ||
      ids.has(row.id)
    ) {
      throw new Error('Invalid or duplicate participation record.');
    }
    ids.add(row.id);
    const { participationAmount, ultimateLender, allocationPercentage } = row;
    const checked = applyEdit(row, { participationAmount, ultimateLender, allocationPercentage });
    if (
      checked.ultimateLender !== ultimateLender ||
      checked.allocationPercentage !== allocationPercentage
    ) {
      throw new Error('Inconsistent allocation for ' + row.id);
    }
  }
  return rows;
}

export async function openStore(file: string) {
  let rows = await load(file);
  let pending = Promise.resolve();

  async function update(id: string, patch: unknown) {
    const current = rows.find((row) => row.id === id);
    if (!current) return null;
    const updated = applyEdit(current, patch);
    const next = rows.map((row) => (row === current ? updated : row));
    await persist(file, next);
    rows = next;
    return calculate(updated);
  }

  return {
    list: () => rows.map(calculate),
    patch(id: string, patch: unknown) {
      // Serialize the whole read/modify/write. A failed save must not block later edits.
      const result = pending.then(() => update(id, patch));
      pending = result.then(
        () => {},
        () => {},
      );
      return result;
    },
  };
}

export type Store = Awaited<ReturnType<typeof openStore>>;
