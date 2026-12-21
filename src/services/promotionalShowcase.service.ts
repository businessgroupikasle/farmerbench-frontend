import { ApiResponse } from '@formerbench/shared';
import { apiClient } from './api';

export type PromotionalRedirectType = 'PRODUCT' | 'CATEGORY' | 'CUSTOM_URL' | 'NONE';

export interface PromotionalBanner {
  id: string;
  bannerName: string;
  imageUrl: string;
  mobileImageUrl?: string | null;
  redirectType: PromotionalRedirectType;
  redirectUrl?: string | null;
  productId?: string | null;
  categoryId?: string | null;
  product?: { id: string; title: string; slug: string } | null;
  category?: { id: string; name: string; slug: string } | null;
  resolvedRedirectUrl?: string | null;
  altText: string;
  displayOrder: number;
  isActive: boolean;
  startAt?: string | null;
  endAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PromotionalShowcaseSettings {
  id: string;
  isVisible: boolean;
  heading: string;
  subtitle: string;
  exploreAllText: string;
  exploreAllUrl: string;
  autoSlideEnabled: boolean;
  autoSlideInterval: number;
  updatedAt?: string;
}

export interface PromotionalShowcaseResponse {
  settings: PromotionalShowcaseSettings;
  banners: PromotionalBanner[];
}

export interface CreatePromotionalBannerInput {
  bannerName: string;
  imageUrl: string;
  mobileImageUrl?: string | null;
  redirectType: PromotionalRedirectType;
  redirectUrl?: string | null;
  productId?: string | null;
  categoryId?: string | null;
  altText: string;
  displayOrder: number;
  isActive: boolean;
  startAt?: string | null;
  endAt?: string | null;
}

export type UpdatePromotionalBannerInput = Partial<CreatePromotionalBannerInput>;

export interface UpdatePromotionalShowcaseSettingsInput {
  isVisible?: boolean;
  heading?: string;
  subtitle?: string;
  exploreAllText?: string;
  exploreAllUrl?: string;
  autoSlideEnabled?: boolean;
  autoSlideInterval?: number;
}

export const promotionalShowcaseService = {
  getPublic(): Promise<ApiResponse<PromotionalShowcaseResponse>> {
    return apiClient.get('/promotional-showcase', { params: { _t: Date.now() } });
  },
  getAdmin(): Promise<ApiResponse<PromotionalShowcaseResponse>> {
    return apiClient.get('/promotional-showcase/admin', { params: { _t: Date.now() } });
  },
  getById(id: string): Promise<ApiResponse<PromotionalBanner>> {
    return apiClient.get(`/promotional-showcase/${id}`);
  },
  create(data: CreatePromotionalBannerInput): Promise<ApiResponse<PromotionalBanner>> {
    return apiClient.post('/promotional-showcase', data);
  },
  update(id: string, data: UpdatePromotionalBannerInput): Promise<ApiResponse<PromotionalBanner>> {
    return apiClient.put(`/promotional-showcase/${id}`, data);
  },
  remove(id: string): Promise<ApiResponse<PromotionalBanner>> {
    return apiClient.delete(`/promotional-showcase/${id}`);
  },
  reorder(ids: string[]): Promise<ApiResponse<PromotionalBanner[]>> {
    return apiClient.put('/promotional-showcase/reorder', { ids });
  },
  getSettings(): Promise<ApiResponse<PromotionalShowcaseSettings>> {
    return apiClient.get('/promotional-showcase/settings');
  },
  updateSettings(data: UpdatePromotionalShowcaseSettingsInput): Promise<ApiResponse<PromotionalShowcaseSettings>> {
    return apiClient.put('/promotional-showcase/settings', data);
  },
};
