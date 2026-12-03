/**
 * The table's feature set, and helpers bound to it.
 *
 * Separate from DataTable.tsx because React Fast Refresh only hot-updates a
 * file that exports components and nothing else. Exporting a helper beside the
 * component means every edit does a full page reload.
 *
 * Declaring the features at MODULE level also matters: it is a constant, so
 * rebuilding it per render would be waste and would hand useTable a new object
 * identity each time.
 */
import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createCoreRowModel,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table'

export const features = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,

  // Needed for row.getVisibleCells(). Without it that method does not exist
  // on the row at all - which is v9 telling you a feature is missing rather
  // than silently shipping dead code.
  columnVisibilityFeature,

  // Row models are slots here in v9, not table options. Each must come after
  // the feature it belongs to.
  coreRowModel: createCoreRowModel(),
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),

  sortFns,
  filterFns,
})

/**
 * Pre-bound column helper. Use THIS, not createColumnHelper from the package.
 *
 * In v9 the helper takes a TFeatures parameter as well as TData:
 *
 *   createColumnHelper<typeof features, Item>()   // leaks our feature list
 *   createTableColumnHelper<Item>()               // this
 *
 * Binding it here means pages never import the feature set, and the day you
 * add a feature to this table, nothing else needs touching.
 *
 * Why a column helper at all: it type-checks accessor keys. Write 'skuu'
 * instead of 'sku' and it fails to compile, instead of rendering a blank
 * column you notice in testing.
 */
export function createTableColumnHelper<TData extends RowData>() {
  return createColumnHelper<typeof features, TData>()
}

/** The column type for this table, for when you need to annotate explicitly. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type TableColumns<TData extends RowData> = ColumnDef<typeof features, TData, any>[]
