import { reloadAppAsync, requireOptionalNativeModule } from 'expo';

const native = requireOptionalNativeModule<{ restart(): boolean }>('AppRestart');

/**
 * Restart after a layout-direction change. Android: full process restart (the
 * native views keep the old direction across a JS reload). Elsewhere, or when
 * there is no activity (headless), a JS reload.
 */
export async function restartApp(reason: string): Promise<void> {
  try {
    if (native?.restart()) return;
  } catch {
    // Fall back to the JS reload below.
  }
  await reloadAppAsync(reason);
}
