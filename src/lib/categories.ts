import type { TFunction } from 'i18next';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { Category } from '@/db/types';

/**
 * A category's display name: the custom name if the user set one, otherwise the
 * translated starter name. A missing category (deleted) reads as "Uncategorised".
 */
export function categoryDisplayName(category: Category | null | undefined, t: TFunction): string {
  if (!category) return t('categories.uncategorised');
  if (category.name) return category.name;
  if (category.seedKey) return t(`categories.${category.seedKey}`);
  return t('categories.uncategorised');
}

/** Hook form of `categoryDisplayName`, bound to the current language. */
export function useCategoryName(): (category: Category | null | undefined) => string {
  const { t } = useTranslation();
  return useCallback((category) => categoryDisplayName(category, t), [t]);
}
