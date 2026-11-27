import { describe, expect, it } from 'vitest';

import { paymentBudgets, paymentCategory } from './debt-budget';

const categories = [
  { id: 'amex', name: 'Amex' },
  { id: 'cards', name: 'Credit Cards' },
  { id: 'loan1', name: 'Loan' },
  { id: 'loan2', name: 'loan' },
];

describe('paymentCategory', () => {
  it('matches a category named like the account', () => {
    expect(paymentCategory(' AMEX ', null, categories)).toBe('amex');
    expect(paymentCategory('Chase', undefined, categories)).toBeNull();
  });

  it('matches nothing when two categories share the name', () => {
    expect(paymentCategory('Loan', null, categories)).toBeNull();
  });

  it('prefers the saved category', () => {
    expect(paymentCategory('Amex', 'cards', categories)).toBe('cards');
  });

  it('goes back to the name when the saved category is gone', () => {
    expect(paymentCategory('Amex', 'deleted', categories)).toBe('amex');
  });

  it('keeps none when it was chosen', () => {
    expect(paymentCategory('Amex', '', categories)).toBeNull();
  });
});

describe('paymentBudgets', () => {
  const categoryByDebt = new Map([
    ['a', 'cards'],
    ['b', 'cards'],
    ['c', 'amex'],
    ['d', null],
  ]);

  it('adds up debts sharing a category and lists unlinked ones', () => {
    expect(
      paymentBudgets(
        [
          { debtId: 'a', paid: 5000 },
          { debtId: 'b', paid: 2500 },
          { debtId: 'c', paid: 100 },
          { debtId: 'd', paid: 900 },
        ],
        categoryByDebt,
      ),
    ).toEqual({
      amounts: [
        { category: 'cards', amount: 7500 },
        { category: 'amex', amount: 100 },
      ],
      unlinked: ['d'],
    });
  });

  it('skips debts with nothing paid that month', () => {
    expect(
      paymentBudgets(
        [
          { debtId: 'c', paid: 0 },
          { debtId: 'd', paid: 0 },
        ],
        categoryByDebt,
      ),
    ).toEqual({ amounts: [], unlinked: [] });
  });
});
