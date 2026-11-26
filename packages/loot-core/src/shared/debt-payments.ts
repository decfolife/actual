/** Money that came into each account, in cents. */
export function paidByAccount(
  inflows: ReadonlyArray<{ account: string; amount: number }>,
): Map<string, number> {
  const totals = new Map<string, number>();
  for (const { account, amount } of inflows) {
    totals.set(account, (totals.get(account) ?? 0) + amount);
  }
  return totals;
}

/**
 * Whether a month's payment to a debt is made: it adds up to at least the
 * minimum, or it cleared the debt. With no minimum entered, any payment counts.
 * `balance` is the account's balance, negative while money is owed.
 */
export function isMonthPaid({
  paid,
  minPayment,
  balance,
}: {
  paid: number;
  minPayment: number;
  balance: number;
}): boolean {
  return paid > 0 && (paid >= minPayment || balance >= 0);
}
