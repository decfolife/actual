import React from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { styles } from '@actual-app/components/styles';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import * as monthUtils from '@actual-app/core/shared/months';

import { useEnvelopeSheetValue } from '#components/budget/envelope/EnvelopeBudgetComponents';
import { PrivacyFilter } from '#components/PrivacyFilter';
import { useCategories } from '#hooks/useCategories';
import { useFormat } from '#hooks/useFormat';
import { useLocale } from '#hooks/useLocale';
import { useNavigate } from '#hooks/useNavigate';
import { envelopeBudget } from '#spreadsheet/bindings';

type RowProps = {
  label: ReactNode;
  value: number;
  /** Shown with +/- signs, like the card */
  signed?: boolean;
  bold?: boolean;
  onPress?: () => void;
};

function Row({ label, value, signed, bold, onPress }: RowProps) {
  const format = useFormat();
  const text =
    signed && value !== 0
      ? (value > 0 ? '+' : '-') + format(Math.abs(value), 'financial')
      : format(value, 'financial');
  const isLink = !!onPress && value !== 0;

  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 16,
        fontWeight: bold ? 700 : 400,
        ...styles.tnum,
      }}
    >
      <span>{label}</span>
      {isLink ? (
        <Button
          variant="bare"
          onPress={onPress}
          style={{
            padding: 0,
            minHeight: 0,
            fontWeight: 'inherit',
            color: theme.pageTextLink,
            textDecoration: 'underline',
          }}
        >
          <PrivacyFilter>{text}</PrivacyFilter>
        </Button>
      ) : (
        <PrivacyFilter>{text}</PrivacyFilter>
      )}
    </View>
  );
}

type ToBudgetBreakdownProps = {
  month: string;
  onNavigate: () => void;
};

/**
 * What makes up the month's "Available to Budget": the income that came in
 * (click to see it), what's left over, what was budgeted and spent (click to
 * see the transactions), and what's held for next month.
 */
export function ToBudgetBreakdown({
  month,
  onNavigate,
}: ToBudgetBreakdownProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const navigate = useNavigate();
  const { data: categories } = useCategories();

  const income = useEnvelopeSheetValue(envelopeBudget.totalIncome) ?? 0;
  const fromLastMonth =
    useEnvelopeSheetValue(envelopeBudget.fromLastMonth) ?? 0;
  const available = useEnvelopeSheetValue(envelopeBudget.incomeAvailable) ?? 0;
  const overspent =
    useEnvelopeSheetValue(envelopeBudget.lastMonthOverspent) ?? 0;
  const budgeted = useEnvelopeSheetValue(envelopeBudget.totalBudgeted) ?? 0;
  const spent = useEnvelopeSheetValue(envelopeBudget.totalSpent) ?? 0;
  const forNextMonth = useEnvelopeSheetValue(envelopeBudget.forNextMonth) ?? 0;

  const prevMonthName = monthUtils.format(
    monthUtils.subMonths(month, 1),
    'MMM',
    locale,
  );
  const monthName = monthUtils.format(month, 'MMMM', locale);

  function showTransactions(isIncome: boolean) {
    const ids = (categories?.list ?? [])
      .filter(category => !!category.is_income === isIncome)
      .map(category => category.id);
    onNavigate();
    void navigate('/accounts', {
      state: {
        goBack: true,
        filterConditions: [
          { field: 'category', op: 'oneOf', value: ids, type: 'id' },
          {
            field: 'date',
            op: 'is',
            value: month,
            options: { month: true },
            type: 'date',
          },
        ],
      },
    });
  }

  return (
    <View
      style={{
        padding: '8px 12px',
        gap: 3,
        fontSize: 13,
        color: theme.menuItemText,
        borderBottom: `1px solid ${theme.menuBorder}`,
      }}
    >
      <Row
        label={t('Income in {{month}}', { month: monthName })}
        value={Number(income)}
        onPress={() => showTransactions(true)}
      />
      <Row
        label={t('Left over from {{month}}', { month: prevMonthName })}
        value={Number(fromLastMonth)}
      />
      <Row label={t('Available funds')} value={Number(available)} bold />
      <Row
        label={t('Overspent in {{month}}', { month: prevMonthName })}
        value={Number(overspent)}
        signed
      />
      <Row
        label={t('Budgeted in {{month}}', { month: monthName })}
        value={Number(budgeted)}
        signed
      />
      <Row label={t('For next month')} value={-Number(forNextMonth)} signed />
      <View
        style={{
          marginTop: 4,
          paddingTop: 4,
          borderTop: `1px solid ${theme.menuBorder}`,
        }}
      >
        <Row
          label={t('Spent in {{month}}', { month: monthName })}
          value={Number(spent)}
          onPress={() => showTransactions(false)}
        />
      </View>
    </View>
  );
}
