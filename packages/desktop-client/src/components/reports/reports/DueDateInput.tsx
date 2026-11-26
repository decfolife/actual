import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { CSSProperties } from '@actual-app/components/styles';
import * as monthUtils from '@actual-app/core/shared/months';

import { DateSelect } from '#components/select/DateSelect';
import { useDateFormat } from '#hooks/useDateFormat';

/**
 * The next date (today or later) that falls on `dueDay`. Months that are too
 * short use their last day.
 */
export function nextDueDate(dueDay: number, today: string): string {
  function inMonth(month: string) {
    const lastDay = monthUtils.subDays(
      `${monthUtils.addMonths(month, 1)}-01`,
      1,
    );
    const day = Math.min(dueDay, monthUtils.getDay(lastDay));
    return `${month}-${String(day).padStart(2, '0')}`;
  }

  const thisMonth = monthUtils.getMonth(today);
  const date = inMonth(thisMonth);
  return date >= today ? date : inMonth(monthUtils.addMonths(thisMonth, 1));
}

type DueDateInputProps = {
  accountName: string;
  dueDay: number | null;
  inputStyle?: CSSProperties;
  onUpdate: (dueDay: number | null) => void;
};

/**
 * Date picker for a monthly due date. Only the day of the month is saved; the
 * field shows the next date it falls on.
 */
export function DueDateInput({
  accountName,
  dueDay,
  inputStyle,
  onUpdate,
}: DueDateInputProps) {
  const { t } = useTranslation();
  const dateFormat = useDateFormat() || 'MM/dd/yyyy';
  const [revision, setRevision] = useState(0);
  const value =
    dueDay == null ? '' : nextDueDate(dueDay, monthUtils.currentDay());

  function save(next: number | null) {
    onUpdate(next);
    // Start the picker over so it shows the saved day's next date
    setRevision(r => r + 1);
  }

  return (
    <DateSelect
      key={`${dueDay}-${revision}`}
      value={value}
      dateFormat={dateFormat}
      inputProps={{
        placeholder: '—',
        style: inputStyle,
        'aria-label': t('Due date for {{accountName}}', { accountName }),
        onBlur: e => {
          if (e.target.value === '' && dueDay != null) {
            save(null);
          }
        },
      }}
      onSelect={date => {
        // Leaving the field reports the date already shown, which for a short
        // month isn't the saved day
        if (date !== value) {
          save(monthUtils.getDay(date));
        }
      }}
    />
  );
}
