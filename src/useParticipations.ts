import { useEffect, useRef, useState } from 'react';
import { applyEdit, type EditableField, InvalidEdit } from '../shared/edit.ts';
import { calculate, type CalculatedRow } from '../shared/participation.ts';

function parseInput(field: EditableField, input: unknown) {
  const raw = String(input ?? '').trim();
  if (field === 'ultimateLender') return raw || null;
  const number = field === 'allocationPercentage' ? raw.replace(/%$/, '') : raw.replace(/^\$/, '');
  // Reject empty strings, malformed thousands groups and partially numeric text.
  if (!/^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/.test(number)) {
    throw new InvalidEdit(
      'Enter a number for ' + (field === 'participationAmount' ? 'participation.' : 'allocation.'),
    );
  }
  return Number(number.replaceAll(',', ''));
}

export function useParticipations() {
  const [rows, setRows] = useState<CalculatedRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const pending = useRef(new Set<string>());
  const [saving, setSaving] = useState(false);

  async function load(signal?: AbortSignal) {
    if (pending.current.size) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/participations', { signal });
      if (!response.ok) throw new Error();
      const records = await response.json();
      if (!Array.isArray(records)) throw new Error();
      setRows(records);
    } catch {
      if (!signal?.aborted) setError('Could not load participations. Refresh to try again.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, []);

  function replace(updated: CalculatedRow) {
    setRows(
      (previous) => previous && previous.map((row) => (row.id === updated.id ? updated : row)),
    );
  }

  async function save(row: CalculatedRow, field: EditableField, input: unknown) {
    if (loading || pending.current.has(row.id)) return;
    setError('');
    try {
      const patch = { [field]: parseInput(field, input) };
      const updated = applyEdit(row, patch);
      if (updated[field] === row[field]) return;

      // One outstanding request per row keeps the rollback snapshot unambiguous.
      pending.current.add(row.id);
      setSaving(true);
      replace(calculate(updated));
      const response = await fetch('/api/participations/' + encodeURIComponent(row.id), {
        method: 'PATCH',
        signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const result = await response.json();
      if (!response.ok) throw new InvalidEdit(result.error || 'Save rejected.');
      if (result?.id !== row.id) throw new Error();
      replace(result);
    } catch (error) {
      if (pending.current.has(row.id)) replace(row);
      const message =
        error instanceof InvalidEdit
          ? error.message
          : 'Save could not be confirmed. Refresh to check the stored value.';
      setError(row.id + ' · ' + message);
    } finally {
      pending.current.delete(row.id);
      setSaving(pending.current.size > 0);
    }
  }

  return { rows, loading, load, saving, save, error, clearError: () => setError(''), pending };
}
