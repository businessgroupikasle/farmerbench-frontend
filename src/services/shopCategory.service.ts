import {
  ApiResponse,
  CreateShopCategoryInput,
  ShopCategory,
  UpdateShopCategoryInput,
} from '@formerbench/shared';
import { apiClient } from './api';

export const shopCategoryService = {
  listPublic(): Promise<ApiResponse<ShopCategory[]>> {
    return apiClient.get('/shop-categories');
  },
  listAdmin(): Promise<ApiResponse<ShopCategory[]>> {
    return apiClient.get('/shop-categories/admin');
  },
  create(data: CreateShopCategoryInput): Promise<ApiResponse<ShopCategory>> {
    return apiClient.post('/shop-categories', data);
  },
  update(id: string, data: UpdateShopCategoryInput): Promise<ApiResponse<ShopCategory>> {
    return apiClient.put(`/shop-categories/${id}`, data);
  },
  remove(id: string): Promise<ApiResponse<ShopCategory>> {
    return apiClient.delete(`/shop-categories/${id}`);
  },
  reorder(ids: string[]): Promise<ApiResponse<ShopCategory[]>> {
    return apiClient.put('/shop-categories/reorder', { ids });
  },
};
