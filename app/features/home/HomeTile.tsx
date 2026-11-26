import { personalize } from '@roi/shared';
import { View } from 'react-native';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import type { VerseAssignmentRow } from '../leyaana/assignments';
import type { HomeTileConfig, UserProfile } from '../profile/repository';
import { Scripture } from '../scripture/scripture';
import { HOME_REGISTRY } from './registry';

/** Card chrome shared by the normal grid and the editor; fills its grid rect. */
export const TILE_CARD =
  'flex-1 overflow-hidden rounded-2xl border border-border bg-card';

/** Body of one Home tile; the layout adapts to its grid size (w × h cells). */
export function HomeTileBody({
  tile,
  verse,
  profile,
}: {
  tile: HomeTileConfig;
  verse: VerseAssignmentRow | null;
  profile: UserProfile;
}) {
  const meta = HOME_REGISTRY[tile.id];
  const w = tile.w ?? 4;
  const h = tile.h ?? 1;

  if (meta.kind === 'verse') {
    return (
      <View className="flex-1 gap-1.5 p-4">
        <Text className="text-start text-sm font-bold text-accent">
          {meta.title}
        </Text>
        {verse ? (
          <>
            <Scripture
              numberOfLines={Math.max(1, h * 2 - (w < 3 ? 2 : 1))}
              className="text-start"
            >
              {personalize(
                { text: verse.text, textFemale: verse.textFemale },
                profile,
              )}
            </Scripture>
            <Text className="text-start text-sm text-muted-foreground">
              {verse.ref}
            </Text>
          </>
        ) : (
          <Text className="text-start text-base text-muted-foreground">
            افتح ليا أنا عشان تقرأ آيتك
          </Text>
        )}
      </View>
    );
  }

  const icon = (
    <View className="h-11 w-11 items-center justify-center rounded-xl bg-muted">
      <Icon
        as={meta.icon}
        size={h >= 2 && w >= 2 ? 26 : 22}
        className="text-accent"
      />
    </View>
  );

  // 1×1: icon only (the title is still the accessibility label of the tile).
  if (w === 1) {
    return <View className="flex-1 items-center justify-center">{icon}</View>;
  }

  const showSubtitle = w >= 3 || h >= 2;
  return (
    <View
      className={`flex-1 gap-3 p-3 ${h === 1 ? 'flex-row items-center' : 'justify-between p-4'}`}
    >
      {icon}
      <View className="flex-1 justify-end gap-0.5">
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="text-start text-lg font-bold text-foreground"
        >
          {meta.title}
        </Text>
        {showSubtitle ? (
          <Text
            numberOfLines={h >= 2 ? 2 : 1}
            className="text-start text-sm text-muted-foreground"
          >
            {meta.subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
