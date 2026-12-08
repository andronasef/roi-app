export type WidgetName =
  | 'LeyaanaWidget'
  | 'MemorizeWidget'
  | 'IntercessionWidget'
  | 'GratitudeWidget'
  | 'ReadingPlanWidget';

/**
 * Ask the Android launcher to pin a widget to the home screen (it shows its own
 * confirm prompt). Resolves false when the launcher can't pin, or when this
 * build has no native method yet; the caller then shows the how-to steps.
 */
export async function pinWidget(name: WidgetName): Promise<boolean> {
  try {
    const { requestPinWidget } = await import('react-native-android-widget');
    return await requestPinWidget({ widgetName: name });
  } catch {
    return false;
  }
}
