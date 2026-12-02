import React, { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { SvgCalculator } from '@actual-app/components/icons/v1';
import { theme } from '@actual-app/components/theme';
import { View } from '@actual-app/components/view';
import { send } from '@actual-app/core/platform/client/connection';
import type { QuickBudgetValues } from '@actual-app/core/server/budget/quick-budget';
import { useQuery } from '@tanstack/react-query';

import { FinancialText } from '#components/FinancialText';
import { useAccounts } from '#hooks/useAccounts';
import { useCategories } from '#hooks/useCategories';
import { useDebtTerms } from '#hooks/useDebtTerms';
import { useFormat } from '#hooks/useFormat';
import { usePayees } from '#hooks/usePayees';
import { addNotification } from '#notifications/notificationsSlice';
import { useDispatch } from '#redux';

import { BudgetCalculator } from './BudgetCalculator';
import { debtAccountFor, findBillMoney, payNow } from './payNow';

type QuickBudgetMenuProps = {
  categoryId: string;
  month: string;
  onSelect: (amount: number) => void;
  /** Called once a payment has been entered with Pay Now */
  onPaid: () => void;
};

/**
 * The menu YNAB 4 showed beside a budget cell being edited: pick last
 * month's budget or outflows, an average, the scheduled outflows, or the
 * amount that brings the balance to zero. Pay Now enters this month's budget
 * as a cleared payment from the Bill Money account.
 */
export function QuickBudgetMenu({
  categoryId,
  month,
  onSelect,
  onPaid,
}: QuickBudgetMenuProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const dispatch = useDispatch();
  const { data: accounts = [] } = useAccounts();
  const { data: terms = [] } = useDebtTerms();
  const { data: categoryData } = useCategories();
  const { data: payees = [] } = usePayees();
  const [showCalculator, setShowCalculator] = useState(false);
  const { data: values } = useQuery({
    queryKey: ['quick-budget-values', categoryId, month],
    queryFn: (): Promise<QuickBudgetValues> =>
      send('budget/get-quick-budget-values', {
        month,
        category: categoryId,
      }),
    staleTime: 0,
  });

  const items: Array<{ label: string; amount: number | undefined }> = [
    {
      label: t('Amount budgeted last month:'),
      amount: values?.budgetedLastMonth,
    },
    { label: t('Outflows last month:'), amount: values?.outflowsLastMonth },
    {
      label: t('Average outflows for last 3 months:'),
      amount: values?.averageOutflows3Months,
    },
    {
      label: t('Average outflows for last year:'),
      amount: values?.averageOutflows12Months,
    },
    {
      label: t('Total scheduled outflows this month:'),
      amount: values?.scheduledOutflowsThisMonth,
    },
    {
      label: t('Balance to {{zero}}:', { zero: format(0, 'financial') }),
      amount: values?.balanceToZero,
    },
  ];

  // Pay Now needs a Bill Money account; a bill that is a debt's payment
  // category goes on to that debt as a transfer.
  const billMoney = findBillMoney(accounts);
  const debt = billMoney
    ? debtAccountFor(
        categoryId,
        accounts,
        terms,
        categoryData?.list ?? [],
        billMoney.id,
      )
    : null;
  const payAmount = values?.budgeted;
  const canPay = billMoney != null && payAmount != null && payAmount > 0;

  async function pay() {
    if (!billMoney || !canPay) {
      return;
    }
    const transferTo = debt
      ? payees.find(payee => payee.transfer_acct === debt.id)?.id
      : undefined;
    try {
      await payNow({
        accountId: billMoney.id,
        categoryId,
        amount: payAmount,
        transferTo,
      });
      dispatch(
        addNotification({
          notification: {
            type: 'message',
            message: transferTo
              ? t('Paid {{amount}} from {{from}} to {{to}}.', {
                  amount: format(payAmount, 'financial'),
                  from: billMoney.name,
                  to: debt?.name,
                })
              : t('Entered {{amount}} in {{account}}.', {
                  amount: format(payAmount, 'financial'),
                  account: billMoney.name,
                }),
          },
        }),
      );
      onPaid();
    } catch {
      dispatch(
        addNotification({
          notification: {
            type: 'error',
            message: t('Could not enter the payment.'),
          },
        }),
      );
    }
  }

  if (showCalculator) {
    return (
      <BudgetCalculator
        initialAmount={values?.budgeted ?? 0}
        onApply={onSelect}
        onCancel={() => setShowCalculator(false)}
      />
    );
  }

  return (
    <View
      role="menu"
      style={{
        padding: '3px 0',
        minWidth: 300,
        backgroundColor: theme.menuBackground,
        color: theme.menuItemText,
        fontSize: 14,
      }}
    >
      {items.map(({ label, amount }) => (
        <View
          key={label}
          role="menuitem"
          aria-disabled={amount == null}
          onClick={() => amount != null && onSelect(amount)}
          style={{
            flexDirection: 'row',
            justifyContent: 'flex-end',
            gap: 6,
            padding: '3px 12px 3px 24px',
            cursor: amount == null ? 'default' : 'pointer',
            ':hover': {
              backgroundColor: theme.menuItemBackgroundHover,
              color: theme.menuItemTextHover,
            },
          }}
        >
          <span>{label}</span>
          <FinancialText style={{ minWidth: 60, textAlign: 'right' }}>
            {amount == null ? '…' : format(amount, 'financial')}
          </FinancialText>
        </View>
      ))}
      <View
        role="menuitem"
        onClick={() => setShowCalculator(true)}
        style={{
          flexDirection: 'row',
          justifyContent: 'flex-end',
          alignItems: 'center',
          gap: 6,
          padding: '3px 12px 3px 24px',
          cursor: 'pointer',
          ':hover': {
            backgroundColor: theme.menuItemBackgroundHover,
            color: theme.menuItemTextHover,
          },
        }}
      >
        <span>
          <Trans>Show calculator</Trans>
        </span>
        <SvgCalculator width={14} height={14} />
      </View>
      {billMoney && (
        <View
          role="menuitem"
          aria-disabled={!canPay}
          onClick={() => void pay()}
          style={{
            flexDirection: 'row',
            justifyContent: 'flex-end',
            gap: 6,
            marginTop: 3,
            padding: '6px 12px 3px 24px',
            borderTop: `1px solid ${theme.tableBorder}`,
            cursor: canPay ? 'pointer' : 'default',
            ':hover': canPay
              ? {
                  backgroundColor: theme.menuItemBackgroundHover,
                  color: theme.menuItemTextHover,
                }
              : undefined,
          }}
        >
          <span>
            {t('Pay Now from {{account}}:', { account: billMoney.name })}
          </span>
          <FinancialText style={{ minWidth: 60, textAlign: 'right' }}>
            {payAmount == null ? '…' : format(payAmount, 'financial')}
          </FinancialText>
        </View>
      )}
    </View>
  );
}
