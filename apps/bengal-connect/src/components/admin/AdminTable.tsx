import React, { useState, useMemo, useRef, useEffect, Fragment } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getExpandedRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
  type ExpandedState,
} from '@tanstack/react-table';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Checkbox } from '@project/components/ui/checkbox';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from '@project/components/ui/alert-dialog';
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@project/components/ui/dropdown-menu';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@project/components/ui/select';
import {
  Pencil, Trash2, ChevronDown, ChevronUp, ChevronsUpDown,
  Settings2, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { format } from 'date-fns';

export interface ServerPaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  search: string;
  loading?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSearchChange: (search: string) => void;
}

interface AdminTableProps {
  rows: Record<string, unknown>[];
  columns: string[];
  labels: Record<string, string>;
  onEdit?: (row: Record<string, unknown>) => void;
  onDelete?: (id: string) => void;
  readOnly?: boolean;
  extraActions?: (row: Record<string, unknown>) => React.ReactNode;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  serverPagination?: ServerPaginationProps;
  searchPlaceholder?: string;
}

const DATE_KEYS = new Set(['eventDate', 'uploadedAt', 'createdAt', 'registeredAt', 'joinedAt']);

function formatCell(value: unknown, key: string): string {
  if (value === null || value === undefined || value === '') return '—';
  if (DATE_KEYS.has(key) && typeof value === 'string') {
    try { return format(new Date(value), 'MMM d, yyyy'); } catch { return String(value); }
  }
  if (Array.isArray(value)) return value.join(', ') || '—';
  return String(value);
}

const STATUS_COLORS: Record<string, string> = {
  Published: 'bg-green-100 text-green-700 border-green-200',
  Upcoming: 'bg-orange-100 text-orange-700 border-orange-200',
  Approved: 'bg-green-100 text-green-700 border-green-200',
  Confirmed: 'bg-green-100 text-green-700 border-green-200',
  Draft: 'bg-muted text-muted-foreground border-border',
  Pending: 'bg-amber-100 text-amber-700 border-amber-200',
  Verifying: 'bg-blue-100 text-blue-700 border-blue-200',
  Rejected: 'bg-red-100 text-red-700 border-red-200',
  Cancelled: 'bg-red-100 text-red-700 border-red-200',
  Completed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  Waitlisted: 'bg-amber-100 text-amber-700 border-amber-200',
};

function StatusBadge({ value }: { value: string }) {
  const cls = STATUS_COLORS[value] ?? 'bg-muted text-muted-foreground border-border';
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium border ${cls}`}>{value}</span>;
}

function ExpandedDetail({
  row, columns, labels,
}: { row: Record<string, unknown>; columns: string[]; labels: Record<string, string> }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-3 px-4 py-4 bg-muted/20 border-border">
      {columns.map(col => (
        <div key={col} className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground mb-0.5">{labels[col] ?? col}</p>
          {col === 'status'
            ? <StatusBadge value={String(row[col] ?? 'Draft')} />
            : <p className="text-sm text-foreground break-words">{formatCell(row[col], col)}</p>}
        </div>
      ))}
    </div>
  );
}

const PAGE_SIZE_OPTIONS = ['10', '25', '50'];

export default function AdminTable({
  rows, columns, labels, onEdit, onDelete, readOnly, extraActions,
  selectable, selectedIds, onSelectionChange, serverPagination, searchPlaceholder,
}: AdminTableProps) {
  const isServerMode = !!serverPagination;

  const onEditRef = useRef(onEdit);
  const onDeleteRef = useRef(onDelete);
  const extraActionsRef = useRef(extraActions);
  const onSelectionChangeRef = useRef(onSelectionChange);
  useEffect(() => {
    onEditRef.current = onEdit;
    onDeleteRef.current = onDelete;
    extraActionsRef.current = extraActions;
    onSelectionChangeRef.current = onSelectionChange;
    selectedSetRef.current = selectedSet;
  });

  const selectedSet = useMemo(() => new Set(selectedIds ?? []), [selectedIds]);
  const selectedSetRef = useRef(selectedSet);

  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [expanded, setExpanded] = useState<ExpandedState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() =>
    Object.fromEntries(columns.slice(3).map(col => [col, false]))
  );

  const tableCols = useMemo<ColumnDef<Record<string, unknown>>[]>(() => {
    const dataCols: ColumnDef<Record<string, unknown>>[] = columns.map(col => ({
      accessorKey: col,
      id: col,
      header: ({ column }: any) => (
        <button
          className="flex items-center gap-1 text-left hover:text-foreground transition-colors whitespace-nowrap"
          onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
        >
          {labels[col] ?? col}
          {column.getIsSorted() === 'asc' ? <ChevronUp size={12} /> :
           column.getIsSorted() === 'desc' ? <ChevronDown size={12} /> :
           <ChevronsUpDown size={12} className="opacity-40" />}
        </button>
      ),
      cell: ({ getValue }: any) => {
        const v = getValue();
        if (col === 'status') return <StatusBadge value={String(v ?? 'Draft')} />;
        return <span className="truncate max-w-[200px] block">{formatCell(v, col)}</span>;
      },
    }));

    const actionCol: ColumnDef<Record<string, unknown>> = {
      id: 'actions',
      enableSorting: false,
      enableHiding: false,
      header: () => null,
      cell: ({ row }: any) => {
        const r = row.original as Record<string, unknown>;
        return (
          <div className="flex justify-end items-center gap-1">
            <Button
              size="icon" variant="ghost"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => row.toggleExpanded()}
              title={row.getIsExpanded() ? 'Collapse' : 'Expand all fields'}
            >
              {row.getIsExpanded() ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </Button>
            {extraActionsRef.current?.(r)}
            {!readOnly && onEditRef.current && (
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEditRef.current!(r)}>
                <Pencil size={13} />
              </Button>
            )}
            {!readOnly && onDeleteRef.current && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive">
                    <Trash2 size={13} />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete this record?</AlertDialogTitle>
                    <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => onDeleteRef.current!(r.id as string)}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >Delete</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        );
      },
    };

    if (!selectable) return [...dataCols, actionCol];

    const checkboxCol: ColumnDef<Record<string, unknown>> = {
      id: '_select',
      enableSorting: false,
      enableHiding: false,
      header: ({ table: t }: any) => {
        const visibleIds = t.getFilteredRowModel().rows.map((r: any) => r.original.id as string);
        const allChecked = visibleIds.length > 0 && visibleIds.every((id: string) => selectedSetRef.current.has(id));
        const someChecked = visibleIds.some((id: string) => selectedSetRef.current.has(id));
        return (
          <Checkbox
            checked={allChecked ? true : someChecked ? 'indeterminate' : false}
            onCheckedChange={checked => {
              const next = new Set(selectedSetRef.current);
              if (checked) visibleIds.forEach((id: string) => next.add(id));
              else visibleIds.forEach((id: string) => next.delete(id));
              onSelectionChangeRef.current?.(Array.from(next));
            }}
            aria-label="Select all"
          />
        );
      },
      cell: ({ row }: any) => {
        const id = row.original.id as string;
        return (
          <Checkbox
            checked={selectedSetRef.current.has(id)}
            onCheckedChange={checked => {
              const next = new Set(selectedSetRef.current);
              checked ? next.add(id) : next.delete(id);
              onSelectionChangeRef.current?.(Array.from(next));
            }}
            aria-label="Select row"
          />
        );
      },
    };

    return [checkboxCol, ...dataCols, actionCol];
  }, [columns, labels, readOnly, selectable]);

  const table = useReactTable({
    data: rows,
    columns: tableCols,
    state: {
      sorting,
      ...(isServerMode ? {} : { globalFilter }),
      columnVisibility,
      expanded,
    },
    onSortingChange: setSorting,
    ...(isServerMode ? {} : { onGlobalFilterChange: setGlobalFilter }),
    onColumnVisibilityChange: setColumnVisibility,
    onExpandedChange: setExpanded,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(isServerMode
      ? { manualPagination: true, manualFiltering: true }
      : {
          getFilteredRowModel: getFilteredRowModel(),
          getPaginationRowModel: getPaginationRowModel(),
        }),
    getExpandedRowModel: getExpandedRowModel(),
    getRowCanExpand: () => true,
    ...(isServerMode ? {} : { initialState: { pagination: { pageSize: 10 } } }),
  });

  if (rows.length === 0 && !isServerMode) {
    return <div className="text-muted-foreground text-sm py-8 text-center border border-dashed border-border rounded-xl">No records yet.</div>;
  }

  // Client-side pagination info
  const clientPageIndex = isServerMode ? 0 : table.getState().pagination.pageIndex;
  const clientPageSize = isServerMode ? rows.length : table.getState().pagination.pageSize;
  const totalFiltered = isServerMode ? rows.length : table.getFilteredRowModel().rows.length;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center justify-between">
        {isServerMode ? (
          <Input
            placeholder={searchPlaceholder ?? 'Search…'}
            value={serverPagination.search}
            onChange={e => serverPagination.onSearchChange(e.target.value)}
            className="h-8 w-full sm:w-64 text-sm"
          />
        ) : (
          <Input
            placeholder="Search all columns..."
            value={globalFilter}
            onChange={e => setGlobalFilter(e.target.value)}
            className="h-8 w-full sm:w-64 text-sm"
          />
        )}
        <div className="flex items-center gap-2">
          {/* Rows per page */}
          {isServerMode ? (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="hidden sm:inline">Rows:</span>
              <Select
                value={String(serverPagination.pageSize)}
                onValueChange={v => serverPagination.onPageSizeChange(Number(v))}
              >
                <SelectTrigger className="h-8 w-16 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="hidden sm:inline">Rows:</span>
              <Select
                value={String(clientPageSize)}
                onValueChange={v => table.setPageSize(Number(v))}
              >
                <SelectTrigger className="h-8 w-16 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAGE_SIZE_OPTIONS.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {/* Column visibility */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs shrink-0">
                <Settings2 size={13} /> Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel className="text-xs">Show / hide columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {table.getAllLeafColumns()
                .filter(col => col.getCanHide())
                .map(col => (
                  <DropdownMenuCheckboxItem
                    key={col.id}
                    className="text-xs"
                    checked={col.getIsVisible()}
                    onCheckedChange={v => col.toggleVisibility(v)}
                  >
                    {labels[col.id] ?? col.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Table */}
      <div className={`rounded-xl border border-border overflow-hidden bg-card ${isServerMode && serverPagination.loading ? 'opacity-60 pointer-events-none' : ''}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/60">
              {table.getHeaderGroups().map(hg => (
                <tr key={hg.id}>
                  {hg.headers.map(h => (
                    <th
                      key={h.id}
                      className={`px-4 py-3 font-semibold text-foreground text-xs uppercase tracking-wide ${h.id === 'actions' ? 'text-right w-28' : h.id === '_select' ? 'w-10' : 'text-left'}`}
                    >
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={table.getVisibleLeafColumns().length} className="text-center py-10 text-muted-foreground text-sm">
                    No results match your search.
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row, i) => (
                  <Fragment key={row.id}>
                    <tr className={`border-t border-border transition-colors ${i % 2 !== 0 ? 'bg-muted/20' : 'bg-card'} hover:bg-muted/30 ${selectable && selectedIds && selectedIds.includes(row.original.id as string) ? 'bg-primary/5' : ''}`}>
                      {row.getVisibleCells().map(cell => (
                        <td
                          key={cell.id}
                          className={`px-4 py-3 ${cell.column.id === 'actions' ? 'text-right' : ''}`}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                    {row.getIsExpanded() && (
                      <tr className="border-t border-border">
                        <td colSpan={row.getVisibleCells().length} className="p-0">
                          <ExpandedDetail row={row.original} columns={columns} labels={labels} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {isServerMode ? (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {serverPagination.total === 0
              ? 'No results'
              : `Showing ${(serverPagination.page - 1) * serverPagination.pageSize + 1}–${Math.min(serverPagination.page * serverPagination.pageSize, serverPagination.total)} of ${serverPagination.total}`}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-7 w-7"
              onClick={() => serverPagination.onPageChange(1)} disabled={serverPagination.page <= 1}>
              <ChevronLeft size={11} className="mr-[-4px]" /><ChevronLeft size={11} />
            </Button>
            <Button variant="outline" size="icon" className="h-7 w-7"
              onClick={() => serverPagination.onPageChange(serverPagination.page - 1)} disabled={serverPagination.page <= 1}>
              <ChevronLeft size={13} />
            </Button>
            <span className="px-2 min-w-[80px] text-center">
              {serverPagination.page} / {Math.max(1, serverPagination.totalPages)}
            </span>
            <Button variant="outline" size="icon" className="h-7 w-7"
              onClick={() => serverPagination.onPageChange(serverPagination.page + 1)} disabled={serverPagination.page >= serverPagination.totalPages}>
              <ChevronRight size={13} />
            </Button>
            <Button variant="outline" size="icon" className="h-7 w-7"
              onClick={() => serverPagination.onPageChange(serverPagination.totalPages)} disabled={serverPagination.page >= serverPagination.totalPages}>
              <ChevronRight size={11} className="mr-[-4px]" /><ChevronRight size={11} />
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {totalFiltered === 0
              ? 'No results'
              : `Showing ${clientPageIndex * clientPageSize + 1}–${Math.min((clientPageIndex + 1) * clientPageSize, totalFiltered)} of ${totalFiltered}`}
          </span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" className="h-7 w-7"
              onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()}>
              <ChevronLeft size={11} className="mr-[-4px]" /><ChevronLeft size={11} />
            </Button>
            <Button variant="outline" size="icon" className="h-7 w-7"
              onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              <ChevronLeft size={13} />
            </Button>
            <span className="px-2 min-w-[80px] text-center">
              {clientPageIndex + 1} / {Math.max(1, table.getPageCount())}
            </span>
            <Button variant="outline" size="icon" className="h-7 w-7"
              onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              <ChevronRight size={13} />
            </Button>
            <Button variant="outline" size="icon" className="h-7 w-7"
              onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()}>
              <ChevronRight size={11} className="mr-[-4px]" /><ChevronRight size={11} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
