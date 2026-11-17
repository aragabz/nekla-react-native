import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { CATEGORY_ICONS, Icon, type CategoryIconName } from '@/components/Icon';
import { Input } from '@/components/Input';
import { Screen } from '@/components/Screen';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Txt } from '@/components/Txt';
import type { TransactionType } from '@/db/types';
import { useCategoryName } from '@/lib/categories';
import { useGoBack } from '@/lib/navigation';
import { useData } from '@/stores/data';
import { useTheme } from '@/theme/ThemeProvider';
import { CATEGORY_COLOR_KEYS, type CategoryColorKey } from '@/theme/tokens';

const NAME_MAX_LENGTH = 24;

/** Creates a category, or edits the one named by the `id` param. */
export default function EditCategory() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { colors, category: categoryColor } = useTheme();
  const categoryName = useCategoryName();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const existing = useData((s) => (id ? s.categories.find((c) => c.id === id) : undefined));
  const addCategory = useData((s) => s.addCategory);
  const updateCategory = useData((s) => s.updateCategory);
  const removeCategory = useData((s) => s.removeCategory);

  const [name, setName] = useState(() => (existing ? categoryName(existing) : ''));
  const [kind, setKind] = useState<TransactionType>('expense');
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

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(t('editCategory.deleteTitle'), t('editCategory.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeCategory(existing.id);
          goBack();
        },
      },
    ]);
  };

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
          {CATEGORY_COLOR_KEYS.map((key) => {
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

      {existing ? <Button label={t('editCategory.delete')} variant="danger" onPress={confirmDelete} /> : null}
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
