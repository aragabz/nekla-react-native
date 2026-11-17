import { useRouter } from 'expo-router';
import { useCallback } from 'react';

/**
 * Closes the current screen. When it was opened directly (a deep link, with nothing
 * underneath it) there is no screen to go back to, so this goes to Home instead.
 */
export function useGoBack(): () => void {
  const router = useRouter();
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
}
