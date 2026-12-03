import { MutationCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { getErrorMessage } from '@/lib/errors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      // Retry only network / server errors, never 4xx.
      retry: (failureCount, error) => (error?.status === 0 || error?.status >= 500 ? failureCount < 2 : false),
    },
    mutations: { retry: 0 },
  },
  // One place that shows an error toast for every failed mutation.
  // Pass `meta: { silentError: true }` to a mutation to handle the error yourself.
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (mutation.meta?.silentError) return;
      toast.error(getErrorMessage(error));
    },
  }),
});
