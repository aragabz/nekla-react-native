import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';

type ProgressBarProps = {
  /** 0 to 1. Values above 1 are drawn as a full bar. */
  value: number;
  /** Over budget: uses warnBar. Pair it with a text label, never colour alone. */
  over?: boolean;
  height?: number;
};

/** The fill starts at the leading edge, so it mirrors automatically in right-to-left layouts. */
export function ProgressBar({ value, over = false, height = 8 }: ProgressBarProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const clamped = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.progress')}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[styles.track, { height, backgroundColor: colors.progressTrack }]}>
      <View
        style={[
          styles.fill,
          { width: `${clamped * 100}%`, backgroundColor: over ? colors.warnBar : colors.accent },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
