const DEBT_COLUMNS = [
  'account',
  'category',
  'owed',
  'limit',
  'used',
  'apr',
  'promoApr',
  'promoEnd',
  'minPayment',
  'dueDate',
  'monthlyInterest',
  'paidOff',
  'interest',
] as const;

export type DebtColumn = (typeof DEBT_COLUMNS)[number];

export type DebtSort = { column: DebtColumn; descending: boolean };

/** A saved sort, or null when there's none or its column no longer exists. */
export function toDebtSort(
  saved: { column: string; descending: boolean } | null | undefined,
): DebtSort | null {
  const column = DEBT_COLUMNS.find(c => c === saved?.column);
  return saved && column ? { column, descending: saved.descending } : null;
}

/** Clicking a header sorts ascending, then descending, then not at all. */
export function nextSort(
  sort: DebtSort | null,
  column: DebtColumn,
): DebtSort | null {
  if (sort?.column !== column) {
    return { column, descending: false };
  }
  return sort.descending ? null : { column, descending: true };
}

/**
 * A sorted copy of `rows`. Blank values go last in both directions, and ties
 * keep their order.
 */
export function sortRows<T>(
  rows: T[],
  valueOf: (row: T) => string | number | null,
  descending: boolean,
): T[] {
  return [...rows].sort((a, b) => {
    const x = valueOf(a);
    const y = valueOf(b);
    if (x == null || y == null) {
      return Number(x == null) - Number(y == null);
    }
    const order =
      typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y);
    return descending ? -order : order;
  });
}
