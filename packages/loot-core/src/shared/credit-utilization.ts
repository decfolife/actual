// Credit utilization: how much of the available revolving credit is in use.
// Amounts are integer cents.

import type { PayoffPlan } from './debt-payoff';

export type CreditLine = {
  id: string;
  /** Amount owed, as a positive number. */
  balance: number;
  limit: number;
};

/**
 * Common guidelines, not official cutoffs: up to 10% is good, up to 30% is
 * fair, and above that tends to lower credit scores.
 */
export type UtilizationRating = 'good' | 'fair' | 'high';

export const GOOD_UTILIZATION = 10;
export const FAIR_UTILIZATION = 30;

export function rateUtilization(percent: number): UtilizationRating {
  if (percent <= GOOD_UTILIZATION) {
    return 'good';
  }
  return percent <= FAIR_UTILIZATION ? 'fair' : 'high';
}

/** Percent of the combined limits in use, or null without any limit. */
export function utilization(lines: CreditLine[]): number | null {
  const limit = lines.reduce((sum, l) => sum + l.limit, 0);
  if (limit <= 0) {
    return null;
  }
  const balance = lines.reduce((sum, l) => sum + Math.max(l.balance, 0), 0);
  return (balance / limit) * 100;
}

/** The lines with the balances the plan leaves after one of its months. */
function afterMonth(
  lines: CreditLine[],
  row: PayoffPlan['months'][number] | undefined,
): CreditLine[] {
  return lines.map(l => ({
    ...l,
    balance: row?.balances[l.id] ?? l.balance,
  }));
}

/**
 * Projected balances on a date ('YYYY-MM-DD'): as left by the payments of that
 * date's month, or of the plan's last month for later dates. Before the plan
 * starts they are today's.
 */
export function linesOn(
  lines: CreditLine[],
  plan: PayoffPlan,
  date: string,
): CreditLine[] {
  const month = date.slice(0, 7);
  const upTo = plan.months.filter(m => m.month <= month);
  return afterMonth(lines, upTo[upTo.length - 1]);
}

/**
 * Utilization at the end of each projected month. Lines outside the plan keep
 * today's balance; nothing new is assumed to be charged.
 */
export function projectUtilization(
  lines: CreditLine[],
  plan: PayoffPlan,
): Array<{ month: string; percent: number }> {
  return plan.months.flatMap(m => {
    const percent = utilization(afterMonth(lines, m));
    return percent == null ? [] : [{ month: m.month, percent }];
  });
}
