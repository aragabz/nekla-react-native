import * as LocalAuthentication from 'expo-local-authentication';
import { SecurityLevel } from 'expo-local-authentication';
import { Platform } from 'react-native';

const supported = Platform.OS !== 'web';

/** True when the device has Face ID, a fingerprint or a passcode set up to unlock with. */
export async function canUseAppLock(): Promise<boolean> {
  if (!supported) return false;
  return (await LocalAuthentication.getEnrolledLevelAsync()) !== SecurityLevel.NONE;
}

/** Shows the system unlock prompt (biometrics, falling back to the device passcode). */
export async function authenticate(promptMessage: string): Promise<boolean> {
  if (!supported) return false;
  const result = await LocalAuthentication.authenticateAsync({ promptMessage });
  return result.success;
}
