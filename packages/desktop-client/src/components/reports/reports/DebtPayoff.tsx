import { useEffect, useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Select } from '@actual-app/components/select';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import {
  FAIR_UTILIZATION,
  GOOD_UTILIZATION,
  linesOn,
  projectUtilization,
  rateUtilization,
  utilization,
} from '@actual-app/core/shared/credit-utilization';
import type { UtilizationRating } from '@actual-app/core/shared/credit-utilization';
import {
  paymentBudgets,
  paymentCategory,
} from '@actual-app/core/shared/debt-budget';
import {
  isMonthPaid,
  paidByAccount,
} from '@actual-app/core/shared/debt-payments';
import {
  firstRegularMonth,
  projectPayoff,
  sortByPriority,
} from '@actual-app/core/shared/debt-payoff';
import type { Debt, DebtStrategy } from '@actual-app/core/shared/debt-payoff';
import * as monthUtils from '@actual-app/core/shared/months';
import { q } from '@actual-app/core/shared/query';
import type { DebtTermsEntity } from '@actual-app/core/types/models';

import { CategoryAutocomplete } from '#components/autocomplete/CategoryAutocomplete';
import { isImportedHiddenGroup } from '#components/budget/HiddenCategoriesRow';
import { Checkbox } from '#components/forms';
import { Page, PageHeader } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import {
  debtColor,
  DebtPayoffGraph,
} from '#components/reports/graphs/DebtPayoffGraph';
import type { DebtPayoffPoint } from '#components/reports/graphs/DebtPayoffGraph';
import {
  nextSort,
  sortRows,
  toDebtSort,
} from '#components/reports/reports/debtGridSort';
import type { DebtColumn } from '#components/reports/reports/debtGridSort';
import { DebtPayoffSchedule } from '#components/reports/reports/DebtPayoffSchedule';
import { DebtSortHeader } from '#components/reports/reports/DebtSortHeader';
import {
  DueDateInput,
  nextDueDate,
} from '#components/reports/reports/DueDateInput';
import { OptionalDateInput } from '#components/reports/reports/OptionalDateInput';
import { ReportTabs } from '#components/reports/ReportTabs';
import { AmountInput } from '#components/util/AmountInput';
import { useSetDebtOrderMutation, useSetDebtTermsMutation } from '#debt-terms';
import { useAccountBalances } from '#hooks/useAccountBalances';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useDebtTerms } from '#hooks/useDebtTerms';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useLocalPref } from '#hooks/useLocalPref';
import { useQuery } from '#hooks/useQuery';
import { useSyncedPref } from '#hooks/useSyncedPref';
import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';

const cell = {
  padding: '2px 6px',
  flexShrink: 0,
  justifyContent: 'center',
} as const;

// Column widths are tight so that the whole grid fits across the page
const accountCell = { ...cell, width: 205 } as const;
const categoryCell = { ...cell, width: 150 } as const;
const rateCell = { ...cell, width: 62 } as const;
const promoCell = { ...cell, width: 76 } as const;
const usedCell = { ...cell, width: 54 } as const;
const amountCell = { ...cell, width: 90 } as const;
// Wider, for the fields holding amounts
const amountFieldCell = { ...cell, width: 102 } as const;
const dateCell = { ...cell, width: 108 } as const;
const monthlyInterestCell = { ...cell, width: 118 } as const;
const orderCell = { ...cell, width: 75 } as const;

// Slim fields so that rows stay as short as plain text rows
const fieldStyle = { padding: '1px 5px' } as const;

const ratingColors: Record<UtilizationRating, string> = {
  good: theme.noticeTextDark,
  fair: theme.warningText,
  high: theme.errorText,
};

const formatPercent = (percent: number) => `${Math.round(percent)}%`;

const STRATEGIES: DebtStrategy[] = [
  'avalanche',
  'snowball',
  'highest-payment',
  'custom',
];

export function DebtPayoff() {
  const { t } = useTranslation();
  const format = useFormat();
  const locale = useLocale();
  const dispatch = useDispatch();

  const { data: accounts = [] } = useAccounts();
  const { data: { grouped: categoryGroups } = { grouped: [] } } =
    useCategories();
  const { data: allTerms = [] } = useDebtTerms();
  const setTerms = useSetDebtTermsMutation();
  const setOrder = useSetDebtOrderMutation();

  const [savedStrategy, setStrategy] = useSyncedPref('debt-payoff-strategy');
  const strategy = STRATEGIES.find(s => s === savedStrategy) ?? 'avalanche';
  const [savedPayment, setSavedPayment] = useSyncedPref(
    'debt-payoff-monthly-payment',
  );

  const [savedSort, setSort] = useLocalPref('ui.debtPayoffSort');
  const sort = toDebtSort(savedSort);

  // The date to look up utilization on
  const [checkDate, setCheckDate] = useState<string | null>(null);

  const openAccounts = accounts.filter(a => !a.closed);
  const balances = useAccountBalances(openAccounts.map(a => a.id));

  const termsByAccount = useMemo(
    () => new Map(allTerms.map(tm => [tm.account_id, tm])),
    [allTerms],
  );

  const thisMonth = monthUtils.currentMonth();
  const nextMonth = monthUtils.addMonths(thisMonth, 1);
  // The plan begins the month after it's first opened, and from that month on
  // with the current month
  const [savedFirstMonth, setFirstMonth] = useSyncedPref(
    'debt-payoff-first-month',
  );
  useEffect(() => {
    if (!savedFirstMonth) {
      setFirstMonth(nextMonth);
    }
  }, [savedFirstMonth, setFirstMonth, nextMonth]);
  const firstMonth = savedFirstMonth || nextMonth;
  const startMonth = firstMonth > thisMonth ? firstMonth : thisMonth;
  const includesThisMonth = startMonth === thisMonth;

  // Money into any account this month, to mark the payments that have been made
  const { data: inflows } = useQuery<{ account: string; amount: number }>(
    () =>
      q('transactions')
        .filter({ date: { $gte: monthUtils.firstDayOfMonth(thisMonth) } })
        .filter({ date: { $lte: monthUtils.lastDayOfMonth(thisMonth) } })
        .filter({ amount: { $gt: 0 }, starting_balance_flag: false })
        .select(['account', 'amount']),
    [thisMonth],
  );
  const paidThisMonth = paidByAccount(inflows ?? []);

  /** What an account owes today. */
  const owedNow = (accountId: string) =>
    Math.max(0, -(balances[accountId] ?? 0));
  /**
   * What the plan starts from. Once it includes this month, the payments
   * already made are added back, since the plan counts them itself.
   */
  function openingOwed(accountId: string) {
    const balance = balances[accountId];
    if (balance == null) {
      return 0;
    }
    const paid = includesThisMonth ? (paidThisMonth.get(accountId) ?? 0) : 0;
    return Math.max(0, paid - balance);
  }

  // Negative balance = money owed. A debt paid off this month stays listed
  // until the month ends.
  const owedAccounts = openAccounts
    .filter(
      a =>
        (balances[a.id] ?? 0) < 0 ||
        (termsByAccount.has(a.id) && openingOwed(a.id) > 0),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  // Colors follow the names, so a debt keeps its color in every strategy
  const colors = Object.fromEntries(
    owedAccounts.map((a, i) => [a.id, debtColor(i)]),
  );

  const isExcluded = (accountId: string) =>
    termsByAccount.get(accountId)?.excluded ?? false;

  function toDebt(account: (typeof owedAccounts)[number]): Debt {
    const tm = termsByAccount.get(account.id);
    return {
      id: account.id,
      name: account.name,
      balance: openingOwed(account.id),
      apr: tm?.apr ?? 0,
      minPayment: tm?.min_payment ?? 0,
      order: tm?.sort_order,
      promo: tm?.promo_end
        ? { apr: tm.promo_apr ?? 0, endsOn: tm.promo_end }
        : undefined,
    };
  }

  // Debts are listed in the order the strategy pays them
  const debts = sortByPriority(
    owedAccounts.filter(a => !isExcluded(a.id)).map(toDebt),
    strategy,
    startMonth,
  );
  const plannedAccounts = debts.flatMap(
    d => owedAccounts.find(a => a.id === d.id) ?? [],
  );
  const totalMinPayment = debts.reduce((sum, d) => sum + d.minPayment, 0);
  // The monthly payment stays the same when minimums change; whatever is left
  // after them is the extra
  const payment = savedPayment ? Number(savedPayment) : totalMinPayment;
  const extra = Math.max(0, payment - totalMinPayment);

  /** Zero, or exactly the minimums, goes back to following the minimums. */
  function savePayment(next: number) {
    setSavedPayment(next === 0 || next === totalMinPayment ? '' : String(next));
  }

  const plan = projectPayoff(debts, {
    strategy,
    extraPerMonth: extra,
    startMonth,
  });
  const baseline = projectPayoff(debts, {
    strategy,
    extraPerMonth: 0,
    startMonth,
  });

  // Every open account with a limit counts, paid off or left out of the plan
  const creditLines = openAccounts.flatMap(a => {
    const limit = termsByAccount.get(a.id)?.credit_limit;
    return limit
      ? [{ id: a.id, balance: Math.max(0, -(balances[a.id] ?? 0)), limit }]
      : [];
  });

  // Categories that payments can be budgeted in
  const paymentGroups = categoryGroups
    .filter(g => !g.is_income && !g.hidden && !isImportedHiddenGroup(g))
    .map(g => ({
      ...g,
      categories: (g.categories ?? []).filter(c => !c.hidden),
    }));
  const categories = paymentGroups.flatMap(g => g.categories);
  const categoryByAccount = new Map(
    owedAccounts.map(a => [
      a.id,
      paymentCategory(
        a.name,
        termsByAccount.get(a.id)?.category_id,
        categories,
      ),
    ]),
  );

  const linkedCategory = (accountId: string) =>
    categories.find(c => c.id === categoryByAccount.get(accountId));

  /** What the grid shows for an account in a column; null when it's blank. */
  function sortValue(
    account: (typeof owedAccounts)[number],
    column: DebtColumn,
  ): string | number | null {
    const tm = termsByAccount.get(account.id);
    const result = plan.debts.find(r => r.debtId === account.id);
    switch (column) {
      case 'account':
        return account.name;
      case 'category':
        return linkedCategory(account.id)?.name ?? null;
      case 'owed':
        return owedNow(account.id);
      case 'limit':
        return tm?.credit_limit ?? null;
      case 'used':
        return utilization(creditLines.filter(l => l.id === account.id));
      case 'apr':
        return tm?.apr ?? 0;
      case 'promoApr':
        return tm?.promo_apr ?? (tm?.promo_end ? 0 : null);
      case 'promoEnd':
        return tm?.promo_end ?? null;
      case 'minPayment':
        return tm?.min_payment ?? 0;
      case 'dueDate':
        return tm?.due_day == null
          ? null
          : nextDueDate(tm.due_day, monthUtils.currentDay());
      case 'monthlyInterest':
        return result && plan.months.length
          ? interestIn(account.id, plan.months[0])
          : null;
      case 'paidOff':
        return result?.paidOffMonth ?? null;
      case 'interest':
        return result?.totalInterest ?? null;
      default:
        return column satisfies never;
    }
  }

  const usedNow = utilization(creditLines);
  const usedByMonth = projectUtilization(creditLines, plan);
  const totalLimit = plannedAccounts.reduce(
    (sum, a) => sum + (termsByAccount.get(a.id)?.credit_limit ?? 0),
    0,
  );

  function interestIn(debtId: string, row: (typeof plan.months)[number]) {
    return row.payments.find(p => p.debtId === debtId)?.interest ?? 0;
  }

  // Debts left out of the plan stay listed below it, so they can be put back
  const sorted = (list: typeof owedAccounts) =>
    sort
      ? sortRows(list, a => sortValue(a, sort.column), sort.descending)
      : list;
  const rows = [
    ...sorted(plannedAccounts),
    ...sorted(owedAccounts.filter(a => isExcluded(a.id))),
  ];
  const nextInterest = plan.months.length
    ? debts.reduce((sum, d) => sum + interestIn(d.id, plan.months[0]), 0)
    : 0;

  const missingMin = debts.filter(d => d.minPayment <= 0);
  const missingPromoEnd = owedAccounts.filter(a => {
    const tm = termsByAccount.get(a.id);
    return tm?.promo_apr != null && !tm.promo_end;
  });
  const totalOwed = debts.reduce((sum, d) => sum + owedNow(d.id), 0);
  const prettyMonth = (m: string | null) =>
    m ? monthUtils.format(m, 'MMMM yyyy', locale) : '—';

  function saveTerms(
    accountId: string,
    patch: Partial<Omit<DebtTermsEntity, 'id' | 'account_id' | 'sort_order'>>,
  ) {
    const current = termsByAccount.get(accountId);
    setTerms.mutate({
      account_id: accountId,
      apr: current?.apr ?? 0,
      min_payment: current?.min_payment ?? 0,
      due_day: current?.due_day ?? null,
      excluded: current?.excluded ?? false,
      promo_apr: current?.promo_apr ?? null,
      promo_end: current?.promo_end ?? null,
      credit_limit: current?.credit_limit ?? null,
      category_id: current?.category_id ?? null,
      ...patch,
    });
  }

  /** Set the month's budgeted amounts to what the schedule pays that month. */
  async function updateBudget(row: (typeof plan.months)[number]) {
    const { amounts, unlinked } = paymentBudgets(
      row.payments,
      categoryByAccount,
    );
    const month = prettyMonth(row.month);
    const missing = debts
      .filter(d => unlinked.includes(d.id))
      .map(d => d.name)
      .join(', ');
    if (amounts.length > 0) {
      await send('budget/set-amounts', { month: row.month, amounts });
    }
    const updated =
      amounts.length > 0 ? t('{{month}} budget updated.', { month }) : '';
    const skipped = missing
      ? t('Not budgeted, no budget category chosen: {{names}}.', {
          names: missing,
        })
      : '';
    dispatch(
      addNotification({
        notification: {
          type: missing ? 'warning' : 'message',
          message: [updated, skipped].filter(Boolean).join(' '),
        },
      }),
    );
  }

  function move(accountId: string, delta: -1 | 1) {
    const ids = plannedAccounts.map(a => a.id);
    const i = ids.indexOf(accountId);
    const j = i + delta;
    if (j < 0 || j >= ids.length) {
      return;
    }
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setOrder.mutate({ account_ids: ids });
  }

  const chartData: DebtPayoffPoint[] = [
    {
      month: t('Now'),
      ...Object.fromEntries(debts.map(d => [d.id, owedNow(d.id)])),
    },
    ...plan.months.map(m => ({
      month: monthUtils.format(m.month, 'MMM yyyy', locale),
      ...Object.fromEntries(debts.map(d => [d.id, m.balances[d.id] ?? 0])),
    })),
  ];

  const money = (v: number) => format(v, 'financial');
  // This month's payments that are complete, by debt id
  const madePayments = new Map(
    debts.flatMap(d => {
      const paid = paidThisMonth.get(d.id) ?? 0;
      const isMade = isMonthPaid({
        paid,
        minPayment: d.minPayment,
        balance: balances[d.id] ?? 0,
      });
      return isMade ? [[d.id, paid] as const] : [];
    }),
  );
  const sortProps = {
    sort,
    onSort: (column: DebtColumn) => setSort(nextSort(sort, column)),
  };
  const ratingLabels: Record<UtilizationRating, string> = {
    good: t('Good'),
    fair: t('Fair'),
    high: t('High'),
  };
  /** When utilization first gets down to `mark` percent. */
  function reaches(mark: number) {
    if (usedNow != null && usedNow <= mark) {
      return t('Now');
    }
    return prettyMonth(usedByMonth.find(u => u.percent <= mark)?.month ?? null);
  }
  const today = monthUtils.currentDay();
  const isPastDate = checkDate != null && checkDate < today;
  const checkLines =
    checkDate != null && !isPastDate
      ? linesOn(creditLines, plan, checkDate)
      : null;
  const usedOnDate = checkLines && utilization(checkLines);
  function dateLabel() {
    const month = checkDate?.slice(0, 7);
    return month && !isPastDate && month >= startMonth
      ? t('After {{month}} payments', { month: prettyMonth(month) })
      : t('On that date');
  }
  const saved = baseline.totalInterest - plan.totalInterest;
  const monthsSaved =
    baseline.monthsToDebtFree != null && plan.monthsToDebtFree != null
      ? baseline.monthsToDebtFree - plan.monthsToDebtFree
      : 0;

  return (
    <Page
      header={
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            marginRight: 20,
          }}
        >
          <PageHeader title={t('Debt Payoff')} />
          <ReportTabs current="/reports/debt-payoff" />
        </View>
      }
      padding={20}
    >
      {owedAccounts.length === 0 ? (
        <Text style={{ color: theme.pageTextSubdued }}>
          <Trans>
            No debts found. Accounts with a negative balance (credit cards,
            loans) appear here automatically.
          </Trans>
        </Text>
      ) : (
        <View style={{ gap: 20, flexShrink: 0 }}>
          <View
            style={{
              flexDirection: 'row',
              gap: 20,
              alignItems: 'flex-end',
              flexWrap: 'wrap',
            }}
          >
            <View style={{ gap: 4 }}>
              <Text>
                <Trans>Strategy</Trans>
              </Text>
              <Select<DebtStrategy>
                value={strategy}
                onChange={value => {
                  setStrategy(value);
                  // Show the new strategy's order
                  setSort(null);
                }}
                options={[
                  ['avalanche', t('Avalanche (highest APR first)')],
                  ['snowball', t('Snowball (smallest balance first)')],
                  ['highest-payment', t('Highest monthly payment first')],
                  ['custom', t('Custom order')],
                ]}
              />
            </View>
            <View style={{ gap: 4 }}>
              <Text>
                <Trans>Monthly payment</Trans>
              </Text>
              <AmountInput
                value={payment}
                // Leaving the field reports the amount already shown
                onUpdate={v => {
                  if (Math.abs(v) !== payment) {
                    savePayment(Math.abs(v));
                  }
                }}
                zeroSign="+"
                style={{ width: 120 }}
              />
            </View>
            <View style={{ gap: 4 }}>
              <Text>
                <Trans>Extra per month</Trans>
              </Text>
              <AmountInput
                value={extra}
                onUpdate={v => {
                  const next = Math.max(0, v);
                  if (next !== extra) {
                    savePayment(next === 0 ? 0 : totalMinPayment + next);
                  }
                }}
                zeroSign="+"
                style={{ width: 120 }}
              />
            </View>
          </View>

          {payment < totalMinPayment && (
            <Text style={{ color: theme.errorText }}>
              {t(
                'The monthly payment is less than the minimum payments ({{amount}}), so the minimums are used.',
                { amount: money(totalMinPayment) },
              )}
            </Text>
          )}

          {missingMin.length > 0 && (
            <Text style={{ color: theme.errorText }}>
              <Trans>
                Enter a minimum payment for every debt below, otherwise the
                projection can&apos;t reduce it.
              </Trans>
            </Text>
          )}

          {missingPromoEnd.length > 0 && (
            <Text style={{ color: theme.errorText }}>
              <Trans>
                Enter an end date for each promo rate below, otherwise it
                isn&apos;t used.
              </Trans>
            </Text>
          )}

          <View style={{ flexDirection: 'row', gap: 30, flexWrap: 'wrap' }}>
            <Stat
              label={t('Debt-free')}
              value={
                plan.neverPaysOff
                  ? t('Never at these payments')
                  : prettyMonth(plan.debtFreeMonth)
              }
            />
            <Stat
              label={t('Total interest')}
              value={money(plan.totalInterest)}
            />
            <Stat
              label={t('Months')}
              value={
                plan.monthsToDebtFree == null || debts.length === 0
                  ? '—'
                  : String(plan.monthsToDebtFree)
              }
            />
            {extra > 0 && saved > 0 && (
              <Stat
                label={t('Saved by paying extra')}
                value={t('{{amount}} and {{months}} months', {
                  amount: money(saved),
                  months: monthsSaved,
                })}
              />
            )}
          </View>

          {usedNow != null && (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 30, flexWrap: 'wrap' }}>
                <Stat
                  label={t('Credit utilization')}
                  value={t('{{percent}} · {{rating}}', {
                    percent: formatPercent(usedNow),
                    rating: ratingLabels[rateUtilization(usedNow)],
                  })}
                  color={ratingColors[rateUtilization(usedNow)]}
                />
                <Stat
                  label={t('{{percent}} or less', {
                    percent: formatPercent(FAIR_UTILIZATION),
                  })}
                  value={reaches(FAIR_UTILIZATION)}
                />
                <Stat
                  label={t('{{percent}} or less', {
                    percent: formatPercent(GOOD_UTILIZATION),
                  })}
                  value={reaches(GOOD_UTILIZATION)}
                />
                <View style={{ gap: 4 }}>
                  <Text style={{ color: theme.pageText, fontWeight: 500 }}>
                    <Trans>Check a date</Trans>
                  </Text>
                  <View style={{ width: 120 }}>
                    <OptionalDateInput
                      label={t('Date to check utilization')}
                      date={checkDate}
                      onUpdate={setCheckDate}
                    />
                  </View>
                </View>
                {checkDate != null && (
                  <Stat
                    label={dateLabel()}
                    value={
                      usedOnDate == null
                        ? '—'
                        : t('{{percent}} · {{rating}}', {
                            percent: formatPercent(usedOnDate),
                            rating: ratingLabels[rateUtilization(usedOnDate)],
                          })
                    }
                    color={
                      usedOnDate == null
                        ? undefined
                        : ratingColors[rateUtilization(usedOnDate)]
                    }
                    detail={
                      checkLines
                        ? t('{{owed}} of {{limit}} used', {
                            owed: money(
                              checkLines.reduce((s, l) => s + l.balance, 0),
                            ),
                            limit: money(
                              checkLines.reduce((s, l) => s + l.limit, 0),
                            ),
                          })
                        : t('Pick today or a later date')
                    }
                  />
                )}
              </View>
              <Text style={{ color: theme.pageTextSubdued }}>
                <Trans>
                  Utilization has a large effect on credit scores: above 30%
                  tends to lower them, and 10% or less is best. These are common
                  guidelines, and the dates assume no new charges.
                </Trans>
              </Text>
            </View>
          )}

          <View
            style={{
              // Only as wide as its columns
              alignSelf: 'flex-start',
              maxWidth: '100%',
              overflowX: 'auto',
              border: `1px solid ${theme.tableBorder}`,
              backgroundColor: theme.tableBackground,
              color: theme.tableText,
              borderRadius: 4,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                backgroundColor: theme.tableHeaderBackground,
                color: theme.tableHeaderText,
                fontWeight: 600,
              }}
            >
              <DebtSortHeader
                {...sortProps}
                column="account"
                style={accountCell}
              >
                <Trans>Account</Trans>
              </DebtSortHeader>
              <DebtSortHeader
                {...sortProps}
                column="category"
                style={categoryCell}
              >
                <Trans>Budget category</Trans>
              </DebtSortHeader>
              <DebtSortHeader {...sortProps} column="owed" style={amountCell}>
                <Trans>Owed</Trans>
              </DebtSortHeader>
              <DebtSortHeader
                {...sortProps}
                column="limit"
                style={amountFieldCell}
              >
                <Trans>Limit</Trans>
              </DebtSortHeader>
              <DebtSortHeader {...sortProps} column="used" style={usedCell}>
                <Trans>Used</Trans>
              </DebtSortHeader>
              <DebtSortHeader {...sortProps} column="apr" style={rateCell}>
                <Trans>APR %</Trans>
              </DebtSortHeader>
              <DebtSortHeader
                {...sortProps}
                column="promoApr"
                style={promoCell}
              >
                <Trans>Promo %</Trans>
              </DebtSortHeader>
              <DebtSortHeader {...sortProps} column="promoEnd" style={dateCell}>
                <Trans>Promo ends</Trans>
              </DebtSortHeader>
              <DebtSortHeader
                {...sortProps}
                column="minPayment"
                style={amountFieldCell}
              >
                <Trans>Min payment</Trans>
              </DebtSortHeader>
              <DebtSortHeader {...sortProps} column="dueDate" style={dateCell}>
                <Trans>Due date</Trans>
              </DebtSortHeader>
              <DebtSortHeader
                {...sortProps}
                column="monthlyInterest"
                style={monthlyInterestCell}
              >
                <Trans>Monthly interest</Trans>
              </DebtSortHeader>
              <DebtSortHeader {...sortProps} column="paidOff" style={dateCell}>
                <Trans>Paid off</Trans>
              </DebtSortHeader>
              <DebtSortHeader
                {...sortProps}
                column="interest"
                style={amountCell}
              >
                <Trans>Interest</Trans>
              </DebtSortHeader>
              {strategy === 'custom' && (
                <Text style={orderCell}>
                  <Trans>Order</Trans>
                </Text>
              )}
            </View>
            {rows.map(a => {
              const tm = termsByAccount.get(a.id);
              const excluded = isExcluded(a.id);
              const debt = debts.find(d => d.id === a.id);
              const res = plan.debts.find(r => r.debtId === a.id);
              const i = plannedAccounts.indexOf(a);
              const used = utilization(creditLines.filter(l => l.id === a.id));
              const category = linkedCategory(a.id);

              // Interest next month and, during a promo, once it has ended
              const first = plan.months[0];
              const interest = debt && first ? interestIn(a.id, first) : null;
              const regularMonth =
                debt?.promo && firstRegularMonth(debt.promo.endsOn);
              const regularRow =
                regularMonth && regularMonth > startMonth
                  ? plan.months.find(m => m.month >= regularMonth)
                  : undefined;
              const laterInterest = regularRow
                ? interestIn(a.id, regularRow)
                : null;
              const isUncovered = (value: number | null) =>
                value != null && value > 0 && value >= (debt?.minPayment ?? 0);

              return (
                <View
                  key={a.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    borderTop: `1px solid ${theme.tableBorder}`,
                    color: excluded ? theme.tableTextInactive : undefined,
                    ':hover': {
                      backgroundColor: theme.tableRowBackgroundHover,
                    },
                  }}
                >
                  <View
                    style={{
                      ...accountCell,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <Checkbox
                      checked={!excluded}
                      onChange={e =>
                        saveTerms(a.id, { excluded: !e.target.checked })
                      }
                      aria-label={t('Include {{accountName}} in the plan', {
                        accountName: a.name,
                      })}
                      title={t('Include in the payoff plan')}
                      style={{ marginRight: 0 }}
                    />
                    <View
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        flexShrink: 0,
                        backgroundColor: excluded
                          ? 'transparent'
                          : colors[a.id],
                      }}
                    />
                    <Text style={{ fontWeight: 500 }}>{a.name}</Text>
                  </View>
                  <View style={categoryCell}>
                    <CategoryAutocomplete
                      // The field's text is only set when it's created
                      key={`${category?.id}:${category?.name}`}
                      categoryGroups={paymentGroups}
                      value={category?.id ?? null}
                      showBalances={false}
                      inputProps={{
                        'aria-label': t('Budget category for {{accountName}}', {
                          accountName: a.name,
                        }),
                        placeholder: t('None'),
                        style: fieldStyle,
                      }}
                      onSelect={(id: string | null) => {
                        // Leaving the field reports the category already shown
                        if ((id ?? null) !== (category?.id ?? null)) {
                          saveTerms(a.id, { category_id: id ?? '' });
                        }
                      }}
                    />
                  </View>
                  <Text style={amountCell}>
                    <PrivacyFilter>{money(owedNow(a.id))}</PrivacyFilter>
                  </Text>
                  <View style={amountFieldCell}>
                    <AmountInput
                      value={tm?.credit_limit ?? 0}
                      zeroSign="+"
                      inputStyle={fieldStyle}
                      // Zero means the account has no limit, like a loan
                      onUpdate={v => {
                        const next = Math.max(0, v) || null;
                        if (next !== (tm?.credit_limit ?? null)) {
                          saveTerms(a.id, { credit_limit: next });
                        }
                      }}
                    />
                  </View>
                  <Text
                    style={{
                      ...usedCell,
                      ...(used != null && {
                        color: ratingColors[rateUtilization(used)],
                        fontWeight: 700,
                      }),
                    }}
                    title={
                      used == null
                        ? undefined
                        : ratingLabels[rateUtilization(used)]
                    }
                  >
                    {used == null ? '—' : formatPercent(used)}
                  </Text>
                  <View style={rateCell}>
                    <TermInput
                      label={t('APR for {{accountName}}', {
                        accountName: a.name,
                      })}
                      value={tm ? String(tm.apr) : ''}
                      placeholder="0"
                      onUpdate={v => saveTerms(a.id, { apr: toRate(v) ?? 0 })}
                    />
                  </View>
                  <View style={promoCell}>
                    <TermInput
                      label={t('Promo rate for {{accountName}}', {
                        accountName: a.name,
                      })}
                      value={tm?.promo_apr != null ? String(tm.promo_apr) : ''}
                      placeholder={tm?.promo_end ? '0' : '—'}
                      onUpdate={v => saveTerms(a.id, { promo_apr: toRate(v) })}
                    />
                  </View>
                  <View style={dateCell}>
                    <OptionalDateInput
                      label={t('Promo end date for {{accountName}}', {
                        accountName: a.name,
                      })}
                      inputStyle={fieldStyle}
                      date={tm?.promo_end ?? null}
                      onUpdate={promoEnd =>
                        saveTerms(a.id, { promo_end: promoEnd })
                      }
                    />
                  </View>
                  <View style={amountFieldCell}>
                    <AmountInput
                      value={tm?.min_payment ?? 0}
                      zeroSign="+"
                      inputStyle={fieldStyle}
                      onUpdate={v =>
                        saveTerms(a.id, { min_payment: Math.max(0, v) })
                      }
                    />
                  </View>
                  <View style={dateCell}>
                    <DueDateInput
                      accountName={a.name}
                      inputStyle={fieldStyle}
                      dueDay={tm?.due_day ?? null}
                      onUpdate={dueDay => saveTerms(a.id, { due_day: dueDay })}
                    />
                  </View>
                  <View
                    style={{
                      ...monthlyInterestCell,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      gap: 4,
                    }}
                  >
                    {interest == null ? (
                      <Text>—</Text>
                    ) : (
                      <Text
                        style={
                          isUncovered(interest)
                            ? { color: theme.errorText, fontWeight: 700 }
                            : undefined
                        }
                        title={
                          isUncovered(interest)
                            ? t("The minimum payment doesn't cover this")
                            : undefined
                        }
                      >
                        <PrivacyFilter>{money(interest)}</PrivacyFilter>
                      </Text>
                    )}
                    {laterInterest != null && (
                      <Text
                        style={
                          isUncovered(laterInterest)
                            ? { color: theme.errorText, fontWeight: 700 }
                            : undefined
                        }
                        title={
                          isUncovered(laterInterest)
                            ? t(
                                "After the promo ends, the minimum payment won't cover this",
                              )
                            : t('After the promo ends')
                        }
                      >
                        → <PrivacyFilter>{money(laterInterest)}</PrivacyFilter>
                      </Text>
                    )}
                  </View>
                  <Text style={dateCell}>
                    {prettyMonth(res?.paidOffMonth ?? null)}
                  </Text>
                  <Text style={amountCell}>
                    {res ? (
                      <PrivacyFilter>{money(res.totalInterest)}</PrivacyFilter>
                    ) : (
                      '—'
                    )}
                  </Text>
                  {strategy === 'custom' && (
                    <View
                      style={{ ...orderCell, flexDirection: 'row', gap: 4 }}
                      title={
                        sort
                          ? t('Clear the column sort to change the order')
                          : undefined
                      }
                    >
                      {!excluded && (
                        <>
                          <Button
                            style={fieldStyle}
                            isDisabled={!tm || sort != null || i === 0}
                            onPress={() => move(a.id, -1)}
                            aria-label={t('Move up')}
                          >
                            ▲
                          </Button>
                          <Button
                            style={fieldStyle}
                            isDisabled={
                              !tm ||
                              sort != null ||
                              i === plannedAccounts.length - 1
                            }
                            onPress={() => move(a.id, 1)}
                            aria-label={t('Move down')}
                          >
                            ▼
                          </Button>
                        </>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
            <View
              style={{
                flexDirection: 'row',
                borderTop: `2px solid ${theme.tableBorder}`,
                backgroundColor: theme.tableHeaderBackground,
                color: theme.tableHeaderText,
                fontWeight: 700,
              }}
            >
              <Text style={accountCell}>
                {rows.length > plannedAccounts.length ? (
                  <Trans>Total in plan</Trans>
                ) : (
                  <Trans>Total</Trans>
                )}
              </Text>
              <Text style={categoryCell} />
              <Text style={amountCell}>
                <PrivacyFilter>{money(totalOwed)}</PrivacyFilter>
              </Text>
              <Text style={amountFieldCell}>
                <PrivacyFilter>{money(totalLimit)}</PrivacyFilter>
              </Text>
              <Text style={usedCell} />
              <Text style={rateCell} />
              <Text style={promoCell} />
              <Text style={dateCell} />
              <Text style={amountFieldCell}>
                <PrivacyFilter>{money(totalMinPayment)}</PrivacyFilter>
              </Text>
              <Text style={dateCell} />
              <Text style={monthlyInterestCell}>
                <PrivacyFilter>{money(nextInterest)}</PrivacyFilter>
              </Text>
              <Text style={dateCell} />
              <Text style={amountCell}>
                <PrivacyFilter>{money(plan.totalInterest)}</PrivacyFilter>
              </Text>
              {strategy === 'custom' && <Text style={orderCell} />}
            </View>
          </View>

          {!plan.neverPaysOff && (
            <DebtPayoffSchedule
              debts={debts}
              plan={plan}
              colors={colors}
              utilization={usedNow == null ? undefined : usedByMonth}
              paidMonth={{ month: thisMonth, amounts: madePayments }}
              onUpdateBudget={row => void updateBudget(row)}
            />
          )}

          {!plan.neverPaysOff && debts.length > 0 && (
            <View
              style={{
                backgroundColor: theme.tableBackground,
                border: `1px solid ${theme.tableBorder}`,
                borderRadius: 4,
                padding: 12,
              }}
            >
              <DebtPayoffGraph
                series={debts.map(d => ({
                  id: d.id,
                  name: d.name,
                  color: colors[d.id],
                }))}
                data={chartData}
              />
            </View>
          )}
        </View>
      )}
    </Page>
  );
}

/** A typed interest rate, or null for a blank or invalid one. */
function toRate(text: string): number | null {
  const rate = parseFloat(text);
  return Number.isFinite(rate) && rate >= 0 ? rate : null;
}

/** Text field that keeps what you type until saved, then follows saved changes. */
function TermInput({
  label,
  value,
  placeholder,
  onUpdate,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onUpdate: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setText(value);
  }
  return (
    <Input
      aria-label={label}
      style={fieldStyle}
      value={text}
      placeholder={placeholder}
      onChangeValue={setText}
      onUpdate={onUpdate}
    />
  );
}

function Stat({
  label,
  value,
  color = theme.pageText,
  detail,
}: {
  label: string;
  value: string;
  color?: string;
  /** Smaller line under the value */
  detail?: string;
}) {
  return (
    <View>
      <Text style={{ color: theme.pageText, fontWeight: 500 }}>{label}</Text>
      <Text style={{ fontSize: 22, fontWeight: 700, color }}>
        <PrivacyFilter>{value}</PrivacyFilter>
      </Text>
      {detail && (
        <Text style={{ color: theme.pageTextSubdued }}>
          <PrivacyFilter>{detail}</PrivacyFilter>
        </Text>
      )}
    </View>
  );
}
