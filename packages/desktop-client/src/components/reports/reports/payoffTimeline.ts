import type { DebtResult } from '@actual-app/core/shared/debt-payoff';

export type TimelineStep = {
  /** The debts paid off at the end of this step */
  debtIds: string[];
  /** When that happens, 'YYYY-MM' */
  month: string;
  /** How many of the plan's months this step covers */
  length: number;
};

/**
 * The plan from its first month to being debt free, cut where debts get paid
 * off. Debts cleared in the same month share a step.
 */
export function payoffTimeline(results: readonly DebtResult[]): TimelineStep[] {
  const cleared = results
    .flatMap(({ debtId, paidOffIndex, paidOffMonth }) =>
      paidOffIndex != null && paidOffIndex > 0 && paidOffMonth != null
        ? [{ debtId, index: paidOffIndex, month: paidOffMonth }]
        : [],
    )
    .sort((a, b) => a.index - b.index);

  const steps: TimelineStep[] = [];
  let previous = 0;
  for (const { debtId, index, month } of cleared) {
    if (index === previous) {
      steps[steps.length - 1].debtIds.push(debtId);
    } else {
      steps.push({ debtIds: [debtId], month, length: index - previous });
      previous = index;
    }
  }
  return steps;
}
