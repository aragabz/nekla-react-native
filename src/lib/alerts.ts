import type { Transaction } from '@/db/types';
import i18n from '@/i18n';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';

import { budgetAlerts } from './budgetAlerts';
import { categoryDisplayName } from './categories';
import { formatAmount } from './format';
import { notifyNow } from './notifications';

/**
 * Call after transactions change, passing the list as it was before. Sends a
 * notification for each budget that the change pushed to 80% or 100%.
 */
export function notifyBudgetChanges(before: Transaction[]): void {
  const { budgetAlerts: enabled, currency } = useSettings.getState();
  if (!enabled) return;
  const data = useData.getState();
  const t = i18n.t;
  for (const alert of budgetAlerts(before, data.transactions, data)) {
    const reached = alert.level >= 1;
    const title = alert.category
      ? t(reached ? 'alerts.categoryReached' : 'alerts.categoryNear', {
          category: categoryDisplayName(alert.category, t),
          percent: Math.round(alert.level * 100),
        })
      : t(reached ? 'alerts.overallReached' : 'alerts.overallNear', { percent: Math.round(alert.level * 100) });
    const body = t('budgets.spentOf', {
      spent: formatAmount(alert.spent, currency),
      limit: formatAmount(alert.limit, currency),
    });
    // A failed notification must never get in the way of saving.
    void notifyNow(title, body).catch(() => undefined);
  }
}
