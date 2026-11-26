// Debt payoff projection engine. Pure functions, integer cents throughout.

export type DebtStrategy =
  | 'snowball' // smallest balance first
  | 'avalanche' // highest APR first
  | 'highest-payment' // largest minimum payment first
  | 'custom'; // by `order`

export type Debt = {
  id: string;
  name: string;
  /** Amount owed, as a positive number of cents. */
  balance: number;
  /** Annual percentage rate, e.g. 19.99 */
  apr: number;
  /** Required minimum monthly payment, in cents. */
  minPayment: number;
  /** Priority for the 'custom' strategy; lower is paid first. */
  order?: number;
  /** Temporary rate that replaces `apr` through `endsOn` ('YYYY-MM-DD'). */
  promo?: { apr: number; endsOn: string };
};

export type PayoffOptions = {
  strategy: DebtStrategy;
  /** Extra cents per month on top of all minimums. */
  extraPerMonth?: number;
  /** First projected month as 'YYYY-MM'. Defaults to the month after `now`. */
  startMonth?: string;
  /** Safety cap on projection length. Default 600 (50 years). */
  maxMonths?: number;
};

export type MonthPayment = { debtId: string; paid: number; interest: number };

export type MonthRow = {
  index: number; // 1-based
  month: string; // 'YYYY-MM'
  payments: MonthPayment[];
  balances: Record<string, number>; // end-of-month balance per debt
  totalPaid: number;
  totalInterest: number;
  totalBalance: number;
};

export type DebtResult = {
  debtId: string;
  paidOffMonth: string | null; // null if never paid off within the cap
  paidOffIndex: number | null;
  totalInterest: number;
};

export type PayoffPlan = {
  months: MonthRow[];
  debts: DebtResult[];
  totalInterest: number;
  totalPaid: number;
  monthsToDebtFree: number | null;
  debtFreeMonth: string | null;
  /** True when the cap was hit with balances remaining (payments don't cover interest). */
  neverPaysOff: boolean;
};

function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

function defaultStart(): string {
  const d = new Date();
  return addMonths(
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    1,
  );
}

/**
 * The first month charged the regular rate. A month gets the promo rate only
 * if the promo lasts through its last day.
 */
export function firstRegularMonth(endsOn: string): string {
  const [y, m, d] = endsOn.split('-').map(Number);
  const dayAfter = new Date(Date.UTC(y, m - 1, d + 1));
  return dayAfter.toISOString().slice(0, 7);
}

/** The rate a debt is charged in `month` ('YYYY-MM'). */
export function aprForMonth(debt: Debt, month: string): number {
  return debt.promo && month < firstRegularMonth(debt.promo.endsOn)
    ? debt.promo.apr
    : debt.apr;
}

/** One month of interest in cents, with half cents rounded up. */
function monthlyInterest(balance: number, apr: number): number {
  // Work in thousandths of a percent so the numbers stay whole; fractional
  // APRs would otherwise round some half cents down.
  return Math.round((balance * Math.round(apr * 1000)) / 1_200_000);
}

function priorityCompare(
  strategy: DebtStrategy,
  balances: Record<string, number>,
  month: string,
) {
  return (a: Debt, b: Debt): number => {
    const rateDiff = aprForMonth(b, month) - aprForMonth(a, month);
    let diff = 0;
    switch (strategy) {
      case 'snowball':
        diff = balances[a.id] - balances[b.id];
        break;
      case 'avalanche':
        diff = rateDiff;
        break;
      case 'highest-payment':
        diff = b.minPayment - a.minPayment;
        break;
      case 'custom':
        diff =
          (a.order ?? Number.MAX_SAFE_INTEGER) -
          (b.order ?? Number.MAX_SAFE_INTEGER);
        break;
      default:
        break;
    }
    // Ties: higher rate now, then higher regular APR, then smaller balance.
    if (diff !== 0) return diff;
    if (rateDiff !== 0) return rateDiff;
    if (a.apr !== b.apr) return b.apr - a.apr;
    if (balances[a.id] !== balances[b.id]) {
      return balances[a.id] - balances[b.id];
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  };
}

/**
 * The debts in the order the strategy targets them in `month` (default: the
 * first projected month), at today's balances.
 */
export function sortByPriority(
  debts: Debt[],
  strategy: DebtStrategy,
  month: string = defaultStart(),
): Debt[] {
  const balances = Object.fromEntries(debts.map(d => [d.id, d.balance]));
  return [...debts].sort(priorityCompare(strategy, balances, month));
}

/**
 * Month-by-month projection. Each month: interest accrues on the opening
 * balance, every debt gets its minimum, and the rest of the budget (extra +
 * minimums freed by paid-off debts, i.e. the rollover) goes to the
 * highest-priority debt, spilling to the next once it is cleared.
 */
export function projectPayoff(
  inputDebts: Debt[],
  options: PayoffOptions,
): PayoffPlan {
  const { strategy, extraPerMonth = 0, maxMonths = 600 } = options;
  const start = options.startMonth ?? defaultStart();

  const debts = inputDebts.filter(d => d.balance > 0);
  const balances: Record<string, number> = {};
  const interestTotals: Record<string, number> = {};
  const paidOff: Record<string, number | null> = {};
  for (const d of inputDebts) {
    balances[d.id] = Math.max(d.balance, 0);
    interestTotals[d.id] = 0;
    paidOff[d.id] = d.balance > 0 ? null : 0;
  }

  // Fixed monthly budget: all minimums plus extra. Freed minimums roll over
  // because the budget stays constant as debts disappear.
  const budget =
    debts.reduce((sum, d) => sum + Math.max(d.minPayment, 0), 0) +
    Math.max(extraPerMonth, 0);

  const months: MonthRow[] = [];
  let totalInterest = 0;
  let totalPaid = 0;

  const remaining = () => debts.filter(d => balances[d.id] > 0);

  while (remaining().length > 0 && months.length < maxMonths) {
    const index = months.length + 1;
    const month = addMonths(start, index - 1);
    const active = remaining();

    const interest: Record<string, number> = {};
    const paid: Record<string, number> = {};
    for (const d of active) {
      interest[d.id] = monthlyInterest(balances[d.id], aprForMonth(d, month));
      balances[d.id] += interest[d.id];
      paid[d.id] = 0;
    }

    let pool = budget;

    // Minimums first.
    for (const d of active) {
      const pay = Math.min(Math.max(d.minPayment, 0), balances[d.id], pool);
      balances[d.id] -= pay;
      paid[d.id] += pay;
      pool -= pay;
    }

    // Everything left goes down the priority list.
    const ordered = [...active].sort(
      priorityCompare(strategy, balances, month),
    );
    for (const d of ordered) {
      if (pool <= 0) break;
      const pay = Math.min(balances[d.id], pool);
      balances[d.id] -= pay;
      paid[d.id] += pay;
      pool -= pay;
    }

    const payments: MonthPayment[] = active.map(d => ({
      debtId: d.id,
      paid: paid[d.id],
      interest: interest[d.id],
    }));
    let monthInterest = 0;
    let monthPaid = 0;
    for (const d of active) {
      interestTotals[d.id] += interest[d.id];
      monthInterest += interest[d.id];
      monthPaid += paid[d.id];
      if (balances[d.id] === 0 && paidOff[d.id] === null) {
        paidOff[d.id] = index;
      }
    }
    totalInterest += monthInterest;
    totalPaid += monthPaid;

    months.push({
      index,
      month,
      payments,
      balances: { ...balances },
      totalPaid: monthPaid,
      totalInterest: monthInterest,
      totalBalance: debts.reduce((s, d) => s + balances[d.id], 0),
    });
  }

  const neverPaysOff = remaining().length > 0;
  const results: DebtResult[] = inputDebts.map(d => {
    const idx = paidOff[d.id];
    return {
      debtId: d.id,
      paidOffIndex: idx,
      paidOffMonth:
        idx === null ? null : idx === 0 ? start : addMonths(start, idx - 1),
      totalInterest: interestTotals[d.id],
    };
  });

  return {
    months,
    debts: results,
    totalInterest,
    totalPaid,
    monthsToDebtFree: neverPaysOff ? null : months.length,
    debtFreeMonth: neverPaysOff
      ? null
      : months.length === 0
        ? null
        : months[months.length - 1].month,
    neverPaysOff,
  };
}
