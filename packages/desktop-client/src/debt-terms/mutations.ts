import { send } from '@actual-app/core/platform/client/connection';
import type { DebtTermsEntity } from '@actual-app/core/types/models';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { debtTermsQueries } from './queries';

type SetDebtTermsPayload = Pick<
  DebtTermsEntity,
  'account_id' | 'apr' | 'min_payment' | 'due_day'
>;

export function useSetDebtTermsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SetDebtTermsPayload) =>
      send('debt-terms-set', payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: debtTermsQueries.lists() }),
  });
}

export function useDeleteDebtTermsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Pick<DebtTermsEntity, 'account_id'>) =>
      send('debt-terms-delete', payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: debtTermsQueries.lists() }),
  });
}

export function useSetDebtOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { account_ids: string[] }) =>
      send('debt-terms-set-order', payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: debtTermsQueries.lists() }),
  });
}
