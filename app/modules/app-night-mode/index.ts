import { requireOptionalNativeModule } from 'expo';

const native = requireOptionalNativeModule<{ set(mode: string): void }>('AppNightMode');

/** Tell Android the app's theme so the next cold-start splash matches (no-op elsewhere). */
export function setAppNightMode(mode: 'light' | 'dark' | 'system'): void {
  try {
    native?.set(mode);
  } catch {
    // Best effort: only the splash color depends on it.
  }
}
