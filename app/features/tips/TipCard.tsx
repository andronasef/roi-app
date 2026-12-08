import { Lightbulb } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AnimatedCollapse } from '../../components/AnimatedCollapse';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { byGender } from '../../lib/i18n/language';
import type { Gender } from '../profile/repository';
import { S } from './strings';
import type { TipDef } from './tips';

export interface TipCardProps {
  /** The tip to show, or null to collapse the card. */
  tip: TipDef | null;
  gender: Gender;
  /** «فهمت»: hide this tip for good. */
  onGotIt: (tip: TipDef) => void;
  /** «وريني» (only for tips with a target): open the place it talks about. */
  onShowMe: (tip: TipDef) => void;
  /** Parent flex gap, collapsed with the card (see AnimatedCollapse). */
  collapseGap?: number;
}

/**
 * Full-width Home card with ONE tip: title, a short description, then
 * «وريني» (when the tip has a target) and «فهمت». Animates in/out with
 * AnimatedCollapse like the Home intro card.
 */
export function TipCard({ tip, gender, onGotIt, onShowMe, collapseGap = 24 }: TipCardProps) {
  // Keep the last tip while collapsing, so the text doesn't vanish mid-animation.
  const [lastTip, setLastTip] = useState<TipDef | null>(tip);
  if (tip && tip !== lastTip) setLastTip(tip);
  const shown = tip ?? lastTip;

  return (
    <AnimatedCollapse visible={tip !== null} collapseGap={collapseGap}>
      {shown ? (
        <View className="gap-3 rounded-2xl border border-border bg-card p-4">
          <View className="flex-row items-center gap-2">
            <Icon as={Lightbulb} size={18} className="text-accent" />
            <Text className="text-start text-sm font-bold text-accent">{S.badge}</Text>
          </View>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="text-start text-base font-bold text-foreground"
          >
            {shown.title}
          </Text>
          <Text className="text-start text-sm text-muted-foreground">
            {byGender(gender, shown.body.male, shown.body.female)}
          </Text>
          <View className="flex-row flex-wrap items-center gap-2">
            {shown.target ? (
              <Pressable
                onPress={() => onShowMe(shown)}
                accessibilityRole="button"
                accessibilityLabel={S.showMe}
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2 active:opacity-80"
              >
                <Text numberOfLines={1} className="text-sm font-bold text-primary-foreground">
                  {S.showMe}
                </Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => onGotIt(shown)}
              accessibilityRole="button"
              accessibilityLabel={S.gotIt}
              className={`min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-4 py-2 active:opacity-80 ${
                shown.target ? 'border border-border bg-background' : 'bg-primary'
              }`}
            >
              <Text
                numberOfLines={1}
                className={`text-sm font-bold ${
                  shown.target ? 'text-foreground' : 'text-primary-foreground'
                }`}
              >
                {S.gotIt}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </AnimatedCollapse>
  );
}
