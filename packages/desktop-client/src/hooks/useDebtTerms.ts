import { useQuery } from '@tanstack/react-query';

import { debtTermsQueries } from '#debt-terms';

export function useDebtTerms() {
  return useQuery(debtTermsQueries.list());
}
