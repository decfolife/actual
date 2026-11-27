import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { SvgCheckmark } from '@actual-app/components/icons/v1';
import { Select } from '@actual-app/components/select';
import { Text } from '@actual-app/components/text';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import type { DebtStrategy } from '@actual-app/core/shared/debt-payoff';

import { AmountInput } from '#components/util/AmountInput';
import { useFormat } from '#hooks/useFormat';

const CONTROL_HEIGHT = 32;
/** How long the "Plan updated" note stays */
const NOTE_MS = 3000;

type DebtPayoffControlsProps = {
  strategy: DebtStrategy;
  onChangeStrategy: (strategy: DebtStrategy) => void;
  payment: number;
  onChangePayment: (payment: number) => void;
  extra: number;
  onChangeExtra: (extra: number) => void;
};

/** What the plan is built from. Changes apply at once, and say so. */
export function DebtPayoffControls({
  strategy,
  onChangeStrategy,
  payment,
  onChangePayment,
  extra,
  onChangeExtra,
}: DebtPayoffControlsProps) {
  const { t } = useTranslation();
  const format = useFormat();
  // Counts the changes made here; 0 hides the note
  const [changes, setChanges] = useState(0);

  useEffect(() => {
    if (changes === 0) {
      return;
    }
    const timeout = setTimeout(() => setChanges(0), NOTE_MS);
    return () => clearTimeout(timeout);
  }, [changes]);

  const markUpdated = () => setChanges(count => count + 1);
  // Amounts in a chosen currency already carry its symbol
  const symbol = format.currency.code === '' ? '$' : '';
  const amountProps = {
    sign: '+',
    prefix: symbol,
    style: { width: 160, height: CONTROL_HEIGHT },
    inputStyle: { textAlign: 'right' },
  } as const;

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-end',
        gap: 16,
      }}
    >
      <Field label={t('Strategy')}>
        <Select<DebtStrategy>
          value={strategy}
          onChange={value => {
            onChangeStrategy(value);
            markUpdated();
          }}
          style={{ width: 260, height: CONTROL_HEIGHT }}
          options={[
            ['avalanche', t('Avalanche (highest APR first)')],
            ['snowball', t('Snowball (smallest balance first)')],
            ['highest-payment', t('Highest monthly payment first')],
            ['custom', t('Custom order')],
          ]}
        />
      </Field>
      <Field label={t('Monthly payment')}>
        <AmountInput
          {...amountProps}
          value={payment}
          // Leaving the field reports the amount already shown
          onUpdate={v => {
            if (Math.abs(v) !== payment) {
              onChangePayment(Math.abs(v));
              markUpdated();
            }
          }}
        />
      </Field>
      <Field label={t('Extra per month')}>
        <AmountInput
          {...amountProps}
          value={extra}
          onUpdate={v => {
            const next = Math.max(0, v);
            if (next !== extra) {
              onChangeExtra(next);
              markUpdated();
            }
          }}
        />
      </Field>
      <View
        role="status"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          height: CONTROL_HEIGHT,
          color: theme.noticeTextDark,
          fontWeight: 600,
        }}
      >
        {changes > 0 && (
          <>
            <SvgCheckmark style={{ width: 11, height: 11 }} />
            <Text>
              <Trans>Plan updated</Trans>
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      <Text
        style={{
          color: theme.pageTextSubdued,
          fontSize: 13,
          lineHeight: '18px',
        }}
      >
        {label}
      </Text>
      {children}
    </View>
  );
}
