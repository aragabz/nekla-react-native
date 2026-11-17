import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/Card';
import { CategoryChip } from '@/components/CategoryChip';
import { Header } from '@/components/Header';
import { IconButton } from '@/components/IconButton';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { Txt } from '@/components/Txt';
import { useCategoryName } from '@/lib/categories';
import { useData } from '@/stores/data';

export default function Categories() {
  const { t } = useTranslation();
  const router = useRouter();
  const categoryName = useCategoryName();
  const categories = useData((s) => s.categories);

  return (
    <Screen contentStyle={styles.content}>
      <Header
        back
        title={t('categoriesScreen.title')}
        action={
          <IconButton
            icon="plus"
            variant="accent"
            label={t('categoriesScreen.add')}
            onPress={() => router.push('/settings/category')}
          />
        }
      />
      {(['expense', 'income'] as const).map((kind) => {
        const group = categories.filter((c) => c.kind === kind);
        if (group.length === 0) return null;
        return (
          <View key={kind} style={styles.section}>
            <Txt variant="label" weight="semibold" color="muted">
              {t(kind === 'expense' ? 'activity.expenses' : 'activity.income')}
            </Txt>
            <Card padding={0} style={styles.card}>
              {group.map((category) => (
                <ListRow
                  key={category.id}
                  leading={<CategoryChip color={category.color} icon={category.icon} />}
                  title={categoryName(category)}
                  chevron
                  onPress={() => router.push({ pathname: '/settings/category', params: { id: category.id } })}
                />
              ))}
            </Card>
          </View>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
  section: { gap: 8 },
  card: { paddingHorizontal: 14, paddingVertical: 4 },
});
