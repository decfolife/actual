import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@actual-app/components/button';
import { SvgCheveronDown } from '@actual-app/components/icons/v1';
import { Popover } from '@actual-app/components/popover';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';

import { BudgetCalculator } from '#components/budget/envelope/BudgetCalculator';
import { isTouchDevice } from '#util/isTouchDevice';

type AmountCalculatorButtonProps = {
  /** The amount in the field now, in cents */
  amount: number;
  onApply: (amount: number) => void;
};

/**
 * The dropdown on an amount being edited: it opens the calculator, and the
 * result replaces the amount. Place it inside the cell.
 */
export function AmountCalculatorButton({
  amount,
  onApply,
}: AmountCalculatorButtonProps) {
  const { t } = useTranslation();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const isTouch = isTouchDevice();

  return (
    <>
      <Button
        ref={triggerRef}
        variant="bare"
        aria-label={t('Show calculator')}
        // Keep focus in the amount so it isn't saved and closed first
        onMouseDown={e => e.preventDefault()}
        onPress={() => setIsOpen(true)}
        style={{
          position: 'absolute',
          // On touch it's bigger and sits beside the cell, clear of the digits
          ...(isTouch
            ? { right: '100%', top: -4, width: 32, height: 32 }
            : { right: 3, top: 3, width: 16, height: 16 }),
          padding: 0,
          zIndex: 101,
          borderRadius: 2,
          border: `1px solid ${theme.tableBorder}`,
          backgroundColor: theme.tableBackground,
          color: theme.pageText,
        }}
      >
        <SvgCheveronDown width={isTouch ? 18 : 12} height={isTouch ? 18 : 12} />
      </Button>
      <Popover
        triggerRef={triggerRef}
        placement="bottom end"
        isOpen={isOpen}
        onOpenChange={() => setIsOpen(false)}
        style={{ margin: 1 }}
        // Moving focus in here doesn't end the row's editing
        data-keep-editing
      >
        {/* Keys typed in the calculator are not the table's (Enter would
            move to the next row) */}
        <View onKeyDown={e => e.stopPropagation()}>
          <BudgetCalculator
            initialAmount={amount}
            onApply={result => {
              setIsOpen(false);
              onApply(result);
            }}
            onCancel={() => setIsOpen(false)}
          />
        </View>
      </Popover>
    </>
  );
}
