import { send } from '@actual-app/core/platform/client/connection';
import type { DebtTermsEntity } from '@actual-app/core/types/models';
import { queryOptions } from '@tanstack/react-query';

export const debtTermsQueries = {
  all: () => ['debt-terms'],
  lists: () => [...debtTermsQueries.all(), 'lists'],
  list: () =>
    queryOptions<DebtTermsEntity[]>({
      queryKey: [...debtTermsQueries.lists()],
      queryFn: () => send('debt-terms-get'),
      placeholderData: [],
      staleTime: Infinity,
    }),
};
