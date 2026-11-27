import { q } from '@actual-app/core/shared/query';
import type {
  AccountEntity,
  CategoryEntity,
  PayeeEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';

import { aqlQuery } from '#queries/aqlQuery';

/**
 * Whether a transaction in this account, to this payee, is budgeted to a
 * category: off-budget accounts and transfers between two budget accounts
 * aren't.
 */
export function canHaveCategory(
  transaction: Pick<TransactionEntity, 'account' | 'payee'>,
  accounts: readonly AccountEntity[],
  payees: readonly PayeeEntity[],
): boolean {
  const account = accounts.find(a => a.id === transaction.account);
  if (account?.offbudget) {
    return false;
  }

  const transferId = payees.find(
    p => p.id === transaction.payee,
  )?.transfer_acct;
  if (!transferId) {
    return true;
  }
  return !!accounts.find(a => a.id === transferId)?.offbudget;
}

/**
 * The category of the payee's most recent transaction that has one, which
 * YNAB 4 fills in when the payee is picked again. Splits are passed over.
 */
export async function getLastPayeeCategory(
  payeeId: PayeeEntity['id'],
): Promise<CategoryEntity['id'] | null> {
  const { data } = (await aqlQuery(
    q('transactions')
      .filter({
        payee: payeeId,
        category: { $ne: null },
        is_child: false,
      })
      .orderBy([{ date: 'desc' }, { sort_order: 'desc' }])
      .limit(1)
      .select(['category']),
  )) as { data: Array<{ category: CategoryEntity['id'] }> };

  return data[0]?.category ?? null;
}
