import { useMemo } from 'react';
import { CategoryDto } from '@guallet/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useGualletClient } from './../GualletClientProvider';
import { primeQueryCache } from '../primeQueryCache';

export type AppCategory = {
  subCategories: AppCategory[];
} & CategoryDto;

const CATEGORIES_QUERY_KEY = 'categories';

export function useCategories() {
  const gualletClient = useGualletClient();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: [CATEGORIES_QUERY_KEY],
    queryFn: async ({ signal }) => {
      const categories = await gualletClient.categories.getAll();

      // Prime the cache for each category by ID
      primeQueryCache(queryClient, signal, categories, (category) => [
        CATEGORIES_QUERY_KEY,
        category.id,
      ]);

      return categories;
    },
  });

  // The same array until the data changes: the category picker's tree resets
  // itself, and renders again, for every new one.
  const categories = useMemo(
    () =>
      query.data?.filter((dto): dto is CategoryDto => dto !== undefined) ?? [],
    [query.data],
  );

  return {
    categories,
    ...query,
  };
}

export function useGroupedCategories() {
  const { categories, ...query } = useCategories();

  return {
    categories: mapAppCategories(categories ?? []),
    ...query,
  };
}

export function useGroupedCategory(id: string) {
  const { categories, ...rest } = useGroupedCategories();

  return {
    category:
      categories.find((x) => x.id === id) ??
      categories.flatMap((x) => x.subCategories).find((x) => x.id === id) ??
      null,
    ...rest,
  };
}

export function useCategory(id: string | null) {
  const gualletClient = useGualletClient();

  const query = useQuery({
    enabled: !!id,
    queryKey: [CATEGORIES_QUERY_KEY, id],
    queryFn: async () => {
      if (id) {
        return await gualletClient.categories.get(id);
      } else {
        throw Error('Category ID is null');
      }
    },
    gcTime: 1000 * 60 * 60, // 1 Hour
    staleTime: 1000 * 60 * 60, // 1 Hour
  });

  return { category: query.data ?? null, ...query };
}

function mapAppCategories(categories: CategoryDto[]): AppCategory[] {
  const roots = categories
    .filter((x) => x.parentId === null || x.parentId === undefined)
    .map((x: CategoryDto) => {
      const appCategory: AppCategory = {
        id: x.id,
        name: x.name,
        icon: x.icon,
        colour: x.colour,
        parentId: null,
        subCategories: [],
      };
      return appCategory;
    });

  for (const parent of roots) {
    const children = categories
      .filter((x) => x.parentId === parent.id)
      .map((x: CategoryDto) => {
        const appCategory: AppCategory = {
          id: x.id,
          name: x.name,
          icon: x.icon,
          colour: x.colour,
          parentId: x.parentId,
          subCategories: [],
        };

        return appCategory;
      });
    parent.subCategories = children;
  }
  return roots ?? [];
}
