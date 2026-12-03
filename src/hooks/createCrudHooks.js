import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/**
 * Builds the standard TanStack Query hooks for a CRUD resource.
 *
 *   export const customerHooks = createCrudHooks(qk.customers, customersService, { invalidate: [qk.dashboard.all] });
 *   const { data, isLoading } = customerHooks.useList(params);
 *   const save = customerHooks.useSave();   save.mutate({ id?, values })
 *
 * @param keys      query keys from qk (needs .all, .list(), .detail())
 * @param service   { list, get, create, update, remove }
 * @param options.invalidate extra query keys to refresh after any change
 */
export function createCrudHooks(keys, service, { invalidate = [] } = {}) {
  const useInvalidate = () => {
    const qc = useQueryClient();
    return () => Promise.all([keys.all, ...invalidate].map((queryKey) => qc.invalidateQueries({ queryKey })));
  };

  return {
    useList: (params = {}, options = {}) =>
      useQuery({
        queryKey: keys.list(params),
        queryFn: () => service.list(params),
        placeholderData: keepPreviousData,
        ...options,
      }),

    useOne: (id, options = {}) =>
      useQuery({
        queryKey: keys.detail(id),
        queryFn: () => service.get(id),
        enabled: id !== undefined && id !== null && id !== '',
        ...options,
      }),

    /** mutate({ id, values }) - creates when id is empty, otherwise updates. */
    useSave: (options = {}) => {
      const refresh = useInvalidate();
      return useMutation({
        mutationFn: ({ id, values }) => (id ? service.update(id, values) : service.create(values)),
        ...options,
        onSuccess: async (...args) => {
          await refresh();
          return options.onSuccess?.(...args);
        },
      });
    },

    useRemove: (options = {}) => {
      const refresh = useInvalidate();
      return useMutation({
        mutationFn: (id) => service.remove(id),
        ...options,
        onSuccess: async (...args) => {
          await refresh();
          return options.onSuccess?.(...args);
        },
      });
    },
  };
}
