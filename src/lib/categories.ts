import type { TFunction } from 'i18next';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import type { Account, Category } from '@/db/types';

/**
 * A category's display name: the custom name if the user set one, otherwise the translated starter name.
 * Spending with no category (or a deleted one) reads as "Other".
 */
export function categoryDisplayName(category: Category | null | undefined, t: TFunction): string {
  if (!category) return t('categories.other');
  if (category.name) return category.name;
  if (category.seedKey) return t(`categories.${category.seedKey}`);
  return t('categories.other');
}

/** Hook form of `categoryDisplayName`, bound to the current language. */
export function useCategoryName(): (category: Category | null | undefined) => string {
  const { t } = useTranslation();
  return useCallback((category) => categoryDisplayName(category, t), [t]);
}

/** An account's display name: custom, or the translated starter name, or the account type. */
export function accountDisplayName(account: Account | null | undefined, t: TFunction): string {
  if (!account) return t('accounts.unknown');
  if (account.name) return account.name;
  if (account.seedKey) return t(`accounts.kinds.${account.seedKey}`);
  return t(`accounts.kinds.${account.kind}`);
}

export function useAccountName(): (account: Account | null | undefined) => string {
  const { t } = useTranslation();
  return useCallback((account) => accountDisplayName(account, t), [t]);
}
