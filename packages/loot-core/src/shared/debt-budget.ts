type Category = { id: string; name: string };

const normalize = (name: string) => name.trim().toLowerCase();

/**
 * The category an account's payments are budgeted in: the saved one, otherwise
 * the only category named like the account. '' means none was wanted.
 */
export function paymentCategory(
  accountName: string,
  savedId: string | null | undefined,
  categories: ReadonlyArray<Category>,
): string | null {
  if (savedId === '') {
    return null;
  }
  if (categories.some(c => c.id === savedId)) {
    return savedId ?? null;
  }
  const named = categories.filter(
    c => normalize(c.name) === normalize(accountName),
  );
  return named.length === 1 ? named[0].id : null;
}

/**
 * The amounts to budget for one month of a payoff plan. Debts sharing a category
 * are added together, months without a payment are left alone, and `unlinked`
 * lists the debts being paid that have no category.
 */
export function paymentBudgets(
  payments: ReadonlyArray<{ debtId: string; paid: number }>,
  categoryByDebt: ReadonlyMap<string, string | null>,
): {
  amounts: Array<{ category: string; amount: number }>;
  unlinked: string[];
} {
  const totals = new Map<string, number>();
  const unlinked: string[] = [];
  for (const { debtId, paid } of payments) {
    if (paid <= 0) {
      continue;
    }
    const category = categoryByDebt.get(debtId);
    if (category) {
      totals.set(category, (totals.get(category) ?? 0) + paid);
    } else {
      unlinked.push(debtId);
    }
  }
  return {
    amounts: [...totals].map(([category, amount]) => ({ category, amount })),
    unlinked,
  };
}
