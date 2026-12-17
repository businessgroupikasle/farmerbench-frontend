import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bulkEnquiryService, BulkEnquiryStatus } from '../services/bulkEnquiry.service';

export const BULK_ENQUIRIES_QUERY_KEY = ['bulk-enquiries'] as const;

export const MY_BULK_ENQUIRIES_QUERY_KEY = ['bulk-enquiries', 'mine'] as const;

export const useMyBulkEnquiries = (enabled = true) =>
  useQuery({
    queryKey: [...MY_BULK_ENQUIRIES_QUERY_KEY],
    queryFn: async () => {
      const response = await bulkEnquiryService.getMine();
      return response.data || [];
    },
    enabled,
    staleTime: 30000,
  });

export const useBulkEnquiries = (enabled = true) =>
  useQuery({
    queryKey: [...BULK_ENQUIRIES_QUERY_KEY],
    queryFn: async () => {
      const response = await bulkEnquiryService.list({ limit: 100 });
      return response.data || { enquiries: [], total: 0, newCount: 0, page: 1, limit: 100, totalPages: 1 };
    },
    enabled,
    staleTime: 30000,
  });

export const useBulkEnquiryMutations = () => {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: [...BULK_ENQUIRIES_QUERY_KEY] });

  const updateStatus = useMutation({
    mutationFn: ({ id, status, adminNotes }: { id: string; status: BulkEnquiryStatus; adminNotes?: string | null }) =>
      bulkEnquiryService.updateStatus(id, status, adminNotes),
    onSuccess: refresh,
  });

  const remove = useMutation({
    mutationFn: (id: string) => bulkEnquiryService.remove(id),
    onSuccess: refresh,
  });

  return { updateStatus, remove };
};
