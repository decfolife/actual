import { useState } from 'react';

import type { CSSProperties } from '@actual-app/components/styles';

import { DateSelect } from '#components/select/DateSelect';
import { useDateFormat } from '#hooks/useDateFormat';

type OptionalDateInputProps = {
  /** Name read out by screen readers */
  label: string;
  /** 'YYYY-MM-DD' */
  date: string | null;
  inputStyle?: CSSProperties;
  onUpdate: (date: string | null) => void;
};

/** Date picker that can be left empty. */
export function OptionalDateInput({
  label,
  date,
  inputStyle,
  onUpdate,
}: OptionalDateInputProps) {
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const [revision, setRevision] = useState(0);
  const value = date ?? '';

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
        'aria-label': label,
        onFocus: e => {
          // Typing then replaces the date. Selecting at once would be undone
          // by the click that gave the field focus.
          const input = e.target;
          setTimeout(() => input.select(), 0);
        },
        onBlur: e => {
          if (e.target.value === '' && date != null) {
            save(null);
          }
        },
      }}
      onSelect={selected => {
        if (selected !== value) {
          save(selected);
        }
      }}
    />
  );
}
