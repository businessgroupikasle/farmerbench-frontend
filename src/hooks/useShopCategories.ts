import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreateShopCategoryInput, UpdateShopCategoryInput } from '@formerbench/shared';
import { shopCategoryService } from '../services/shopCategory.service';

export const useShopCategories = () =>
  useQuery({
    queryKey: ['shop-categories', 'public'],
    queryFn: async () => (await shopCategoryService.listPublic()).data || [],
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });

export const useAdminShopCategories = () =>
  useQuery({
    queryKey: ['shop-categories', 'admin'],
    queryFn: async () => (await shopCategoryService.listAdmin()).data || [],
    refetchOnMount: 'always',
  });

export const useShopCategoryMutations = () => {
  const client = useQueryClient();
  const invalidate = () => client.invalidateQueries({ queryKey: ['shop-categories'] });

  const create = useMutation({
    mutationFn: (data: CreateShopCategoryInput) => shopCategoryService.create(data),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateShopCategoryInput }) =>
      shopCategoryService.update(id, data),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: shopCategoryService.remove,
    onSuccess: invalidate,
  });
  const reorder = useMutation({
    mutationFn: shopCategoryService.reorder,
    onSuccess: invalidate,
  });

  return {
    createCategory: create.mutateAsync,
    updateCategory: update.mutateAsync,
    deleteCategory: remove.mutateAsync,
    reorderCategories: reorder.mutateAsync,
  };
};
