import { describe, expect, it } from 'vitest';

import {
  linesOn,
  projectUtilization,
  rateUtilization,
  utilization,
} from './credit-utilization';
import { projectPayoff } from './debt-payoff';

describe('utilization', () => {
  it('compares all balances with all limits', () => {
    expect(
      utilization([
        { id: 'a', balance: 5000, limit: 10000 },
        { id: 'b', balance: 0, limit: 30000 },
      ]),
    ).toBe(12.5);
  });

  it('is unknown without a limit', () => {
    expect(utilization([])).toBeNull();
    expect(utilization([{ id: 'a', balance: 5000, limit: 0 }])).toBeNull();
  });

  it('rates the common guideline marks', () => {
    expect(rateUtilization(10)).toBe('good');
    expect(rateUtilization(10.1)).toBe('fair');
    expect(rateUtilization(30)).toBe('fair');
    expect(rateUtilization(30.1)).toBe('high');
  });

  it('follows planned balances and holds the others', () => {
    const plan = projectPayoff(
      [{ id: 'a', name: 'A', balance: 4000, apr: 0, minPayment: 2000 }],
      { strategy: 'snowball', startMonth: '2026-12' },
    );
    expect(
      projectUtilization(
        [
          { id: 'a', balance: 4000, limit: 8000 },
          // Left out of the plan
          { id: 'b', balance: 1000, limit: 2000 },
        ],
        plan,
      ),
    ).toEqual([
      { month: '2026-12', percent: 30 },
      { month: '2027-01', percent: 10 },
    ]);
  });
});

describe('linesOn', () => {
  const lines = [{ id: 'a', balance: 4000, limit: 8000 }];
  const plan = projectPayoff(
    [{ id: 'a', name: 'A', balance: 4000, apr: 0, minPayment: 2000 }],
    { strategy: 'snowball', startMonth: '2026-12' },
  );
  const balanceOn = (date: string) => linesOn(lines, plan, date)[0].balance;

  it("uses today's balance before the plan starts", () => {
    expect(balanceOn('2026-11-30')).toBe(4000);
  });

  it("uses the balance after that month's payments", () => {
    expect(balanceOn('2026-12-01')).toBe(2000);
    expect(balanceOn('2027-01-15')).toBe(0);
  });

  it('keeps the last month for later dates', () => {
    expect(balanceOn('2030-06-01')).toBe(0);
  });
});
