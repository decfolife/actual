import { describe, expect, it } from 'vitest';

import { isMonthPaid, paidByAccount } from './debt-payments';

describe('paidByAccount', () => {
  it('adds up the payments to each account', () => {
    const totals = paidByAccount([
      { account: 'card', amount: 2000 },
      { account: 'loan', amount: 500 },
      { account: 'card', amount: 3000 },
    ]);
    expect([...totals]).toEqual([
      ['card', 5000],
      ['loan', 500],
    ]);
  });
});

describe('isMonthPaid', () => {
  const owing = { minPayment: 5000, balance: -100000 };

  it('needs at least the minimum payment', () => {
    expect(isMonthPaid({ ...owing, paid: 4800 })).toBe(false);
    expect(isMonthPaid({ ...owing, paid: 5000 })).toBe(true);
    expect(isMonthPaid({ ...owing, paid: 20000 })).toBe(true);
  });

  it('allows a dollar short of a rounded minimum', () => {
    // $608.75 paid against a minimum entered as $609
    expect(isMonthPaid({ ...owing, minPayment: 60900, paid: 60875 })).toBe(
      true,
    );
    expect(isMonthPaid({ ...owing, paid: 4900 })).toBe(true);
    expect(isMonthPaid({ ...owing, paid: 4899 })).toBe(false);
  });

  it('counts any payment when no minimum is entered', () => {
    expect(isMonthPaid({ ...owing, minPayment: 0, paid: 1 })).toBe(true);
    expect(isMonthPaid({ ...owing, minPayment: 0, paid: 0 })).toBe(false);
  });

  it('counts a smaller payment that clears the debt', () => {
    expect(isMonthPaid({ minPayment: 5000, balance: 0, paid: 1200 })).toBe(
      true,
    );
    expect(isMonthPaid({ minPayment: 5000, balance: 0, paid: 0 })).toBe(false);
  });
});
