export type { WidgetName } from './pin';

/** iOS has no API to pin a widget: always false, so the caller shows the how-to steps. */
export async function pinWidget(): Promise<boolean> {
  return false;
}
