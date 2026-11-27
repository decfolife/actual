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
  /** Left out of the payoff plan. */
  excluded: boolean;
  /** Temporary rate until `promo_end`; 0% if the date is set without it. */
  promo_apr: number | null;
  /** Last day of the promotional rate, 'YYYY-MM-DD'. */
  promo_end: string | null;
  /** Credit limit in cents, for cards and credit lines. */
  credit_limit: number | null;
  /**
   * Budget category the payments are budgeted in. Null matches one by the
   * account's name; '' is none.
   */
  category_id: string | null;
};
