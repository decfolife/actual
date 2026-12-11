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

/** Cents a payment may fall short of a rounded minimum and still count. */
const ROUNDING_SLACK = 100;

/**
 * Whether a month's payment to a debt is made: it adds up to the minimum
 * (give or take a dollar, since minimums are often entered rounded), or it
 * cleared the debt. With no minimum entered, any payment counts.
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
  return paid > 0 && (paid >= minPayment - ROUNDING_SLACK || balance >= 0);
}
