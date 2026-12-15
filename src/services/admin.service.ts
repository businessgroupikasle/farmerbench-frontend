import { apiClient } from './api';
import { DashboardStats, Product, ApiResponse, CustomerQueryInput } from '@formerbench/shared';

export interface CustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  crops: string;
  status: 'Verified' | 'Pending' | 'Active' | 'Deactivated';
  avatarUrl?: string;
  totalOrders: number;
  totalSpent: string;
  lastOrder: string;
  registeredAt: string;
  ordersCount: number;
  reviewsCount: number;
}

export interface CustomersResponseData {
  customers: CustomerRecord[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CouponRecord {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: number;
  minimumSpend: number;
  usageLimit?: number | null;
  usageCount: number;
  validUntil?: string | null;
  active: boolean;
  showOnHomepage: boolean;
  /** Computed by the server from active flag, expiry date and redemption limit. */
  status?: CouponStatus;
  isExpired?: boolean;
}

export type CouponStatus = 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'LIMIT_REACHED';

export interface CouponUpdateInput {
  code?: string;
  discountType?: 'PERCENTAGE' | 'FIXED';
  discountValue?: number;
  minimumSpend?: number;
  /** null removes the limit */
  usageLimit?: number | null;
  /** YYYY-MM-DD; null removes the expiry */
  validUntil?: string | null;
  active?: boolean;
  showOnHomepage?: boolean;
}

/** Status for display; falls back to a local computation if the server did not send one. */
export const getCouponStatus = (coupon: CouponRecord): CouponStatus => {
  if (coupon.status) return coupon.status;
  if (coupon.validUntil && new Date(coupon.validUntil).getTime() < Date.now()) return 'EXPIRED';
  if (!coupon.active) return 'INACTIVE';
  if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) return 'LIMIT_REACHED';
  return 'ACTIVE';
};

/** Coupon expiry dates are calendar dates in India time. */
export const toCouponDateInput = (value?: string | null): string =>
  value ? new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : '';

export const todayCouponDateInput = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export const adminService = {
  async getDashboardAnalytics(): Promise<ApiResponse<DashboardStats>> {
    return apiClient.get('/admin/analytics');
  },

  async updateInventoryStock(productId: string, stock: number): Promise<ApiResponse<Product>> {
    return apiClient.patch(`/admin/inventory/${productId}`, { stock });
  },

  async getCustomers(params?: CustomerQueryInput): Promise<ApiResponse<CustomersResponseData>> {
    return apiClient.get('/admin/customers', { params });
  },

  async createCustomer(data: {
    name: string;
    email: string;
    phone?: string;
    location?: string;
    crops?: string;
    status?: string;
  }): Promise<ApiResponse<CustomerRecord>> {
    return apiClient.post('/admin/customers', data);
  },

  async updateCustomer(
    id: string,
    data: {
      name?: string;
      phone?: string;
      location?: string;
      crops?: string;
      status?: string;
    }
  ): Promise<ApiResponse<CustomerRecord>> {
    return apiClient.patch(`/admin/customers/${id}`, data);
  },

  async getCoupons(): Promise<ApiResponse<CouponRecord[]>> {
    return apiClient.get('/admin/coupons');
  },

  async createCoupon(data: Omit<CouponRecord, 'id' | 'usageCount' | 'active'>): Promise<ApiResponse<CouponRecord>> {
    return apiClient.post('/admin/coupons', data);
  },

  async updateCoupon(id: string, data: CouponUpdateInput): Promise<ApiResponse<CouponRecord>> {
    return apiClient.patch(`/admin/coupons/${id}`, data);
  },

  async deleteCoupon(id: string): Promise<ApiResponse<null>> {
    return apiClient.delete(`/admin/coupons/${id}`);
  },
};
