import {
  CellStyleModule,
  ColumnApiModule,
  ScrollApiModule,
  ClientSideRowModelModule,
  ClientSideRowModelApiModule,
  CsvExportModule,
  NumberFilterModule,
  PinnedRowModule,
  QuickFilterModule,
  TextEditorModule,
  TextFilterModule,
  TooltipModule,
  enableDevValidations,
  themeQuartz,
  type CsvExportParams,
  type ColDef,
} from 'ag-grid-community';
import type { CalculatedRow } from '../shared/participation.ts';
import { EditableHeader } from './EditableHeader.tsx';
import { money } from './format.ts';

if (import.meta.env.DEV) enableDevValidations();
export const modules = [
  CellStyleModule,
  ColumnApiModule,
  ScrollApiModule,
  ClientSideRowModelModule,
  ClientSideRowModelApiModule,
  CsvExportModule,
  NumberFilterModule,
  PinnedRowModule,
  QuickFilterModule,
  TextEditorModule,
  TextFilterModule,
  TooltipModule,
];

export const theme = themeQuartz.withParams({
  fontFamily: 'Inter, sans-serif',
  fontSize: 14,
  rowHeight: 58,
  headerFontSize: 13,
  headerFontWeight: 550,
  accentColor: '#087968',
  foregroundColor: '#263645',
  headerTextColor: '#4f606d',
  backgroundColor: '#fff',
  headerBackgroundColor: '#f6f8f9',
  borderColor: '#e3e9eb',
  rowHoverColor: '#f6fbfa',
  wrapperBorder: false,
  wrapperBorderRadius: 0,
  pinnedRowBackgroundColor: '#eaf6f2',
  pinnedRowTextColor: '#065c50',
  pinnedRowFontWeight: 650,
  pinnedRowBorder: { color: '#c6e6de' },
  headerColumnResizeHandleColor: 'transparent',
  cellHorizontalPadding: 12,
});

export const defaults: ColDef<CalculatedRow> = {
  sortable: true,
  filter: 'agTextColumnFilter',
  resizable: true,
  suppressMovable: true,
  cellDataType: false,
  flex: 1,
  wrapHeaderText: true,
};

const monetary: ColDef<CalculatedRow> = {
  type: 'numericColumn',
  filter: 'agNumberColumnFilter',
  valueFormatter: ({ value, node }) =>
    value == null ? (node?.rowPinned ? '' : '—') : money(value),
};

const editable: ColDef<CalculatedRow> = {
  editable: ({ node, data, context, colDef }) =>
    !node.rowPinned &&
    !!data &&
    !context.pending.current.has(data.id) &&
    !context.loading &&
    (colDef.field !== 'allocationPercentage' || !!data.ultimateLender),
  cellEditor: 'agTextCellEditor',
  headerComponentParams: { innerHeaderComponent: EditableHeader },
  cellClassRules: { 'can-edit': ({ node, column }) => column.isCellEditable(node) },
};

export const columns: ColDef<CalculatedRow>[] = [
  {
    field: 'id',
    headerName: 'ID',
    minWidth: 90,
    flex: 0.72,
    cellClass: 'identifier',
    colSpan: ({ node }) => (node?.rowPinned ? 2 : 1),
  },
  { field: 'borrower', headerName: 'Borrower', minWidth: 120, flex: 1.15, cellClass: 'borrower' },
  {
    field: 'lender',
    suppressHeaderFilterButton: true,
    headerName: 'Lender',
    minWidth: 120,
    flex: 1.08,
  },
  { field: 'facilityLimit', headerName: 'Facility limit', ...monetary, minWidth: 130, flex: 1.17 },
  {
    field: 'participationAmount',
    ...editable,
    headerName: 'Participation amount',
    ...monetary,
    minWidth: 146,
    flex: 1.3,
    cellClass: ['participation', 'ag-right-aligned-cell'],
  },
  {
    field: 'remainingBalance',
    headerName: 'Remaining balance',
    ...monetary,
    minWidth: 132,
    flex: 1.18,
  },
  {
    field: 'ultimateLender',
    ...editable,
    tooltip: ({ value }) => value,
    headerName: 'Ultimate lender',
    minWidth: 136,
    flex: 1.2,
    valueFormatter: ({ value, node }) => value ?? (node?.rowPinned ? '' : '—'),
  },
  {
    field: 'allocationPercentage',
    ...editable,
    headerName: 'Alloc. %',
    headerTooltip: 'Allocation percentage',
    tooltip: ({ node, data }) =>
      !node?.rowPinned && !data?.ultimateLender ? 'Enter an ultimate lender first.' : null,
    type: 'numericColumn',
    minWidth: 119,
    flex: 1.02,
    filter: 'agNumberColumnFilter',
    valueFormatter: ({ value, node }) =>
      value == null ? (node?.rowPinned ? '' : '—') : value + '%',
  },
  {
    field: 'ultimateLenderAmount',
    headerName: 'Ultimate lender amount',
    ...monetary,
    minWidth: 165,
    flex: 1.35,
  },
];

// Keep the primary amount and its total next to the borrower on phones.
export const phoneColumns: ColDef<CalculatedRow>[] = columns.map((col) => {
  if (col.field === 'id') return { ...col, minWidth: 76, width: 76, flex: 0 };
  if (col.field === 'borrower') return { ...col, minWidth: 104 };
  return col;
});
const amountIndex = phoneColumns.findIndex((col) => col.field === 'participationAmount');
phoneColumns.splice(2, 0, ...phoneColumns.splice(amountIndex, 1));

export const minimumGridWidth = columns.reduce((width, col) => width + (col.minWidth ?? 0), 0);

// Use unformatted numbers and blank nulls so spreadsheets can sum the exported rows.
export const csvOptions: CsvExportParams = {
  fileName: 'participations.csv',
  skipPinnedBottom: true,
  processCellCallback: ({ value }) => {
    const text = String(value ?? '');
    return /^\s*[=+@-]/.test(text) ? "'" + text : text;
  },
};
