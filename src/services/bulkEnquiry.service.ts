import { ApiResponse } from '@formerbench/shared';
import { apiClient } from './api';

export type BulkEnquiryStatus = 'NEW' | 'CONTACTED' | 'QUOTED' | 'CLOSED' | 'CANCELLED';

export interface BulkEnquiryRecord {
  id: string;
  reference: string;
  productId?: string | null;
  productTitle: string;
  productSlug?: string | null;
  sku?: string | null;
  packSize?: string | null;
  quantity: number;
  name: string;
  phone: string;
  email?: string | null;
  location: string;
  notes?: string | null;
  status: BulkEnquiryStatus;
  adminNotes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBulkEnquiryPayload {
  productId?: string;
  productTitle?: string;
  productSlug?: string;
  sku?: string;
  packSize?: string;
  quantity: number;
  name: string;
  phone: string;
  email?: string;
  location: string;
  notes?: string;
}

export interface BulkEnquiryListData {
  enquiries: BulkEnquiryRecord[];
  total: number;
  newCount: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const BULK_ENQUIRY_STATUS_LABELS: Record<BulkEnquiryStatus, string> = {
  NEW: 'New Request',
  CONTACTED: 'Contacted',
  QUOTED: 'Quote Sent',
  CLOSED: 'Closed',
  CANCELLED: 'Cancelled',
};

export const bulkEnquiryService = {
  /** Authenticated: saves a bulk enquiry in the database (resolves only after it is stored). */
  create(payload: CreateBulkEnquiryPayload): Promise<ApiResponse<BulkEnquiryRecord>> {
    return apiClient.post('/bulk-enquiries', payload);
  },
  /** Signed-in user: own bulk enquiries */
  getMine(): Promise<ApiResponse<BulkEnquiryRecord[]>> {
    return apiClient.get('/bulk-enquiries/mine');
  },
  /** Signed-in user: track bulk enquiry by reference */
  trackByReference(reference: string): Promise<ApiResponse<BulkEnquiryRecord>> {
    return apiClient.get(`/bulk-enquiries/track/${encodeURIComponent(reference.trim().toUpperCase())}`);
  },
  /** Admin */
  list(params?: { page?: number; limit?: number; status?: BulkEnquiryStatus | 'ALL'; search?: string }): Promise<ApiResponse<BulkEnquiryListData>> {
    return apiClient.get('/bulk-enquiries', { params });
  },
  updateStatus(id: string, status: BulkEnquiryStatus, adminNotes?: string | null): Promise<ApiResponse<BulkEnquiryRecord>> {
    return apiClient.patch(`/bulk-enquiries/${id}/status`, { status, adminNotes });
  },
  remove(id: string): Promise<ApiResponse<null>> {
    return apiClient.delete(`/bulk-enquiries/${id}`);
  },
};
