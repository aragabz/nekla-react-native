import { useRouter } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import type { IconName } from '@/components/Icon';
import { TabBar } from '@/components/TabBar';
import { useTheme } from '@/theme/ThemeProvider';

const TAB_META = {
  index: { label: 'tabs.home', icon: 'home' },
  activity: { label: 'tabs.activity', icon: 'activity' },
  reports: { label: 'tabs.reports', icon: 'reports' },
  budgets: { label: 'tabs.budgets', icon: 'budgets' },
} as const satisfies Record<string, { label: string; icon: IconName }>;

type TabName = keyof typeof TAB_META;

function AppTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const router = useRouter();

  const items = state.routes
    .filter((route) => route.name in TAB_META)
    .map((route) => {
      const meta = TAB_META[route.name as TabName];
      const active = state.routes[state.index]?.key === route.key;
      return {
        key: route.key,
        label: t(meta.label),
        icon: meta.icon,
        active,
        onPress: () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!active && !event.defaultPrevented) navigateToTab(route.key);
        },
      };
    });

  return <TabBar items={items} addLabel={t('tabs.add')} onAdd={() => router.push('/add')} />;
}

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="reports" />
      <Tabs.Screen name="budgets" />
    </Tabs>
  );
}
