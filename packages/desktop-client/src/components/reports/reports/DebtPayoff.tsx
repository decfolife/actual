import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { Input } from '@actual-app/components/input';
import { Select } from '@actual-app/components/select';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import {
  projectPayoff,
  sortByPriority,
} from '@actual-app/core/shared/debt-payoff';
import type { Debt, DebtStrategy } from '@actual-app/core/shared/debt-payoff';
import * as monthUtils from '@actual-app/core/shared/months';
import type { DebtTermsEntity } from '@actual-app/core/types/models';

import { Page, PageHeader } from '#components/Page';
import { PrivacyFilter } from '#components/PrivacyFilter';
import {
  debtColor,
  DebtPayoffGraph,
} from '#components/reports/graphs/DebtPayoffGraph';
import type { DebtPayoffPoint } from '#components/reports/graphs/DebtPayoffGraph';
import { DebtPayoffSchedule } from '#components/reports/reports/DebtPayoffSchedule';
import { DueDateInput } from '#components/reports/reports/DueDateInput';
import { AmountInput } from '#components/util/AmountInput';
import { useSetDebtOrderMutation, useSetDebtTermsMutation } from '#debt-terms';
import { useAccountBalances } from '#hooks/useAccountBalances';
import { useAccounts } from '#hooks/useAccounts';
import { useDebtTerms } from '#hooks/useDebtTerms';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';

const cell = {
  padding: '2px 6px',
  width: 120,
  flexShrink: 0,
  justifyContent: 'center',
} as const;

const accountCell = { ...cell, width: 230 } as const;

// Slim fields so that rows stay as short as plain text rows
const fieldStyle = { padding: '1px 5px' } as const;

export function DebtPayoff() {
  const { t } = useTranslation();
  const format = useFormat();
  const locale = useLocale();

  const { data: accounts = [] } = useAccounts();
  const { data: allTerms = [] } = useDebtTerms();
  const setTerms = useSetDebtTermsMutation();
  const setOrder = useSetDebtOrderMutation();

  const [strategy, setStrategy] = useState<DebtStrategy>('avalanche');
  const [extra, setExtra] = useState(0);

  const openAccounts = accounts.filter(a => !a.closed);
  const balances = useAccountBalances(openAccounts.map(a => a.id));

  const termsByAccount = useMemo(
    () => new Map(allTerms.map(tm => [tm.account_id, tm])),
    [allTerms],
  );

  // Negative balance = money owed.
  const owedAccounts = openAccounts
    .filter(a => (balances[a.id] ?? 0) < 0)
    .sort((a, b) => a.name.localeCompare(b.name));
  // Colors follow the names, so a debt keeps its color in every strategy
  const colors = Object.fromEntries(
    owedAccounts.map((a, i) => [a.id, debtColor(i)]),
  );

  // Rows and columns are listed in the order the strategy pays them
  const debts: Debt[] = sortByPriority(
    owedAccounts.map(a => {
      const tm = termsByAccount.get(a.id);
      return {
        id: a.id,
        name: a.name,
        balance: -(balances[a.id] ?? 0),
        apr: tm?.apr ?? 0,
        minPayment: tm?.min_payment ?? 0,
        order: tm?.sort_order,
      };
    }),
    strategy,
  );
  const debtAccounts = debts.flatMap(
    d => owedAccounts.find(a => a.id === d.id) ?? [],
  );

  const startMonth = monthUtils.addMonths(monthUtils.currentMonth(), 1);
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

  const missingMin = debts.filter(d => d.minPayment <= 0);
  const totalOwed = debts.reduce((sum, d) => sum + d.balance, 0);
  const totalMinPayment = debts.reduce((sum, d) => sum + d.minPayment, 0);
  const prettyMonth = (m: string | null) =>
    m ? monthUtils.format(m, 'MMMM yyyy', locale) : '—';

  function saveTerms(
    accountId: string,
    patch: Partial<Pick<DebtTermsEntity, 'apr' | 'min_payment' | 'due_day'>>,
  ) {
    const current = termsByAccount.get(accountId);
    setTerms.mutate({
      account_id: accountId,
      apr: current?.apr ?? 0,
      min_payment: current?.min_payment ?? 0,
      due_day: current?.due_day ?? null,
      ...patch,
    });
  }

  function move(accountId: string, delta: -1 | 1) {
    const ids = debtAccounts.map(a => a.id);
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
      ...Object.fromEntries(debts.map(d => [d.id, d.balance])),
    },
    ...plan.months.map(m => ({
      month: monthUtils.format(m.month, 'MMM yyyy', locale),
      ...Object.fromEntries(debts.map(d => [d.id, m.balances[d.id] ?? 0])),
    })),
  ];

  const money = (v: number) => format(v, 'financial');
  const saved = baseline.totalInterest - plan.totalInterest;
  const monthsSaved =
    baseline.monthsToDebtFree != null && plan.monthsToDebtFree != null
      ? baseline.monthsToDebtFree - plan.monthsToDebtFree
      : 0;

  return (
    <Page header={<PageHeader title={t('Debt Payoff')} />} padding={20}>
      {debts.length === 0 ? (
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
                onChange={setStrategy}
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
                <Trans>Extra per month</Trans>
              </Text>
              <AmountInput
                value={extra}
                onUpdate={setExtra}
                zeroSign="+"
                style={{ width: 120 }}
              />
            </View>
          </View>

          {missingMin.length > 0 && (
            <Text style={{ color: theme.errorText }}>
              <Trans>
                Enter a minimum payment for every debt below, otherwise the
                projection can&apos;t reduce it.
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
                plan.monthsToDebtFree == null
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
              <Text style={accountCell}>
                <Trans>Account</Trans>
              </Text>
              <Text style={cell}>
                <Trans>Owed</Trans>
              </Text>
              <Text style={cell}>
                <Trans>APR %</Trans>
              </Text>
              <Text style={cell}>
                <Trans>Min payment</Trans>
              </Text>
              <Text style={cell}>
                <Trans>Due date</Trans>
              </Text>
              <Text style={cell}>
                <Trans>Paid off</Trans>
              </Text>
              <Text style={cell}>
                <Trans>Interest</Trans>
              </Text>
              {strategy === 'custom' && (
                <Text style={cell}>
                  <Trans>Order</Trans>
                </Text>
              )}
            </View>
            {debtAccounts.map((a, i) => {
              const tm = termsByAccount.get(a.id);
              const res = plan.debts.find(r => r.debtId === a.id);
              return (
                <View
                  key={a.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    borderTop: `1px solid ${theme.tableBorder}`,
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
                    <View
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 3,
                        flexShrink: 0,
                        backgroundColor: colors[a.id],
                      }}
                    />
                    <Text style={{ fontWeight: 500 }}>{a.name}</Text>
                  </View>
                  <Text style={cell}>
                    <PrivacyFilter>
                      {money(-(balances[a.id] ?? 0))}
                    </PrivacyFilter>
                  </Text>
                  <View style={cell}>
                    <TermInput
                      value={tm ? String(tm.apr) : ''}
                      placeholder="0"
                      onUpdate={v => {
                        const n = parseFloat(v);
                        saveTerms(a.id, {
                          apr: Number.isFinite(n) && n >= 0 ? n : 0,
                        });
                      }}
                    />
                  </View>
                  <View style={cell}>
                    <AmountInput
                      value={tm?.min_payment ?? 0}
                      zeroSign="+"
                      inputStyle={fieldStyle}
                      onUpdate={v =>
                        saveTerms(a.id, { min_payment: Math.max(0, v) })
                      }
                    />
                  </View>
                  <View style={cell}>
                    <DueDateInput
                      accountName={a.name}
                      inputStyle={fieldStyle}
                      dueDay={tm?.due_day ?? null}
                      onUpdate={dueDay => saveTerms(a.id, { due_day: dueDay })}
                    />
                  </View>
                  <Text style={cell}>
                    {prettyMonth(res?.paidOffMonth ?? null)}
                  </Text>
                  <Text style={cell}>
                    <PrivacyFilter>
                      {money(res?.totalInterest ?? 0)}
                    </PrivacyFilter>
                  </Text>
                  {strategy === 'custom' && (
                    <View style={{ ...cell, flexDirection: 'row', gap: 4 }}>
                      <Button
                        style={fieldStyle}
                        isDisabled={!tm || i === 0}
                        onPress={() => move(a.id, -1)}
                        aria-label={t('Move up')}
                      >
                        ▲
                      </Button>
                      <Button
                        style={fieldStyle}
                        isDisabled={!tm || i === debtAccounts.length - 1}
                        onPress={() => move(a.id, 1)}
                        aria-label={t('Move down')}
                      >
                        ▼
                      </Button>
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
                <Trans>Total</Trans>
              </Text>
              <Text style={cell}>
                <PrivacyFilter>{money(totalOwed)}</PrivacyFilter>
              </Text>
              <Text style={cell} />
              <Text style={cell}>
                <PrivacyFilter>{money(totalMinPayment)}</PrivacyFilter>
              </Text>
              <Text style={cell} />
              <Text style={cell} />
              <Text style={cell}>
                <PrivacyFilter>{money(plan.totalInterest)}</PrivacyFilter>
              </Text>
              {strategy === 'custom' && <Text style={cell} />}
            </View>
          </View>

          {!plan.neverPaysOff && (
            <DebtPayoffSchedule debts={debts} plan={plan} colors={colors} />
          )}

          {!plan.neverPaysOff && (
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

/** Text field that keeps what you type until saved, then follows saved changes. */
function TermInput({
  value,
  placeholder,
  onUpdate,
}: {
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
      style={fieldStyle}
      value={text}
      placeholder={placeholder}
      onChangeValue={setText}
      onUpdate={onUpdate}
    />
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <Text style={{ color: theme.pageText, fontWeight: 500 }}>{label}</Text>
      <Text style={{ fontSize: 22, fontWeight: 700, color: theme.pageText }}>
        <PrivacyFilter>{value}</PrivacyFilter>
      </Text>
    </View>
  );
}
