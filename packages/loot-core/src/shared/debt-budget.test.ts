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

  const cardCategories = [
    { id: 'visa', name: 'Acme Visa' },
    { id: 'platinum', name: 'Harbor Platinum' },
    { id: 'store', name: 'Corner Store' },
    { id: 'loan3', name: 'Credit Union Loan 3' },
    { id: 'old', name: 'Metro - 1111' },
  ];
  const match = (name: string) => paymentCategory(name, null, cardCategories);

  it('ignores punctuation, "card" and an ending account number', () => {
    expect(match('Acme Visa - 1234')).toBe('visa');
    expect(match('Acme Visa\u00ae Card-1234')).toBe('visa');
    expect(match('Corner Store Card')).toBe('store');
    expect(match('Metro Card')).toBe('old');
  });

  it('matches a shortened word', () => {
    expect(match('Harbor Plat - 1234')).toBe('platinum');
    expect(match('Har Platinum')).toBeNull();
  });

  it('keeps different numbers and extra words apart', () => {
    expect(match('Credit Union Loan 4')).toBeNull();
    expect(match('Metro - 2222')).toBeNull();
    expect(match('Acme Visa Rewards')).toBeNull();
    expect(match('Card')).toBeNull();
  });

  it('prefers the exact name over a looser match', () => {
    const both = [
      { id: 'exact', name: 'Acme Card' },
      { id: 'loose', name: 'Acme' },
    ];
    expect(paymentCategory('Acme Card', null, both)).toBe('exact');
    expect(paymentCategory('Acme - 1234', null, both)).toBeNull();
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
