import { useTranslation } from 'react-i18next';

import type { CSSProperties } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { Debt, PayoffPlan } from '@actual-app/core/shared/debt-payoff';
import * as monthUtils from '@actual-app/core/shared/months';

import { PrivacyFilter } from '#components/PrivacyFilter';
import { DebtCard, DebtStat } from '#components/reports/reports/DebtCard';
import { payoffTimeline } from '#components/reports/reports/payoffTimeline';
import { useLocale } from '#hooks/useLocale';

type DebtPayoffSummaryProps = {
  debts: Debt[];
  plan: PayoffPlan;
  /** By debt id */
  colors: Record<string, string>;
  startMonth: string;
  /** Interest and months the extra payment saves, or null without one */
  savings: { interest: number; months: number } | null;
  money: (amount: number) => string;
  style?: CSSProperties;
};

/** When the debt is gone, what it costs, and the way there. */
export function DebtPayoffSummary({
  debts,
  plan,
  colors,
  startMonth,
  savings,
  money,
  style,
}: DebtPayoffSummaryProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const longMonth = (m: string) => monthUtils.format(m, 'MMMM yyyy', locale);
  const shortMonth = (m: string) => monthUtils.format(m, 'MMM yyyy', locale);
  const nameOf = (id: string) => debts.find(d => d.id === id)?.name ?? '';
  const steps = plan.neverPaysOff ? [] : payoffTimeline(plan.debts);

  return (
    <DebtCard label={t('Payoff summary')} style={style}>
      <DebtStat
        label={t('Debt-free')}
        value={
          plan.neverPaysOff
            ? t('Never at these payments')
            : plan.debtFreeMonth
              ? longMonth(plan.debtFreeMonth)
              : '—'
        }
        size={32}
      />

      {steps.length > 0 && (
        <View style={{ gap: 6 }}>
          <View
            role="img"
            aria-label={t('Payoff timeline')}
            style={{
              flexDirection: 'row',
              gap: 2,
              height: 12,
              borderRadius: 6,
              overflow: 'hidden',
            }}
          >
            {steps.map(step => (
              <View
                key={step.month}
                title={t('{{names}} paid off {{month}}', {
                  names: step.debtIds.map(nameOf).join(', '),
                  month: longMonth(step.month),
                })}
                style={{
                  flex: `${step.length} 1 0`,
                  backgroundColor: colors[step.debtIds[0]],
                }}
              />
            ))}
          </View>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              color: theme.pageTextSubdued,
              fontSize: 12,
            }}
          >
            <Text>{shortMonth(startMonth)}</Text>
            {plan.debtFreeMonth && (
              <Text>{shortMonth(plan.debtFreeMonth)}</Text>
            )}
          </View>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              columnGap: 16,
              rowGap: 4,
              fontSize: 13,
            }}
          >
            {steps.flatMap(step =>
              step.debtIds.map(id => (
                <View
                  key={id}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <View
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: 3,
                      backgroundColor: colors[id],
                    }}
                  />
                  <Text>{nameOf(id)}</Text>
                  <Text style={{ color: theme.pageTextSubdued }}>
                    <PrivacyFilter>{shortMonth(step.month)}</PrivacyFilter>
                  </Text>
                </View>
              )),
            )}
          </View>
        </View>
      )}

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: 40,
          rowGap: 12,
          paddingTop: 14,
          borderTop: `1px solid ${theme.tableBorder}`,
        }}
      >
        <DebtStat
          label={t('Time remaining')}
          value={
            plan.monthsToDebtFree == null || debts.length === 0
              ? '—'
              : t('{{count}} months', { count: plan.monthsToDebtFree })
          }
        />
        <DebtStat
          label={t('Total interest')}
          value={money(plan.totalInterest)}
        />
        <DebtStat
          label={t('Saved by paying extra')}
          value={savings ? money(savings.interest) : '—'}
          color={savings ? theme.noticeTextDark : undefined}
          detail={
            savings && savings.months > 0
              ? t('{{count}} months sooner', { count: savings.months })
              : undefined
          }
        />
      </View>
    </DebtCard>
  );
}
