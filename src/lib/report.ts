import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import type { TFunction } from 'i18next';

import type { Account, Category, Transaction } from '@/db/types';
import { palettes } from '@/theme/tokens';

import { shareFile } from './backup';
import { accountDisplayName, categoryDisplayName } from './categories';
import type { useDateFormat } from './dates';
import { percentages, type Formatter } from './format';
import { spentByCategory, totalsInRange } from './stats';

type DateFormat = ReturnType<typeof useDateFormat>;

export type ReportInput = {
  /** "December 2026", "7 – 13 December" or "2026". */
  periodLabel: string;
  /** For the file name: "2026-12", "2026-W50" or "2026". */
  fileSuffix: string;
  start: number;
  end: number;
  transactions: Transaction[];
  categories: Category[];
  accounts: Account[];
};

function escape(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Printed reports are always light, whatever the app theme. */
const colors = palettes.light;

/** The report as an HTML page for the print engine: A4, right to left in Arabic. */
export function buildReportHtml(input: ReportInput, t: TFunction, f: Formatter, dates: DateFormat): string {
  const inRange = input.transactions
    .filter((tx) => tx.date >= input.start && tx.date < input.end)
    .sort((a, b) => a.date - b.date || a.createdAt - b.createdAt);
  const { spent, income } = totalsInRange(inRange, input.start, input.end);
  const saved = income - spent;
  const categoryById = new Map(input.categories.map((c) => [c.id, c]));
  const accountById = new Map(input.accounts.map((a) => [a.id, a]));

  const rows = [...spentByCategory(inRange, input.start, input.end).entries()].sort((a, b) => b[1] - a[1]);
  const shares = percentages(rows.map(([, value]) => value));
  const rtl = f.language === 'ar';
  const money = (minor: number, sign: 'negative' | 'always' = 'negative') =>
    `<span class="num">${escape(f.money(minor, sign))}</span>`;

  const categoryRows = rows
    .map(
      ([id, value], index) => `<tr>
        <td>${escape(categoryDisplayName(id ? categoryById.get(id) : null, t))}</td>
        <td class="end">${money(value)}</td>
        <td class="end pct">${escape(f.percent(shares[index]))}</td>
      </tr>`,
    )
    .join('');

  const transactionRows = inRange
    .map((tx) => {
      const category = tx.categoryId ? categoryById.get(tx.categoryId) : undefined;
      const kind = tx.type === 'income' && !category ? t('add.income') : categoryDisplayName(category, t);
      const amount = tx.type === 'income' ? tx.amount : -tx.amount;
      return `<tr>
        <td class="date">${escape(dates.dayMonth(tx.date))}</td>
        <td>${escape(kind)}<div class="meta">${escape(
          [accountDisplayName(accountById.get(tx.accountId), t), tx.note.trim()].filter(Boolean).join(' · '),
        )}</div></td>
        <td class="end">${money(amount, 'always')}</td>
      </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="${f.language}" dir="${rtl ? 'rtl' : 'ltr'}">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: ${rtl ? "'Geeza Pro', 'Noto Sans Arabic', sans-serif" : "-apple-system, 'Roboto', 'Helvetica Neue', sans-serif"};
    color: ${colors.text}; font-size: 11pt; margin: 0; }
  h1 { font-size: 20pt; margin: 0 0 4pt; }
  h2 { font-size: 13pt; margin: 20pt 0 8pt; break-after: avoid; page-break-after: avoid; }
  .muted, .meta { color: ${colors.muted}; }
  .meta { font-size: 9pt; margin-top: 2pt; }
  .tiles { display: flex; gap: 10pt; margin-top: 16pt; }
  .tile { flex: 1; border: 1px solid ${colors.line}; border-radius: 10pt; padding: 10pt 12pt; }
  .tile .label { color: ${colors.muted}; font-size: 9pt; }
  .tile .value { font-size: 14pt; font-weight: 700; margin-top: 4pt; }
  .warn { color: ${colors.warn}; }
  table { width: 100%; border-collapse: collapse; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  td { padding: 6pt 0; border-bottom: 1px solid ${colors.line}; vertical-align: top; }
  td.end { text-align: end; white-space: nowrap; padding-inline-start: 12pt; }
  td.pct { width: 40pt; }
  td.date { white-space: nowrap; width: 72pt; color: ${colors.muted}; }
  .num { direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
  <h1>${escape(t('pdf.title'))}</h1>
  <div>${escape(input.periodLabel)}</div>
  <div class="muted">${escape(t('pdf.exported', { date: dates.fullDate(Date.now()) }))}</div>
  <div class="tiles">
    <div class="tile"><div class="label">${escape(t('pdf.spent'))}</div><div class="value">${money(spent)}</div></div>
    <div class="tile"><div class="label">${escape(t('pdf.income'))}</div><div class="value">${money(income)}</div></div>
    <div class="tile"><div class="label ${saved < 0 ? 'warn' : ''}">${escape(
      t(saved < 0 ? 'pdf.overspent' : 'pdf.saved'),
    )}</div><div class="value ${saved < 0 ? 'warn' : ''}">${money(Math.abs(saved))}</div></div>
  </div>
  ${rows.length > 0 ? `<h2>${escape(t('pdf.byCategory'))}</h2><table>${categoryRows}</table>` : ''}
  <h2>${escape(t('pdf.transactions', { count: inRange.length, n: f.integer(inRange.length) }))}</h2>
  ${inRange.length > 0 ? `<table>${transactionRows}</table>` : `<p class="muted">${escape(t('pdf.nothing'))}</p>`}
</body>
</html>`;
}

/** A4 in points (72 per inch). */
const A4 = { width: 595, height: 842 };

/**
 * Writes the report to a PDF and opens the share sheet. Returns false when the period has no transactions
 * (no file is written then).
 */
export async function exportReportPdf(
  input: ReportInput,
  t: TFunction,
  f: Formatter,
  dates: DateFormat,
  filePrefix: string,
): Promise<boolean> {
  if (!input.transactions.some((tx) => tx.date >= input.start && tx.date < input.end)) return false;
  const { uri } = await Print.printToFileAsync({ html: buildReportHtml(input, t, f, dates), ...A4 });
  // The print engine names the file at random; give it a readable name before sharing.
  const named = new File(Paths.cache, `${filePrefix}-report-${input.fileSuffix}.pdf`);
  if (named.exists) named.delete();
  new File(uri).move(named);
  await shareFile(named.uri, 'pdf', t('pdf.export'));
  return true;
}
