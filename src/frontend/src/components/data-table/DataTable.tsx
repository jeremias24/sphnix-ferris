/**
 * A reusable, typed data table. Sorting, global search, pagination.
 *
 * Usage is two things - a column definition and an array:
 *
 *   const columns = [
 *     columnHelper.accessor('sku', { header: 'SKU' }),
 *     columnHelper.accessor('qty', { header: 'Qty' }),
 *   ]
 *   <DataTable columns={columns} data={items} />
 *
 * ---------------------------------------------------------------------------
 * This is TanStack Table v9, whose API differs from every v8 tutorial online
 * ---------------------------------------------------------------------------
 *   v8                              v9
 *   useReactTable(...)              useTable(...)
 *   getCoreRowModel: fn             a slot inside tableFeatures({...})
 *   (every feature always on)       features declared explicitly
 *   table.getState()                table.state
 *   sortingFn                       sortFn
 *
 * The explicit feature list is the point of the change: you ship only the
 * code for the features you asked for, instead of all of them. `stockFeatures`
 * turns everything on if you would rather not think about it, at the cost of a
 * bigger bundle.
 *
 * Declared at MODULE level, not inside the component. It is a constant, so
 * rebuilding it on every render would be waste - and it would hand useTable a
 * new object identity each time.
 */
import { useMemo, useState } from 'react'
import { CaretDown, CaretUp, CaretUpDown } from '@phosphor-icons/react'
import {
  flexRender,
  useTable,
  type ReactTable,
  type RowData,
} from '@tanstack/react-table'
import { useDensity } from '@/components/data-table/density'
import { DensityToggle } from '@/components/data-table/DensityToggle'
import { features, type TableColumns } from '@/components/data-table/table-features'
import { Skeleton } from '@/components/ui/Skeleton'

/* TData is constrained to RowData, which v9 defines as
 * `Record<string, any> | Array<any>`. Without the constraint, TypeScript
 * cannot know your row is object-shaped and every table option rejects it. */

interface DataTableProps<TData extends RowData> {
  columns: TableColumns<TData>
  data: TData[]
  /** Shown instead of rows while a request is in flight. */
  isLoading?: boolean
  /** Text, or an <EmptyState> for a title and a next step. */
  emptyMessage?: React.ReactNode
  /** Hide the search box for small fixed tables. */
  searchable?: boolean
  pageSize?: number
}

export function DataTable<TData extends RowData>({
  columns,
  data,
  isLoading = false,
  emptyMessage = 'No records found.',
  searchable = true,
  pageSize = 10,
}: DataTableProps<TData>) {
  const [globalFilter, setGlobalFilter] = useState('')
  const density = useDensity()

  /* Why useMemo on an EMPTY default:
   *
   * `data={items ?? []}` at a call site creates a NEW array every render.
   * The table sees a changed reference, rebuilds its row model, and re-renders
   * - forever. Memoising a stable fallback is the standard fix, and the most
   * common cause of "my TanStack table loops".
   */
  const safeData = useMemo(() => data ?? [], [data])

  const table = useTable({
    features,
    columns,
    data: safeData,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    initialState: { pagination: { pageIndex: 0, pageSize } },
  })

  const rows = table.getRowModel().rows

  return (
    <div className="data-table" data-density={density}>
      {/* Without the search box, the page puts <DensityToggle /> in its own
          toolbar - a row holding only the toggle would waste the space. */}
      {searchable && (
        <div className="data-table-controls">
          <input
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Search..."
            aria-label="Search table"
            className="field-input data-table-search"
          />
          <DensityToggle />
        </div>
      )}

      {/* Styles: src/styles/table.css (scrolls in its own box when wide). */}
      <div className="data-table-scroll">
        <table>
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()

                  return (
                    <th
                      key={header.id}
                      // aria-sort is what tells a screen reader the column is
                      // sorted. A caret glyph alone conveys nothing to one.
                      aria-sort={
                        sorted === 'asc'
                          ? 'ascending'
                          : sorted === 'desc'
                            ? 'descending'
                            : undefined
                      }
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        // A real <button>, not an onClick on the <th>.
                        // Keyboard users get it for free; a clickable th is
                        // unreachable without a mouse.
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="data-table-sort"
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                          <SortIndicator direction={sorted} />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>

          <tbody aria-busy={isLoading || undefined}>
            {isLoading ? (
              <SkeletonRows columns={columns.length} rows={Math.min(pageSize, 5)} />
            ) : rows.length === 0 ? (
              <MessageRow colSpan={columns.length}>{emptyMessage}</MessageRow>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="data-table-row">
                  {/* Do NOT destructure row/cell methods in v9 - they live on
                      the prototype, so `const { getValue } = row` loses its
                      `this` and throws. Call them on the instance. */}
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pagination table={table} total={rows.length} />
    </div>
  )
}

/* ── Pieces ──────────────────────────────────────────────────────────────── */

/** Dimmed when unsorted - by table.css, from the <th>'s aria-sort. */
function SortIndicator({ direction }: { direction: false | 'asc' | 'desc' }) {
  return (
    <span aria-hidden className="data-table-sort-icon">
      {direction === 'asc' ? (
        <CaretUp weight="bold" />
      ) : direction === 'desc' ? (
        <CaretDown weight="bold" />
      ) : (
        <CaretUpDown />
      )}
    </span>
  )
}

/** Placeholder rows shaped like the real table, so the layout doesn't jump. */
function SkeletonRows({ columns, rows }: { columns: number; rows: number }) {
  return Array.from({ length: rows }, (_, r) => (
    <tr key={r} className="data-table-skeleton-row">
      {Array.from({ length: columns }, (_, c) => (
        <td key={c}>
          <Skeleton variant="text" />
        </td>
      ))}
    </tr>
  ))
}

function MessageRow({
  colSpan,
  children,
}: {
  colSpan: number
  children: React.ReactNode
}) {
  return (
    <tr>
      <td colSpan={colSpan} className="data-table-message">
        {children}
      </td>
    </tr>
  )
}

function Pagination<TData extends RowData>({
  table,
  total,
}: {
  table: ReactTable<typeof features, TData>
  total: number
}) {
  const { pageIndex, pageSize } = table.state.pagination ?? { pageIndex: 0, pageSize: 10 }
  const pageCount = table.getPageCount()

  if (pageCount <= 1) return null

  return (
    <div className="data-table-pagination">
      <p className="data-table-pagination-info">
        Page {pageIndex + 1} of {pageCount} &middot; {total} shown, {pageSize} per page
      </p>

      <div className="data-table-pagination-buttons">
        <PageButton
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
        >
          Previous
        </PageButton>
        <PageButton onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
          Next
        </PageButton>
      </div>
    </div>
  )
}

function PageButton({
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="btn btn-outline btn-sm" {...props}>
      {children}
    </button>
  )
}
