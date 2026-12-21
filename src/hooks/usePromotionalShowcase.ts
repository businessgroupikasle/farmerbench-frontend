import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CreatePromotionalBannerInput,
  promotionalShowcaseService,
  UpdatePromotionalBannerInput,
  UpdatePromotionalShowcaseSettingsInput,
} from '../services/promotionalShowcase.service';

export const usePromotionalShowcase = () =>
  useQuery({
    queryKey: ['promotional-showcase', 'public'],
    queryFn: async () =>
      (await promotionalShowcaseService.getPublic()).data || {
        settings: {
          id: 'default',
          isVisible: true,
          heading: 'Discover AgriEra',
          subtitle: 'Find your farm essentials',
          exploreAllText: 'Explore All',
          exploreAllUrl: '/products',
          autoSlideEnabled: true,
          autoSlideInterval: 5000,
        },
        banners: [],
      },
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: 'always',
  });

export const useAdminPromotionalShowcase = () =>
  useQuery({
    queryKey: ['promotional-showcase', 'admin'],
    queryFn: async () =>
      (await promotionalShowcaseService.getAdmin()).data || {
        settings: {
          id: 'default',
          isVisible: true,
          heading: 'Discover AgriEra',
          subtitle: 'Find your farm essentials',
          exploreAllText: 'Explore All',
          exploreAllUrl: '/products',
          autoSlideEnabled: true,
          autoSlideInterval: 5000,
        },
        banners: [],
      },
  });

export const usePromotionalShowcaseMutations = () => {
  const client = useQueryClient();
  const invalidate = () => client.invalidateQueries({ queryKey: ['promotional-showcase'] });

  const create = useMutation({
    mutationFn: (data: CreatePromotionalBannerInput) => promotionalShowcaseService.create(data),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdatePromotionalBannerInput }) =>
      promotionalShowcaseService.update(id, data),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: promotionalShowcaseService.remove,
    onSuccess: invalidate,
  });

  const reorder = useMutation({
    mutationFn: promotionalShowcaseService.reorder,
    onSuccess: invalidate,
  });

  const saveSettings = useMutation({
    mutationFn: (data: UpdatePromotionalShowcaseSettingsInput) =>
      promotionalShowcaseService.updateSettings(data),
    onSuccess: invalidate,
  });

  return {
    createBanner: create.mutateAsync,
    updateBanner: update.mutateAsync,
    deleteBanner: remove.mutateAsync,
    reorderBanners: reorder.mutateAsync,
    updateSettings: saveSettings.mutateAsync,
  };
};
