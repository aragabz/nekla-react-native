import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { Category } from '@/db/types';
import { useCategoryName } from '@/lib/categories';

import { CategoryChip } from './CategoryChip';
import { Txt } from './Txt';

type CategoryPickerProps = {
  categories: Category[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** One row that scrolls sideways instead of a wrapping grid. */
  horizontal?: boolean;
};

/** Category chips with their names; one can be selected. */
export function CategoryPicker({ categories, selectedId, onSelect, horizontal = false }: CategoryPickerProps) {
  const categoryName = useCategoryName();
  const items = (
    <>
      {categories.map((category) => {
        const selected = category.id === selectedId;
        const name = categoryName(category);
        return (
          <Pressable
            key={category.id}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={name}
            onPress={() => onSelect(category.id)}
            style={styles.item}>
            <CategoryChip color={category.color} icon={category.icon} selected={selected} />
            <Txt
              variant="caption"
              weight={selected ? 'semibold' : 'medium'}
              color={selected ? 'text' : 'muted'}
              numberOfLines={1}>
              {name}
            </Txt>
          </Pressable>
        );
      })}
    </>
  );

  if (horizontal) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        accessibilityRole="radiogroup"
        contentContainerStyle={styles.row}>
        {items}
      </ScrollView>
    );
  }
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {items}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { gap: 6 },
  item: { width: 74, alignItems: 'center', gap: 4, paddingVertical: 4 },
});
