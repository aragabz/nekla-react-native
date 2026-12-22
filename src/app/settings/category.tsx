import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { CategoryChip } from '@/components/CategoryChip';
import { ConfirmSheet, type SheetAction } from '@/components/ConfirmSheet';
import { Header } from '@/components/Header';
import { CATEGORY_ICONS, Icon, type CategoryIconName } from '@/components/Icon';
import { Input } from '@/components/Input';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Txt } from '@/components/Txt';
import { NAME_MAX_LENGTH, type CategoryDeleteMode, type TransactionType } from '@/db/types';
import { useCategoryName } from '@/lib/categories';
import { useFormatter } from '@/lib/format';
import { useGoBack } from '@/lib/navigation';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';
import { CATEGORY_COLOR_CHOICES, type CategoryColorKey } from '@/theme/tokens';

/** Creates a category, or edits the one named by the `id` param. */
export default function EditCategory() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { colors, category: categoryColor } = useTheme();
  const categoryName = useCategoryName();
  const f = useFormatter();
  const params = useLocalSearchParams<{ id?: string; kind?: string }>();
  const id = params.id;

  const existing = useData((s) => (id ? s.categories.find((c) => c.id === id) : undefined));
  const addCategory = useData((s) => s.addCategory);
  const updateCategory = useData((s) => s.updateCategory);
  const removeCategory = useData((s) => s.removeCategory);
  const usage = useData((s) => (id ? s.transactions.filter((tx) => tx.categoryId === id && tx.transferId == null).length : 0));
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState(() => (existing ? categoryName(existing) : ''));
  const [kind, setKind] = useState<TransactionType>(params.kind === 'income' ? 'income' : 'expense');
  const [color, setColor] = useState<CategoryColorKey>(existing?.color ?? 'food');
  const [icon, setIcon] = useState<CategoryIconName>(existing?.icon ?? 'tag');

  const trimmed = name.trim();

  const save = () => {
    if (!trimmed) return;
    if (existing) {
      // A starter category that still has its original name keeps following the app language.
      const untouchedSeed =
        existing.name == null && existing.seedKey != null && trimmed === t(`categories.${existing.seedKey}`);
      updateCategory(existing.id, { name: untouchedSeed ? null : trimmed, color, icon });
    } else {
      addCategory({ name: trimmed, color, icon, kind });
    }
    goBack();
  };

  const remove = (mode: CategoryDeleteMode) => {
    if (!existing) return;
    removeCategory(existing.id, mode);
    goBack();
  };

  // With no transactions a short confirmation is enough; otherwise the user chooses what happens to them.
  const deleteActions: SheetAction[] =
    usage === 0
      ? [{ label: t('editCategory.delete'), variant: 'danger', onPress: () => remove('move') }]
      : [
          { label: t('editCategory.deleteMove'), onPress: () => remove('move') },
          { label: t('editCategory.deleteAll'), variant: 'danger', onPress: () => remove('deleteTransactions') },
        ];

  // "Other" grey and "Salary" are not offered, but a category already using one keeps it.
  const colorChoices = CATEGORY_COLOR_CHOICES.includes(color) ? CATEGORY_COLOR_CHOICES : [color, ...CATEGORY_COLOR_CHOICES];

  return (
    <Screen
      contentStyle={styles.content}
      footer={<Button label={t('common.save')} disabled={!trimmed} onPress={save} />}>
      <Header back title={t(existing ? 'editCategory.titleEdit' : 'editCategory.titleNew')} />

      <View style={styles.preview}>
        <CategoryChip color={color} icon={icon} />
      </View>

      {/* The kind is chosen once: changing it later would leave transactions in the wrong list. */}
      {existing ? null : (
        <SegmentedControl<TransactionType>
          value={kind}
          onChange={setKind}
          options={[
            { value: 'expense', label: t('add.expense') },
            { value: 'income', label: t('add.income') },
          ]}
        />
      )}

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('editCategory.name')}
        </Txt>
        <Input
          value={name}
          onChangeText={setName}
          placeholder={t('editCategory.namePlaceholder')}
          accessibilityLabel={t('editCategory.name')}
          maxLength={NAME_MAX_LENGTH}
          returnKeyType="done"
        />
      </View>

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('editCategory.colour')}
        </Txt>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {colorChoices.map((key) => {
            const selected = key === color;
            return (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={t(`colours.${key}`)}
                onPress={() => setColor(key)}
                style={[styles.cell, { borderColor: selected ? colors.text : 'transparent' }]}>
                <View style={[styles.swatch, { backgroundColor: categoryColor[key] }]}>
                  {selected ? <Icon name="check" color={colors.bg} size={18} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.group}>
        <Txt variant="label" color="muted">
          {t('editCategory.icon')}
        </Txt>
        <View style={styles.grid} accessibilityRole="radiogroup">
          {CATEGORY_ICONS.map((key) => {
            const selected = key === icon;
            return (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={t(`icons.${key}`)}
                onPress={() => setIcon(key)}
                style={[
                  styles.cell,
                  {
                    borderWidth: 1.5,
                    backgroundColor: selected ? colors.accent : colors.surface,
                    borderColor: selected ? colors.accent : colors.line,
                  },
                ]}>
                <Icon name={key} color={selected ? colors.onAccent : colors.muted} size={22} />
              </Pressable>
            );
          })}
        </View>
      </View>

      {existing ? <Button label={t('editCategory.delete')} variant="danger" onPress={() => setDeleting(true)} /> : null}

      <ConfirmSheet
        visible={deleting}
        title={t('editCategory.deleteTitle', { name: trimmed || (existing ? categoryName(existing) : '') })}
        body={usage === 0 ? t('editCategory.deleteUnused') : t('editCategory.deleteBody', { count: usage, n: f.integer(usage) })}
        actions={deleteActions}
        onClose={() => setDeleting(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
  preview: { alignItems: 'center', paddingVertical: 4 },
  group: { gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
