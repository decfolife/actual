import type { DebtResult } from '@actual-app/core/shared/debt-payoff';

import { payoffTimeline } from './payoffTimeline';

function result(
  debtId: string,
  paidOffIndex: number | null,
  paidOffMonth: string | null,
): DebtResult {
  return { debtId, paidOffIndex, paidOffMonth, totalInterest: 0 };
}

describe('payoffTimeline', () => {
  it('orders the steps by when debts are paid off', () => {
    expect(
      payoffTimeline([
        result('loan', 12, '2027-12'),
        result('card', 3, '2027-03'),
      ]),
    ).toEqual([
      { debtIds: ['card'], month: '2027-03', length: 3 },
      { debtIds: ['loan'], month: '2027-12', length: 9 },
    ]);
  });

  it('puts debts cleared in the same month in one step', () => {
    expect(
      payoffTimeline([result('a', 2, '2027-02'), result('b', 2, '2027-02')]),
    ).toEqual([{ debtIds: ['a', 'b'], month: '2027-02', length: 2 }]);
  });

  it('leaves out debts that are never paid off', () => {
    expect(payoffTimeline([result('a', null, null)])).toEqual([]);
  });
});
