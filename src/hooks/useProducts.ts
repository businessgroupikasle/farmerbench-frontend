import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { productService } from '../services/product.service';
import { useUIStore } from '../store/uiStore';
import {
  ProductQueryInput,
  CreateProductInput,
  UpdateProductInput,
  CreateReviewInput,
} from '@formerbench/shared';
import { capitalizeFirstLetter, normalizeNamedEntity } from '../utils/text';

const normalizeProductNames = <T extends { category?: unknown; subcategory?: unknown }>(product: T): T => {
  if (!product || typeof product !== 'object') return product;
  return {
    ...product,
    category: typeof product.category === 'string'
      ? capitalizeFirstLetter(product.category)
      : normalizeNamedEntity(product.category),
    subcategory: typeof product.subcategory === 'string'
      ? capitalizeFirstLetter(product.subcategory)
      : normalizeNamedEntity(product.subcategory),
  } as T;
};

export const useProducts = (params?: Partial<ProductQueryInput>, enabled = true) => {
  return useQuery({
    queryKey: ['products', params],
    queryFn: async () => {
      const res = await productService.getProducts(params as any);
      return { ...res, data: (res.data || []).map(normalizeProductNames) };
    },
    staleTime: 1000 * 60 * 2, // 2 minutes
    enabled,
  });
};

/**
 * Loads every product page for admin views. The products API deliberately caps
 * each request at 100 records, so requesting only `limit: 100` would silently
 * hide page 2 and beyond from the dashboard.
 */
export const useAllProducts = (enabled = true) => {
  return useQuery({
    queryKey: ['products', 'all'],
    queryFn: async () => {
      const firstPage = await productService.getProducts({ page: 1, limit: 100 } as ProductQueryInput);
      const totalPages = firstPage.pagination?.totalPages ?? 1;

      if (totalPages <= 1) {
        return { ...firstPage, data: (firstPage.data || []).map(normalizeProductNames) };
      }

      const remainingPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, index) =>
          productService.getProducts({ page: index + 2, limit: 100 } as ProductQueryInput)
        )
      );
      const data = [firstPage, ...remainingPages]
        .flatMap((response) => response.data || [])
        .map(normalizeProductNames);

      return {
        ...firstPage,
        data,
        pagination: {
          ...firstPage.pagination,
          page: 1,
          limit: data.length,
          total: firstPage.pagination?.total ?? data.length,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
        },
      };
    },
    staleTime: 1000 * 60 * 2,
    enabled,
  });
};

export const useFeaturedProducts = (limit: number = 8) => {
  return useQuery({
    queryKey: ['products', 'featured', limit],
    queryFn: async () => {
      const res = await productService.getFeaturedProducts(limit);
      return (res.data || []).map(normalizeProductNames);
    },
    staleTime: 1000 * 60 * 5,
  });
};

export const useProduct = (idOrSlug: string | undefined) => {
  return useQuery({
    queryKey: ['product', idOrSlug],
    queryFn: async () => {
      if (!idOrSlug) return null;
      const res = await productService.getProduct(idOrSlug);
      return res.data ? normalizeProductNames(res.data) : null;
    },
    enabled: !!idOrSlug,
    staleTime: 1000 * 60 * 2,
  });
};

export const useProductReviews = (idOrSlug: string | undefined) => {
  return useQuery({
    queryKey: ['product-reviews', idOrSlug],
    queryFn: async () => {
      if (!idOrSlug) return null;
      const res = await productService.getProductReviews(idOrSlug);
      return res.data || null;
    },
    enabled: !!idOrSlug,
    staleTime: 1000 * 60 * 2,
  });
};

export const useAdminReviews = () => useQuery({
  queryKey: ['reviews', 'admin'],
  queryFn: async () => (await productService.getAllReviews(1, 5000)).data,
  staleTime: 15_000,
  refetchOnMount: 'always',
});

export const useProductMutations = () => {
  const queryClient = useQueryClient();
  const { addToast } = useUIStore();

  const createProduct = useMutation({
    mutationFn: (data: CreateProductInput) => productService.createProduct(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      addToast({ type: 'success', message: 'Product created successfully' });
    },
    onError: (error: Error) => {
      addToast({ type: 'error', message: error.message });
    },
  });

  const updateProduct = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateProductInput }) =>
      productService.updateProduct(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      addToast({ type: 'success', message: 'Product updated successfully' });
    },
    onError: (error: Error) => {
      addToast({ type: 'error', message: error.message });
    },
  });

  const deleteProduct = useMutation({
    mutationFn: (id: string) => productService.deleteProduct(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      addToast({ type: 'success', message: 'Product deleted successfully' });
    },
    onError: (error: Error) => {
      addToast({ type: 'error', message: error.message });
    },
  });

  const addReview = useMutation({
    mutationFn: (data: CreateReviewInput) => productService.addReview(data),
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['product', variables.productId] });
      queryClient.invalidateQueries({ queryKey: ['product-reviews', variables.productId] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      queryClient.invalidateQueries({ queryKey: ['reviews', 'admin'] });
    },
    onError: (error: Error) => {
      addToast({ type: 'error', message: error.message });
    },
  });

  const updateReview = useMutation({
    mutationFn: ({
      reviewId,
      data,
    }: {
      reviewId: string;
      productId: string;
      data: { rating?: number; comment?: string };
    }) => productService.updateReview(reviewId, data),
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['product', variables.productId] });
      queryClient.invalidateQueries({ queryKey: ['product-reviews', variables.productId] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      queryClient.invalidateQueries({ queryKey: ['reviews', 'admin'] });
      addToast({ type: 'success', message: 'Review updated successfully!' });
    },
    onError: (error: Error) => {
      addToast({ type: 'error', message: error.message });
    },
  });

  const deleteReview = useMutation({
    mutationFn: ({
      reviewId,
    }: {
      reviewId: string;
      productId: string;
    }) => productService.deleteReview(reviewId),
    onSuccess: (_res, variables) => {
      queryClient.invalidateQueries({ queryKey: ['product', variables.productId] });
      queryClient.invalidateQueries({ queryKey: ['product-reviews', variables.productId] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      queryClient.invalidateQueries({ queryKey: ['reviews', 'admin'] });
      addToast({ type: 'success', message: 'Review deleted successfully' });
    },
    onError: (error: Error) => {
      addToast({ type: 'error', message: error.message });
    },
  });

  return {
    createProduct: createProduct.mutateAsync,
    isCreating: createProduct.isPending,
    updateProduct: updateProduct.mutateAsync,
    isUpdating: updateProduct.isPending,
    deleteProduct: deleteProduct.mutateAsync,
    isDeleting: deleteProduct.isPending,
    addReview: addReview.mutateAsync,
    isSubmittingReview: addReview.isPending,
    updateReview: updateReview.mutateAsync,
    isUpdatingReview: updateReview.isPending,
    deleteReview: deleteReview.mutateAsync,
    isDeletingReview: deleteReview.isPending,
  };
};
