import { View, type ViewProps } from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

/**
 * Drop-in for safe-area-context's SafeAreaView on full screens.
 *
 * The native one applies its padding in a second commit on Android (Fabric), so
 * every screen painted under the status bar for a frame and then jumped down.
 * The insets hook is right on the first render (expo-router seeds the provider
 * with initialWindowMetrics), so the padding is there from the start.
 *
 * Inside a <Modal>, keep the native SafeAreaView: it measures the modal's own
 * overlap with the system bars, which the window insets don't describe.
 */
export function SafeAreaView({
  edges = ['top', 'right', 'bottom', 'left'],
  style,
  ...rest
}: ViewProps & { edges?: readonly Edge[] }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      {...rest}
      style={[
        {
          paddingTop: edges.includes('top') ? insets.top : 0,
          paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
          paddingLeft: edges.includes('left') ? insets.left : 0,
          paddingRight: edges.includes('right') ? insets.right : 0,
        },
        style,
      ]}
    />
  );
}
