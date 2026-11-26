import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/constants/theme';

export interface TeachingEmptyStateProps {
  icon: LucideIcon;
  heading: string;
  body: string;
  ctaLabel: string;
  onPress: () => void;
  secondaryContent?: ReactNode;
}

/** Unified warm-paper teaching empty state with icon badge, explanation, and single primary CTA. */
export function TeachingEmptyState({
  icon,
  heading,
  body,
  ctaLabel,
  onPress,
  secondaryContent,
}: TeachingEmptyStateProps) {
  return (
    <View className="items-center gap-4 px-4 py-8">
      <View className="h-14 w-14 items-center justify-center rounded-full border border-border bg-card">
        <Icon as={icon} size={26} className="text-accent" />
      </View>

      <View className="items-center gap-2">
        <Text
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="text-center text-xl font-bold text-foreground"
        >
          {heading}
        </Text>
        <Text className="text-center text-base leading-6 text-muted-foreground">
          {body}
        </Text>
      </View>

      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={ctaLabel}
        className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-4"
      >
        <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
          {ctaLabel}
        </Text>
      </Pressable>

      {secondaryContent}
    </View>
  );
}
