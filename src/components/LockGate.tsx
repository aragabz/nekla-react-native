import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, StyleSheet, View } from 'react-native';

import { authenticate, canUseAppLock } from '@/lib/appLock';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { size } from '@/theme/tokens';

import { Button } from './Button';
import { Icon } from './Icon';
import { Txt } from './Txt';

/**
 * Covers the app with a lock screen when App lock is on: at launch, and again each
 * time the app returns from the background. The app stays mounted underneath, so
 * unlocking returns to the same screen.
 */
export function LockGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const enabled = useSettings((s) => s.appLock);
  const [locked, setLocked] = useState(enabled);
  const prompting = useRef(false);

  const unlock = useCallback(async () => {
    if (prompting.current) return;
    prompting.current = true;
    try {
      if (!(await canUseAppLock())) {
        // The device no longer has a passcode or biometrics, so there is nothing to unlock with.
        // Removing them needed the passcode, so this is not a way around the lock.
        useSettings.getState().setAppLock(false);
        setLocked(false);
      } else if (await authenticate(t('lock.prompt'))) {
        setLocked(false);
      }
    } catch {
      // Stay locked; the Unlock button lets the user try again.
    } finally {
      prompting.current = false;
    }
  }, [t]);

  // Ask straight away at launch, once the first frame (the lock screen) is up.
  useEffect(() => {
    if (!useSettings.getState().appLock) return;
    const timer = setTimeout(() => void unlock(), 0);
    return () => clearTimeout(timer);
  }, [unlock]);

  useEffect(() => {
    let wasInBackground = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        wasInBackground = true;
        if (useSettings.getState().appLock) setLocked(true);
      } else if (state === 'active' && wasInBackground) {
        // Only on a real return from the background: dismissing the system prompt also
        // makes the app active again, and asking then would loop after a cancel.
        wasInBackground = false;
        if (useSettings.getState().appLock) void unlock();
      }
    });
    return () => subscription.remove();
  }, [unlock]);

  const show = locked && enabled;
  return (
    <View style={styles.root}>
      {/* Hidden from assistive technology while locked, as well as covered visually. */}
      <View
        style={styles.root}
        accessibilityElementsHidden={show}
        importantForAccessibility={show ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {show ? (
        <View style={[StyleSheet.absoluteFill, styles.cover, { backgroundColor: colors.bg }]}>
          <View style={[styles.mark, { backgroundColor: colors.accent }]}>
            <Icon name="lock" color={colors.onAccent} size={36} />
          </View>
          <Txt variant="title" align="center">
            {t('lock.title')}
          </Txt>
          <Txt color="muted" align="center">
            {t('lock.body')}
          </Txt>
          <Button label={t('lock.unlock')} onPress={() => void unlock()} style={styles.button} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: size.screenPadding },
  mark: { width: 80, height: 80, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  button: { alignSelf: 'stretch', marginTop: 16 },
});
