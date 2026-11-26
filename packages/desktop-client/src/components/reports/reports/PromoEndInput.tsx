import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { CSSProperties } from '@actual-app/components/styles';

import { DateSelect } from '#components/select/DateSelect';
import { useDateFormat } from '#hooks/useDateFormat';

type PromoEndInputProps = {
  accountName: string;
  /** 'YYYY-MM-DD' */
  promoEnd: string | null;
  inputStyle?: CSSProperties;
  onUpdate: (promoEnd: string | null) => void;
};

/** Date picker for the last day of a promotional rate. */
export function PromoEndInput({
  accountName,
  promoEnd,
  inputStyle,
  onUpdate,
}: PromoEndInputProps) {
  const { t } = useTranslation();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const [revision, setRevision] = useState(0);
  const value = promoEnd ?? '';

  function save(next: string | null) {
    onUpdate(next);
    // Start the picker over so it doesn't bring back a cleared date
    setRevision(r => r + 1);
  }

  return (
    <DateSelect
      key={`${value}-${revision}`}
      value={value}
      dateFormat={dateFormat}
      inputProps={{
        placeholder: '—',
        style: inputStyle,
        'aria-label': t('Promo end date for {{accountName}}', { accountName }),
        onBlur: e => {
          if (e.target.value === '' && promoEnd != null) {
            save(null);
          }
        },
      }}
      onSelect={date => {
        if (date !== value) {
          save(date);
        }
      }}
    />
  );
}
