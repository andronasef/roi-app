import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { TILE_CARD } from '../home/HomeTile';
import { HOME_REGISTRY } from '../home/registry';

/**
 * Static, decorative pictures for «إيه الجديد» slides. Hidden from screen
 * readers: the slide title and body carry the meaning. Theme tokens only.
 */
function MockupFrame({ children }: { children: ReactNode }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="h-44 items-center justify-center overflow-hidden rounded-2xl border border-border bg-card p-4"
    >
      {children}
    </View>
  );
}

export function HomeToolsMockup() {
  return (
    <MockupFrame>
      <View className="h-28 w-full flex-row gap-2">
        {(['dailyBlessing', 'dailyName', 'prayToday'] as const).map((id) => (
          <View key={id} className={`${TILE_CARD} items-center justify-center gap-2 bg-background p-2`}>
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-muted">
              <Icon as={HOME_REGISTRY[id].icon} size={22} className="text-accent" />
            </View>
            <Text numberOfLines={2} className="text-center text-xs font-bold text-foreground">
              {HOME_REGISTRY[id].title}
            </Text>
          </View>
        ))}
      </View>
    </MockupFrame>
  );
}
