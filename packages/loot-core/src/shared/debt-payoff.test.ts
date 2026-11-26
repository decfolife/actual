import { describe, expect, it } from 'vitest';

import {
  aprForMonth,
  firstRegularMonth,
  projectPayoff,
  sortByPriority,
} from './debt-payoff';
import type { Debt } from './debt-payoff';

const start = '2026-12';

const card: Debt = {
  id: 'card',
  name: 'Card',
  balance: 100000,
  apr: 24,
  minPayment: 5000,
};
const loan: Debt = {
  id: 'loan',
  name: 'Loan',
  balance: 50000,
  apr: 6,
  minPayment: 2500,
};
const car: Debt = {
  id: 'car',
  name: 'Car',
  balance: 300000,
  apr: 12,
  minPayment: 10000,
};

describe('projectPayoff', () => {
  it('handles a single zero-interest debt exactly', () => {
    const plan = projectPayoff(
      [{ id: 'a', name: 'A', balance: 10000, apr: 0, minPayment: 2500 }],
      { strategy: 'snowball', startMonth: start },
    );
    expect(plan.monthsToDebtFree).toBe(4);
    expect(plan.totalInterest).toBe(0);
    expect(plan.totalPaid).toBe(10000);
    expect(plan.debtFreeMonth).toBe('2027-03');
    expect(plan.months[3].totalBalance).toBe(0);
  });

  it('charges monthly interest on the opening balance', () => {
    const plan = projectPayoff([card], {
      strategy: 'snowball',
      startMonth: start,
    });
    // 100000 * 24% / 12 = 2000
    expect(plan.months[0].payments[0].interest).toBe(2000);
    expect(plan.months[0].balances.card).toBe(100000 + 2000 - 5000);
  });

  it('rounds half a cent of interest up', () => {
    // 1628500 * 20.4% / 12 = 27684.5
    const plan = projectPayoff([{ ...card, balance: 1628500, apr: 20.4 }], {
      strategy: 'snowball',
      startMonth: start,
      maxMonths: 1,
    });
    expect(plan.months[0].totalInterest).toBe(27685);
  });

  it('never pays more than owed and conserves money', () => {
    const plan = projectPayoff([card, loan, car], {
      strategy: 'avalanche',
      extraPerMonth: 7000,
      startMonth: start,
    });
    expect(plan.neverPaysOff).toBe(false);
    const principal = 100000 + 50000 + 300000;
    expect(plan.totalPaid).toBe(principal + plan.totalInterest);
    for (const m of plan.months) {
      for (const b of Object.values(m.balances)) {
        expect(b).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('avalanche targets highest APR first', () => {
    const plan = projectPayoff([loan, card], {
      strategy: 'avalanche',
      extraPerMonth: 10000,
      startMonth: start,
    });
    const first = plan.months[0].payments;
    expect(first.find(p => p.debtId === 'card')!.paid).toBe(15000);
    expect(first.find(p => p.debtId === 'loan')!.paid).toBe(2500);
  });

  it('snowball targets smallest balance first', () => {
    const plan = projectPayoff([card, loan], {
      strategy: 'snowball',
      extraPerMonth: 10000,
      startMonth: start,
    });
    const first = plan.months[0].payments;
    expect(first.find(p => p.debtId === 'loan')!.paid).toBe(12500);
    expect(first.find(p => p.debtId === 'card')!.paid).toBe(5000);
  });

  it('highest-payment targets the largest minimum first', () => {
    const plan = projectPayoff([card, loan, car], {
      strategy: 'highest-payment',
      extraPerMonth: 1000,
      startMonth: start,
    });
    const first = plan.months[0].payments;
    expect(first.find(p => p.debtId === 'car')!.paid).toBe(11000);
  });

  it('custom strategy follows the given order', () => {
    const plan = projectPayoff(
      [
        { ...card, order: 2 },
        { ...loan, order: 1 },
        { ...car, order: 3 },
      ],
      { strategy: 'custom', extraPerMonth: 1000, startMonth: start },
    );
    const first = plan.months[0].payments;
    expect(first.find(p => p.debtId === 'loan')!.paid).toBe(3500);
  });

  it('rolls freed minimums into the next debt', () => {
    const plan = projectPayoff(
      [
        { id: 'a', name: 'A', balance: 10000, apr: 0, minPayment: 5000 },
        { id: 'b', name: 'B', balance: 30000, apr: 0, minPayment: 5000 },
      ],
      { strategy: 'snowball', startMonth: start },
    );
    // A clears in month 2; then B gets the full 10000/month.
    expect(plan.debts.find(d => d.debtId === 'a')!.paidOffIndex).toBe(2);
    const m3 = plan.months[2].payments.find(p => p.debtId === 'b')!;
    expect(m3.paid).toBe(10000);
    expect(plan.monthsToDebtFree).toBe(4);
  });

  it('extra payments shorten the payoff and cut interest', () => {
    const base = projectPayoff([card, loan], {
      strategy: 'avalanche',
      startMonth: start,
    });
    const faster = projectPayoff([card, loan], {
      strategy: 'avalanche',
      extraPerMonth: 5000,
      startMonth: start,
    });
    expect(faster.monthsToDebtFree!).toBeLessThan(base.monthsToDebtFree!);
    expect(faster.totalInterest).toBeLessThan(base.totalInterest);
  });

  it('avalanche never costs more interest than snowball', () => {
    const opts = { extraPerMonth: 5000, startMonth: start } as const;
    const av = projectPayoff([card, loan, car], {
      strategy: 'avalanche',
      ...opts,
    });
    const sn = projectPayoff([card, loan, car], {
      strategy: 'snowball',
      ...opts,
    });
    expect(av.totalInterest).toBeLessThanOrEqual(sn.totalInterest);
  });

  it('flags debts whose payment does not cover interest', () => {
    const plan = projectPayoff(
      [{ id: 'x', name: 'X', balance: 100000, apr: 24, minPayment: 1000 }],
      { strategy: 'snowball', startMonth: start, maxMonths: 60 },
    );
    expect(plan.neverPaysOff).toBe(true);
    expect(plan.monthsToDebtFree).toBeNull();
    expect(plan.debtFreeMonth).toBeNull();
    expect(plan.debts[0].paidOffMonth).toBeNull();
    expect(plan.months).toHaveLength(60);
  });

  it('handles empty and already-paid debts', () => {
    const plan = projectPayoff(
      [{ id: 'z', name: 'Z', balance: 0, apr: 10, minPayment: 100 }],
      { strategy: 'snowball', startMonth: start },
    );
    expect(plan.months).toHaveLength(0);
    expect(plan.neverPaysOff).toBe(false);
    expect(plan.debts[0].paidOffIndex).toBe(0);
    expect(projectPayoff([], { strategy: 'avalanche' }).months).toHaveLength(0);
  });

  it('rolls months across year boundaries', () => {
    const plan = projectPayoff(
      [{ id: 'a', name: 'A', balance: 3000, apr: 0, minPayment: 1000 }],
      { strategy: 'snowball', startMonth: '2026-11' },
    );
    expect(plan.months.map(m => m.month)).toEqual([
      '2026-11',
      '2026-12',
      '2027-01',
    ]);
  });
});

describe('sortByPriority', () => {
  const debts = [
    { ...card, order: 3 },
    { ...loan, order: 1 },
    { ...car, order: 2 },
  ];
  const ids = (strategy: Parameters<typeof sortByPriority>[1]) =>
    sortByPriority(debts, strategy).map(d => d.id);

  it('lists debts in the order each strategy targets them', () => {
    expect(ids('avalanche')).toEqual(['card', 'car', 'loan']);
    expect(ids('snowball')).toEqual(['loan', 'card', 'car']);
    expect(ids('highest-payment')).toEqual(['car', 'card', 'loan']);
    expect(ids('custom')).toEqual(['loan', 'car', 'card']);
  });

  it('puts the smaller balance first when APRs tie', () => {
    const sorted = sortByPriority(
      [
        { ...card, id: 'a', balance: 2000 },
        { ...card, id: 'b', balance: 1000 },
      ],
      'avalanche',
    );
    expect(sorted.map(d => d.id)).toEqual(['b', 'a']);
  });
});

describe('promotional rates', () => {
  const promoCard: Debt = {
    ...card,
    id: 'promo',
    apr: 30,
    promo: { apr: 0, endsOn: '2027-02-09' },
  };

  it('applies only to months the promo lasts through', () => {
    expect(firstRegularMonth('2027-05-09')).toBe('2027-05');
    expect(firstRegularMonth('2027-04-30')).toBe('2027-05');
    expect(firstRegularMonth('2027-12-31')).toBe('2028-01');
    expect(aprForMonth(promoCard, '2027-01')).toBe(0);
    expect(aprForMonth(promoCard, '2027-02')).toBe(30);
    expect(aprForMonth(card, '2027-01')).toBe(24);
  });

  it('charges the promo rate, then the regular rate', () => {
    const plan = projectPayoff([promoCard], {
      strategy: 'avalanche',
      startMonth: start,
    });
    expect(plan.months.slice(0, 3).map(m => m.totalInterest)).toEqual([
      0, 0,
      // 90000 * 30% / 12
      2250,
    ]);
  });

  it('avalanche targets the highest rate in effect each month', () => {
    const plan = projectPayoff([promoCard, car], {
      strategy: 'avalanche',
      extraPerMonth: 1000,
      startMonth: start,
    });
    const paid = (i: number, id: string) =>
      plan.months[i].payments.find(p => p.debtId === id)!.paid;
    expect(paid(0, 'car')).toBe(11000);
    expect(paid(2, 'promo')).toBe(6000);
  });

  it('sorts by the rate in effect in the given month', () => {
    const ids = (month: string) =>
      sortByPriority([promoCard, car], 'avalanche', month).map(d => d.id);
    expect(ids('2026-12')).toEqual(['car', 'promo']);
    expect(ids('2027-02')).toEqual(['promo', 'car']);
  });

  it('lists the higher regular APR first when promo rates tie', () => {
    const sorted = sortByPriority(
      [
        { ...promoCard, id: 'low', apr: 18, balance: 1000 },
        { ...promoCard, id: 'high', apr: 29, balance: 2000 },
      ],
      'avalanche',
      '2026-12',
    );
    expect(sorted.map(d => d.id)).toEqual(['high', 'low']);
  });
});
