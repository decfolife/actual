import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgArrowDown, SvgArrowUp } from '@actual-app/components/icons/v1';
import type { CSSProperties } from '@actual-app/components/styles';
import { View } from '@actual-app/components/view';

import type { DebtColumn, DebtSort } from './debtGridSort';

type DebtSortHeaderProps = {
  column: DebtColumn;
  sort: DebtSort | null;
  style: CSSProperties;
  onSort: (column: DebtColumn) => void;
  children: ReactNode;
};

/** A column header that sorts the grid when clicked. */
export function DebtSortHeader({
  column,
  sort,
  style,
  onSort,
  children,
}: DebtSortHeaderProps) {
  const { t } = useTranslation();
  const isSorted = sort?.column === column;
  const Arrow = sort?.descending ? SvgArrowDown : SvgArrowUp;

  return (
    <View style={{ ...style, alignItems: 'flex-start' }}>
      <Button
        variant="bare"
        onPress={() => onSort(column)}
        style={{
          padding: 0,
          gap: 3,
          justifyContent: 'flex-start',
          textAlign: 'left',
          color: 'inherit',
          fontWeight: 'inherit',
        }}
      >
        {children}
        {isSorted && (
          <Arrow
            width={8}
            height={8}
            style={{ flexShrink: 0 }}
            aria-label={
              sort.descending ? t('Sorted descending') : t('Sorted ascending')
            }
          />
        )}
      </Button>
    </View>
  );
}
