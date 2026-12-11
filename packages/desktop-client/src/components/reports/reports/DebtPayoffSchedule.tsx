import { Trans, useTranslation } from 'react-i18next';

import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { Debt, PayoffPlan } from '@actual-app/core/shared/debt-payoff';
import * as monthUtils from '@actual-app/core/shared/months';
import { css } from '@emotion/css';

import { PrivacyFilter } from '#components/PrivacyFilter';
import { DebtScheduleRow } from '#components/reports/reports/DebtScheduleRow';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { usePrivacyMode } from '#hooks/usePrivacyMode';

type DebtPayoffScheduleProps = {
  debts: Debt[];
  plan: PayoffPlan;
  /** Swatch color by debt id */
  colors: Record<string, string>;
  /** Credit utilization at the end of each month, if any limit is known */
  utilization?: Array<{ month: string; percent: number }>;
  /** The payments already made in a month: amount paid by debt id */
  paidMonth: { month: string; amounts: Map<string, number> };
  /** Budget a month's payments */
  onUpdateBudget: (month: PayoffPlan['months'][number]) => void;
};

const cellStyle = {
  padding: '2px 6px',
  textAlign: 'right',
  whiteSpace: 'nowrap',
  borderBottom: `1px solid ${theme.tableBorder}`,
  borderRight: `1px solid ${theme.tableBorder}`,
} as const;

const rowClassName = css({
  backgroundColor: theme.tableBackground,
  ':hover': { backgroundColor: theme.tableRowBackgroundHover },
});

const headStyle = {
  ...cellStyle,
  position: 'sticky',
  top: 0,
  zIndex: 2,
  backgroundColor: theme.tableHeaderBackground,
  color: theme.tableHeaderText,
  fontWeight: 700,
  // Names wrap so that every account fits across the page.
  whiteSpace: 'normal',
  verticalAlign: 'bottom',
} as const;

/**
 * Month-by-month payments per debt. A bold, tinted cell is where the extra
 * (snowball) money went; * marks the payment that clears the debt. A payment
 * that has been made is struck through. Right-click a row to budget it.
 */
export function DebtPayoffSchedule({
  debts,
  plan,
  colors,
  utilization,
  paidMonth,
  onUpdateBudget,
}: DebtPayoffScheduleProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const locale = useLocale();
  const privacyMode = usePrivacyMode();
  const money = (v: number) => format(v, 'financial');

  if (plan.months.length === 0) {
    return null;
  }

  // Interest charged from the first month through each month
  const interestToDate: number[] = [];
  plan.months.reduce((sum, m) => {
    interestToDate.push(sum + m.totalInterest);
    return sum + m.totalInterest;
  }, 0);

  return (
    <View
      style={{
        // Only as wide as the table. Every month is listed and the page
        // scrolls, with the header row staying at the top.
        alignSelf: 'flex-start',
        backgroundColor: theme.tableBackground,
        border: `1px solid ${theme.tableBorder}`,
        borderRadius: 4,
      }}
    >
      <table
        style={{
          borderCollapse: 'separate',
          borderSpacing: 0,
          color: theme.tableText,
          fontSize: 14,
        }}
      >
        <thead>
          <tr>
            <th style={{ ...headStyle, textAlign: 'center' }}>#</th>
            <th style={{ ...headStyle, textAlign: 'left' }}>
              <Trans>Month</Trans>
            </th>
            {debts.map(d => (
              <th key={d.id} style={headStyle}>
                <span
                  style={{
                    display: 'inline-block',
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    marginRight: 6,
                    backgroundColor: colors[d.id],
                  }}
                />
                {d.name}
              </th>
            ))}
            <th style={headStyle}>
              <Trans>Snowball</Trans>
            </th>
            <th style={headStyle}>
              <Trans>Total paid</Trans>
            </th>
            <th style={headStyle}>
              <Trans>Interest</Trans>
            </th>
            <th style={headStyle}>
              <Trans>Total interest</Trans>
            </th>
            <th style={headStyle}>
              <Trans>Remaining</Trans>
            </th>
            {utilization && (
              <th style={headStyle}>
                <Trans>Credit used</Trans>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {plan.months.map((m, i) => {
            let snowball = 0;
            return (
              <DebtScheduleRow
                key={m.month}
                className={rowClassName}
                onUpdateBudget={() => onUpdateBudget(m)}
              >
                <td style={{ ...cellStyle, textAlign: 'center' }}>{m.index}</td>
                <td style={{ ...cellStyle, textAlign: 'left' }}>
                  {monthUtils.format(m.month, 'MMM yyyy', locale)}
                </td>
                {debts.map(d => {
                  const p = m.payments.find(x => x.debtId === d.id);
                  const paid = p?.paid ?? 0;
                  if (!p || paid === 0) {
                    return (
                      <td key={d.id} style={cellStyle}>
                        -
                      </td>
                    );
                  }
                  const isTarget = paid > d.minPayment;
                  snowball += Math.max(0, paid - d.minPayment);
                  const clears = (m.balances[d.id] ?? 0) === 0;
                  const made =
                    m.month === paidMonth.month
                      ? paidMonth.amounts.get(d.id)
                      : undefined;
                  const notes = [
                    clears && t('This payment pays off the debt'),
                    made != null &&
                      made !== paid &&
                      t('Planned {{amount}}', {
                        amount: privacyMode ? '•••' : money(paid),
                      }),
                    made != null &&
                      t('Paid {{amount}}', {
                        amount: privacyMode ? '•••' : money(made),
                      }),
                  ].filter(Boolean);
                  return (
                    <td
                      key={d.id}
                      style={{
                        ...cellStyle,
                        fontWeight: isTarget ? 700 : 400,
                        backgroundColor: isTarget
                          ? theme.noticeBackgroundLight
                          : undefined,
                        ...(made != null && {
                          textDecoration: 'line-through',
                          textDecorationThickness: 2,
                        }),
                      }}
                      title={notes.length ? notes.join('. ') : undefined}
                    >
                      <PrivacyFilter>
                        {clears ? '*' : ''}
                        {money(made ?? paid)}
                      </PrivacyFilter>
                    </td>
                  );
                })}
                <td style={cellStyle}>
                  <PrivacyFilter>{money(snowball)}</PrivacyFilter>
                </td>
                <td style={cellStyle}>
                  <PrivacyFilter>{money(m.totalPaid)}</PrivacyFilter>
                </td>
                <td style={cellStyle}>
                  <PrivacyFilter>{money(m.totalInterest)}</PrivacyFilter>
                </td>
                <td style={cellStyle}>
                  <PrivacyFilter>{money(interestToDate[i])}</PrivacyFilter>
                </td>
                <td style={{ ...cellStyle, fontWeight: 600 }}>
                  <PrivacyFilter>{money(m.totalBalance)}</PrivacyFilter>
                </td>
                {utilization && (
                  <td style={cellStyle}>
                    {utilization[i]
                      ? `${Math.round(utilization[i].percent)}%`
                      : '-'}
                  </td>
                )}
              </DebtScheduleRow>
            );
          })}
        </tbody>
      </table>
    </View>
  );
}
