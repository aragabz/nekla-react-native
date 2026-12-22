import type { Transaction } from '@/db/types';
import i18n from '@/i18n';
import { useData } from '@/stores/data';
import { useSettings } from '@/stores/settings';

import { budgetAlerts, unsentAlerts, warningFigures, type BudgetAlert } from './budgetAlerts';
import { categoryDisplayName } from './categories';
import { currentFormatter } from './format';
import { notifyBudget } from './notifications';

/** Title and body of a budget alert, in the app's language. */
export function alertText(alert: BudgetAlert, now: number = Date.now()): { title: string; body: string } {
  const t = i18n.t;
  const f = currentFormatter();
  const exceeded = alert.level >= 1;
  const name = alert.category ? categoryDisplayName(alert.category, t) : null;
  const title = exceeded
    ? name
      ? t('alerts.exceeded', { category: name })
      : t('alerts.overallExceeded')
    : name
      ? t('alerts.warning', { category: name, percent: f.percent(80) })
      : t('alerts.overallWarning', { percent: f.percent(80) });

  if (exceeded) {
    const over = alert.spent - alert.limit;
    const body =
      over > 0
        ? t('alerts.exceededBody', {
            spent: f.inline(alert.spent),
            limit: f.inline(alert.limit),
            over: f.inline(over),
          })
        : t('alerts.reachedBody', { spent: f.inline(alert.spent), limit: f.inline(alert.limit) });
    return { title, body };
  }
  const { left, days, perDay } = warningFigures(alert, now);
  const body =
    days === 1
      ? t('alerts.warningBodyLastDay', { left: f.inline(left) })
      : t('alerts.warningBody', { left: f.inline(left), count: days, days: f.integer(days), perDay: f.inline(perDay) });
  return { title, body };
}

/**
 * Call after transactions change, passing the list as it was before. Sends a notification for each budget the
 * change pushed to 80% or 100%, at most once per budget, level and month.
 */
export function notifyBudgetChanges(before: Transaction[], now: number = Date.now()): void {
  const settings = useSettings.getState();
  if (!settings.budgetAlerts) return;
  const data = useData.getState();
  const { toSend, record } = unsentAlerts(budgetAlerts(before, data.transactions, data, now), settings.sentAlerts, now);
  if (toSend.length === 0) return;
  settings.setSentAlerts(record);
  for (const alert of toSend) {
    const { title, body } = alertText(alert, now);
    // A failed notification must never get in the way of saving.
    void notifyBudget(alert.category?.id ?? 'overall', title, body, alert.spent / alert.limit).catch(() => undefined);
  }
}
