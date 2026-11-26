import { describe, expect, it } from 'vitest';

import { nextSort, sortRows, toDebtSort } from './debtGridSort';

describe('nextSort', () => {
  it('goes ascending, descending, then back to unsorted', () => {
    const ascending = nextSort(null, 'owed');
    expect(ascending).toEqual({ column: 'owed', descending: false });
    const descending = nextSort(ascending, 'owed');
    expect(descending).toEqual({ column: 'owed', descending: true });
    expect(nextSort(descending, 'owed')).toBeNull();
  });

  it('starts ascending on another column', () => {
    expect(nextSort({ column: 'owed', descending: true }, 'apr')).toEqual({
      column: 'apr',
      descending: false,
    });
  });
});

describe('sortRows', () => {
  const rows = [
    { id: 'a', amount: 200 },
    { id: 'b', amount: null },
    { id: 'c', amount: 1000 },
    { id: 'd', amount: 30 },
    { id: 'e', amount: 200 },
  ];
  const ids = (descending: boolean) =>
    sortRows(rows, r => r.amount, descending).map(r => r.id);

  it('sorts numbers by value, keeping tied rows in order', () => {
    expect(ids(false)).toEqual(['d', 'a', 'e', 'c', 'b']);
  });

  it('keeps blank values last when descending', () => {
    expect(ids(true)).toEqual(['c', 'a', 'e', 'd', 'b']);
  });

  it('sorts text without changing the given rows', () => {
    const names = ['Visa', 'amex', 'Chase'];
    expect(sortRows(names, n => n, false)).toEqual(['amex', 'Chase', 'Visa']);
    expect(names).toEqual(['Visa', 'amex', 'Chase']);
  });
});

describe('toDebtSort', () => {
  it('ignores a missing or unknown saved column', () => {
    expect(toDebtSort(undefined)).toBeNull();
    expect(toDebtSort(null)).toBeNull();
    expect(toDebtSort({ column: 'gone', descending: false })).toBeNull();
    expect(toDebtSort({ column: 'apr', descending: true })).toEqual({
      column: 'apr',
      descending: true,
    });
  });
});
