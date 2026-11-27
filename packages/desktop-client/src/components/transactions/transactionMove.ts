import { isPreviewId } from '@actual-app/core/shared/transactions';
import type {
  AccountEntity,
  PayeeEntity,
  TransactionEntity,
} from '@actual-app/core/types/models';

/** The data type of a transaction row being dragged */
export const TRANSACTION_DRAG_TYPE = 'transaction';

/**
 * Which of the dragged transactions can be moved into an account. Left out
 * are those already there, split lines (they move with their split),
 * upcoming and unsaved rows, transfers to or from that account, and
 * transfers whose two sides are both being dragged.
 */
export function getMovableTransactionIds(
  transactions: readonly TransactionEntity[],
  ids: ReadonlyArray<TransactionEntity['id']>,
  accountId: AccountEntity['id'],
  payees: readonly PayeeEntity[],
): Array<TransactionEntity['id']> {
  const dragged = new Set(ids);

  return transactions
    .filter(transaction => {
      const { id } = transaction;
      if (
        !dragged.has(id) ||
        transaction.is_child ||
        transaction.account === accountId ||
        isPreviewId(id) ||
        id.startsWith('temp')
      ) {
        return false;
      }

      const lines = [
        transaction,
        ...transactions.filter(t => t.parent_id === id),
      ];
      return lines.every(
        line =>
          !(line.transfer_id && dragged.has(line.transfer_id)) &&
          payees.find(p => p.id === line.payee)?.transfer_acct !== accountId,
      );
    })
    .map(transaction => transaction.id);
}

type TransactionDrag = {
  /** How many rows are being dragged */
  count: number;
  canMoveTo: (accountId: AccountEntity['id']) => boolean;
  moveTo: (accountId: AccountEntity['id']) => void;
};

// What the register is dragging right now, for the sidebar's accounts to ask
// about: a drag's data can't be read until it's dropped
let currentDrag: TransactionDrag | null = null;

export function setTransactionDrag(drag: TransactionDrag | null) {
  currentDrag = drag;
}

export function getTransactionDrag() {
  return currentDrag;
}
