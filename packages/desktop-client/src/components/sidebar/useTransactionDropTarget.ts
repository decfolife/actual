import { useState } from 'react';
import type { DragEvent } from 'react';

import type { AccountEntity } from '@actual-app/core/types/models';

import {
  getTransactionDrag,
  TRANSACTION_DRAG_TYPE,
} from '#components/transactions/transactionMove';

/**
 * Lets a sidebar account take transactions dragged from the register. Only
 * those drags are handled, so dragging accounts to reorder them is unaffected.
 */
export function useTransactionDropTarget(
  accountId: AccountEntity['id'] | undefined,
) {
  const [isTransactionOver, setIsTransactionOver] = useState(false);

  function getDrag(event: DragEvent) {
    const drag = getTransactionDrag();
    return accountId &&
      event.dataTransfer.types.includes(TRANSACTION_DRAG_TYPE) &&
      drag?.canMoveTo(accountId)
      ? drag
      : null;
  }

  function onDragOver(event: DragEvent) {
    if (getDrag(event)) {
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = 'move';
      setIsTransactionOver(true);
    }
  }

  return {
    isTransactionOver,
    transactionDropProps: {
      onDragEnter: onDragOver,
      onDragOver,
      onDragLeave(event: DragEvent) {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsTransactionOver(false);
        }
      },
      onDrop(event: DragEvent) {
        setIsTransactionOver(false);
        const drag = getDrag(event);
        if (drag && accountId) {
          event.preventDefault();
          event.stopPropagation();
          drag.moveTo(accountId);
        }
      },
    },
  };
}
