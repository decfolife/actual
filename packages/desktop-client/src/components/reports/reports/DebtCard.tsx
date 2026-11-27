import type { ReactNode } from 'react';

import { styles } from '@actual-app/components/styles';
import type { CSSProperties } from '@actual-app/components/styles';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { FinancialText } from '#components/FinancialText';
import { PrivacyFilter } from '#components/PrivacyFilter';

/** A box on the Debt Payoff page that holds related numbers. */
export function DebtCard({
  label,
  style,
  children,
}: {
  /** Name read out by screen readers */
  label: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <View
      role="region"
      aria-label={label}
      style={{
        gap: 14,
        padding: 18,
        borderRadius: 12,
        border: `1px solid ${theme.tableBorder}`,
        backgroundColor: theme.tableBackground,
        color: theme.tableText,
        boxShadow: styles.cardShadow,
        ...style,
      }}
    >
      {children}
    </View>
  );
}

/** A quiet label over the number it names. */
export function DebtStat({
  label,
  value,
  detail,
  size = 20,
  color,
}: {
  label: string;
  value: string;
  /** Smaller line under the value */
  detail?: string;
  size?: number;
  color?: string;
}) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ color: theme.pageTextSubdued, fontSize: 13 }}>
        {label}
      </Text>
      <FinancialText style={{ fontSize: size, fontWeight: 700, color }}>
        <PrivacyFilter>{value}</PrivacyFilter>
      </FinancialText>
      {detail && (
        <FinancialText style={{ color: theme.pageTextSubdued, fontSize: 13 }}>
          <PrivacyFilter>{detail}</PrivacyFilter>
        </FinancialText>
      )}
    </View>
  );
}
