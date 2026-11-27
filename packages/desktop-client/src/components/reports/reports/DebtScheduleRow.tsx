import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useContextMenu } from '#hooks/useContextMenu';

type DebtScheduleRowProps = {
  className: string;
  onUpdateBudget: () => void;
  children: ReactNode;
};

/** A schedule row; right-clicking it offers to budget its payments. */
export function DebtScheduleRow({
  className,
  onUpdateBudget,
  children,
}: DebtScheduleRowProps) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLTableRowElement>(null);
  useContextMenu({
    triggerRef,
    items: [
      {
        name: 'update-month-payments',
        text: t('Update Month Payments'),
        onClick: onUpdateBudget,
      },
    ],
  });

  return (
    <tr ref={triggerRef} className={className}>
      {children}
    </tr>
  );
}
