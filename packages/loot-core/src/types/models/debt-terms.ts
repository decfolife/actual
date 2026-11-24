export type DebtTermsEntity = {
  id: string;
  account_id: string;
  /** Annual percentage rate, e.g. 19.99 */
  apr: number;
  /** Minimum monthly payment in cents. */
  min_payment: number;
  /** Day of month the payment is due (1-31), if known. */
  due_day: number | null;
  /** Priority for the custom payoff order; lower is paid first. */
  sort_order: number;
};
