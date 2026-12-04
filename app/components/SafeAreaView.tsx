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
 * Inside a <Modal>, keep the native SafeAreaView wrapped in a <SafeAreaProvider>
 * (from react-native-safe-area-context): a Modal presents in its own native
 * view hierarchy outside the root provider, so without a local SafeAreaProvider
 * the native SafeAreaView receives zero insets on iOS Fabric.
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
