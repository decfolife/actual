import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import type { CSSProperties } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import {
  FAIR_UTILIZATION,
  GOOD_UTILIZATION,
  linesOn,
  rateUtilization,
  utilization,
} from '@actual-app/core/shared/credit-utilization';
import type {
  CreditLine,
  UtilizationRating,
} from '@actual-app/core/shared/credit-utilization';
import type { PayoffPlan } from '@actual-app/core/shared/debt-payoff';
import * as monthUtils from '@actual-app/core/shared/months';

import { DebtCard, DebtStat } from '#components/reports/reports/DebtCard';
import { OptionalDateInput } from '#components/reports/reports/OptionalDateInput';
import { useLocale } from '#hooks/useLocale';

export const ratingColors: Record<UtilizationRating, string> = {
  good: theme.noticeTextDark,
  fair: theme.warningText,
  high: theme.errorText,
};

const ratingBackgrounds: Record<UtilizationRating, string> = {
  good: theme.noticeBackground,
  fair: theme.warningBackground,
  high: theme.errorBackground,
};

export const formatPercent = (percent: number) => `${Math.round(percent)}%`;

export function useRatingLabels(): Record<UtilizationRating, string> {
  const { t } = useTranslation();
  return { good: t('Good'), fair: t('Fair'), high: t('High') };
}

type DebtUtilizationCardProps = {
  /** Percent of the limits used today */
  used: number;
  /** Projected percent at the end of each of the plan's months */
  usedByMonth: Array<{ month: string; percent: number }>;
  creditLines: CreditLine[];
  plan: PayoffPlan;
  startMonth: string;
  money: (amount: number) => string;
  style?: CSSProperties;
};

/** How much of the credit limits is in use, and when the plan lowers it. */
export function DebtUtilizationCard({
  used,
  usedByMonth,
  creditLines,
  plan,
  startMonth,
  money,
  style,
}: DebtUtilizationCardProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const ratingLabels = useRatingLabels();
  // The date to look up utilization on
  const [checkDate, setCheckDate] = useState<string | null>(null);

  const rating = rateUtilization(used);
  const prettyMonth = (m: string | null) =>
    m ? monthUtils.format(m, 'MMMM yyyy', locale) : '—';

  /** When utilization first gets down to `mark` percent. */
  function reaches(mark: number) {
    if (used <= mark) {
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

  const advice: Record<UtilizationRating, { title: string; text: string }> = {
    good: {
      title: t('Credit utilization is good'),
      text: t('10% or lower is generally best for your score.'),
    },
    fair: {
      title: t('Credit utilization is fair'),
      text: t('A target of 10% or lower is generally best for your score.'),
    },
    high: {
      title: t('Credit utilization is high'),
      text: t(
        'Above 30% may lower your score. A target of 10% or lower is generally best.',
      ),
    },
  };

  return (
    <DebtCard label={t('Credit utilization')} style={style}>
      <DebtStat
        label={t('Credit utilization')}
        value={t('{{percent}} · {{rating}}', {
          percent: formatPercent(used),
          rating: ratingLabels[rating],
        })}
        size={32}
        color={ratingColors[rating]}
      />

      <UtilizationScale percent={used} />

      <View
        style={{
          gap: 2,
          padding: '8px 12px',
          borderRadius: 6,
          borderLeft: `4px solid ${ratingColors[rating]}`,
          backgroundColor: ratingBackgrounds[rating],
        }}
      >
        <Text style={{ fontWeight: 700 }}>{advice[rating].title}</Text>
        <Text style={{ fontSize: 13 }}>{advice[rating].text}</Text>
      </View>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          columnGap: 32,
          rowGap: 12,
        }}
      >
        <DebtStat
          label={t('{{percent}} or less', {
            percent: formatPercent(FAIR_UTILIZATION),
          })}
          value={reaches(FAIR_UTILIZATION)}
        />
        <DebtStat
          label={t('{{percent}} or less (target)', {
            percent: formatPercent(GOOD_UTILIZATION),
          })}
          value={reaches(GOOD_UTILIZATION)}
        />
      </View>

      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          columnGap: 32,
          rowGap: 12,
          paddingTop: 14,
          borderTop: `1px solid ${theme.tableBorder}`,
        }}
      >
        <View style={{ gap: 4 }}>
          <Text style={{ color: theme.pageTextSubdued, fontSize: 13 }}>
            <Trans>Check a date</Trans>
          </Text>
          <View style={{ width: 140 }}>
            <OptionalDateInput
              label={t('Date to check utilization')}
              date={checkDate}
              onUpdate={setCheckDate}
            />
          </View>
        </View>
        {checkDate != null && (
          <DebtStat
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
                    owed: money(checkLines.reduce((s, l) => s + l.balance, 0)),
                    limit: money(checkLines.reduce((s, l) => s + l.limit, 0)),
                  })
                : t('Pick today or a later date')
            }
          />
        )}
      </View>

      <Text style={{ color: theme.pageTextSubdued, fontSize: 12 }}>
        <Trans>
          These are common guidelines, and the dates assume no new charges.
        </Trans>
      </Text>
    </DebtCard>
  );
}

/** A 0–100% bar in good, fair and high bands, marked at `percent`. */
function UtilizationScale({ percent }: { percent: number }) {
  const { t } = useTranslation();
  const bands: Array<{ rating: UtilizationRating; size: number }> = [
    { rating: 'good', size: GOOD_UTILIZATION },
    { rating: 'fair', size: FAIR_UTILIZATION - GOOD_UTILIZATION },
    { rating: 'high', size: 100 - FAIR_UTILIZATION },
  ];
  // Over the limit still marks the end of the bar
  const position = Math.min(Math.max(percent, 0), 100);

  return (
    <View
      role="img"
      aria-label={t('{{percent}} of credit limits used', {
        percent: formatPercent(percent),
      })}
      style={{ gap: 4 }}
    >
      <View style={{ position: 'relative', padding: '3px 0' }}>
        <View style={{ flexDirection: 'row', gap: 2, height: 10 }}>
          {bands.map(band => (
            <View
              key={band.rating}
              style={{
                flex: `${band.size} 1 0`,
                borderRadius: 3,
                backgroundColor: ratingColors[band.rating],
                opacity: 0.55,
              }}
            />
          ))}
        </View>
        <View
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `calc(${position}% - 2px)`,
            width: 4,
            borderRadius: 2,
            backgroundColor: theme.pageText,
            boxShadow: `0 0 0 1px ${theme.tableBackground}`,
          }}
        />
      </View>
      <View
        style={{
          position: 'relative',
          height: 16,
          color: theme.pageTextSubdued,
          fontSize: 12,
        }}
      >
        {[0, GOOD_UTILIZATION, FAIR_UTILIZATION, 100].map(mark => (
          <Text
            key={mark}
            style={{
              position: 'absolute',
              left: `${mark}%`,
              // The end labels stay inside the card
              transform: `translateX(${mark === 0 ? 0 : mark === 100 ? -100 : -50}%)`,
            }}
          >
            {formatPercent(mark)}
          </Text>
        ))}
      </View>
    </View>
  );
}
