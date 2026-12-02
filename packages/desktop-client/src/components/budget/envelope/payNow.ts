import { send } from '@actual-app/core/platform/client/connection';
import { paymentCategory } from '@actual-app/core/shared/debt-budget';
import { currentDay } from '@actual-app/core/shared/months';
import type {
  AccountEntity,
  CategoryEntity,
  DebtTermsEntity,
  PayeeEntity,
} from '@actual-app/core/types/models';
import { v4 as uuidv4 } from 'uuid';

/** The account the bills are paid from. */
const BILL_MONEY = 'bill money';

/** The open account named Bill Money, if there is one. */
export function findBillMoney<T extends Pick<AccountEntity, 'name' | 'closed'>>(
  accounts: readonly T[],
): T | undefined {
  return accounts.find(
    account =>
      !account.closed && account.name.trim().toLowerCase() === BILL_MONEY,
  );
}

/**
 * The one debt account whose payments are budgeted in this category, or null
 * when there isn't exactly one. Accounts are linked by the category saved on
 * Debt Payoff or, for off-budget accounts, by a matching name.
 */
export function debtAccountFor<
  T extends Pick<AccountEntity, 'id' | 'name' | 'closed' | 'offbudget'>,
>(
  categoryId: CategoryEntity['id'],
  accounts: readonly T[],
  terms: ReadonlyArray<Pick<DebtTermsEntity, 'account_id' | 'category_id'>>,
  categories: ReadonlyArray<Pick<CategoryEntity, 'id' | 'name'>>,
  payFromId: AccountEntity['id'],
): T | null {
  const matches = accounts.filter(account => {
    if (account.closed || account.id === payFromId) {
      return false;
    }
    const saved = terms.find(
      term => term.account_id === account.id,
    )?.category_id;
    if (!saved && !account.offbudget) {
      return false;
    }
    return paymentCategory(account.name, saved, categories) === categoryId;
  });
  return matches.length === 1 ? matches[0] : null;
}

/**
 * Enter today's payment in the account, already cleared. With a payee that is
 * another account's transfer payee, it is a transfer to that account.
 */
export async function payNow({
  accountId,
  categoryId,
  amount,
  transferTo,
}: {
  accountId: AccountEntity['id'];
  categoryId: CategoryEntity['id'];
  /** What to pay; positive */
  amount: number;
  transferTo?: PayeeEntity['id'];
}) {
  await send('transactions-batch-update', {
    added: [
      {
        id: uuidv4(),
        account: accountId,
        date: currentDay(),
        amount: -amount,
        category: categoryId,
        payee: transferTo,
        cleared: true,
      },
    ],
  });
}
