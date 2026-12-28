import { useMemo, useRef, useState } from 'react';
import { AllCommunityModule, type ModelUpdatedEvent } from 'ag-grid-community';
import { AgGridReact } from 'ag-grid-react';
import {
  Download,
  CheckCheck,
  Pencil,
  ChevronDown,
  ListFilter,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { type CalculatedRow, totals } from '../shared/participation.ts';
import { columns, defaults, theme, csvOptions } from './grid.ts';
import { useParticipations } from './useParticipations.ts';
import type { EditableField } from '../shared/edit.ts';
import { Summary } from './Summary.tsx';

const modules = [AllCommunityModule];

export function App() {
  const { rows, loading, load, saving, save, error, clearError, pending } = useParticipations();
  const context = useMemo(() => ({ pending, loading }), [loading, pending]);
  const [search, setSearch] = useState('');
  const [lender, setLender] = useState('');
  const [visible, setVisible] = useState<CalculatedRow[]>([]);
  const [filtered, setFiltered] = useState(false);
  const grid = useRef<AgGridReact<CalculatedRow>>(null);

  const values = useMemo(() => totals(visible), [visible]);
  const pinned = useMemo(() => [{ id: 'Filtered total', ...values }], [values]);

  function updateTotals({ api }: ModelUpdatedEvent<CalculatedRow>) {
    const shown: CalculatedRow[] = [];
    api.forEachNodeAfterFilterAndSort((node) => {
      if (node.data) shown.push(node.data);
    });
    setVisible(shown);
    setFiltered(api.isAnyFilterPresent());
  }

  async function filterLender(value: string) {
    setLender(value);
    const api = grid.current!.api;
    await api.setColumnFilterModel(
      'lender',
      value ? { filterType: 'text', type: 'equals', filter: value } : null,
    );
    api.onFilterChanged();
  }

  function resetFilters() {
    setSearch('');
    setLender('');
    grid.current!.api.setFilterModel(null);
  }

  return (
    <>
      <header>
        <div className="container topbar">
          <div className="section-name">Loan operations</div>
          <div className="status" role="status">
            {!error && (
              <>
                <CheckCheck size={17} />
                {loading ? 'Loading…' : saving ? 'Saving…' : 'All changes saved'}
              </>
            )}
          </div>
        </div>
      </header>
      <main className="container">
        <section className="page-heading">
          <div>
            <h1>Loan participations</h1>
            <p>Review balances and reconcile ultimate lender allocations.</p>
          </div>
          <div className="actions">
            <button onClick={() => load()} disabled={loading || saving}>
              <RefreshCw size={16} />
              Refresh
            </button>
            <button
              className="primary"
              disabled={loading || saving || !visible.length}
              onClick={() => grid.current?.api.exportDataAsCsv(csvOptions)}
            >
              <Download size={16} />
              Export CSV
            </button>
          </div>
        </section>
        <Summary values={values} />
        {error && (
          <div role="alert">
            {error}
            <button onClick={clearError} aria-label="Dismiss error">
              <X size={16} />
            </button>
          </div>
        )}
        <section className="records" aria-label="Participation records">
          <div className="toolbar">
            <h2>
              Participation records <span>{visible.length}</span>
            </h2>
            <div className="filters">
              {filtered && (
                <button className="reset" onClick={resetFilters}>
                  Clear filters
                </button>
              )}
              <div className="search">
                <Search size={17} />
                <input
                  type="text"
                  aria-label="Search records"
                  placeholder="Search records…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button aria-label="Clear search" onClick={() => setSearch('')}>
                    <X size={15} />
                  </button>
                )}
              </div>
              <div className="select">
                <ListFilter size={17} />
                <select
                  aria-label="Filter by lender"
                  value={lender}
                  onChange={(e) => filterLender(e.target.value)}
                >
                  <option value="">All lenders</option>
                  {[...new Set(rows.map((row) => row.lender))].sort().map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </div>
            </div>
          </div>
          <AgGridReact<CalculatedRow>
            ref={grid}
            modules={modules}
            theme={theme}
            rowData={rows}
            loading={loading}
            context={context}
            readOnlyEdit
            stopEditingWhenCellsLoseFocus
            onCellEditRequest={({ data, colDef, newValue }) =>
              save(data, colDef.field as EditableField, newValue)
            }
            tooltipShowDelay={400}
            getRowId={({ data }) => data.id}
            columnDefs={columns}
            defaultColDef={defaults}
            domLayout="autoHeight"
            headerHeight={60}
            suppressMenuHide={false}
            quickFilterText={search.trim()}
            onModelUpdated={updateTotals}
            pinnedBottomRowData={pinned}
            animateRows={false}
          />
          <footer>
            <Pencil size={14} />
            Double-click a marked column to edit. Press Enter to save or Esc to cancel.
          </footer>
        </section>
      </main>
    </>
  );
}
