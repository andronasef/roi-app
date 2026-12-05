import { personalize, toArabicDigits } from '@roi/shared';
import { View } from 'react-native';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import type { VerseAssignmentRow } from '../leyaana/assignments';
import type { HomeTileConfig, UserProfile } from '../profile/repository';
import type { HomePeek } from './daily';
import { Scripture } from '../scripture/scripture';
import { HOME_REGISTRY } from './registry';

export interface HomeDailyCounts {
  memorizeDueCount: number;
  intercessionDueCount: number;
  gratitudeDoneToday: boolean;
}

/** Card chrome shared by the normal grid and the editor; fills its grid rect. */
export const TILE_CARD =
  'flex-1 overflow-hidden rounded-2xl border border-border bg-card';

function resolveToolStatus(
  id: HomeTileConfig['id'],
  dailyCounts?: HomeDailyCounts,
): { label: string; done: boolean; due: boolean } | null {
  if (!dailyCounts) {
    return null;
  }
  switch (id) {
    case 'memorize': {
      const due = dailyCounts.memorizeDueCount > 0;
      return {
        label: due
          ? `${toArabicDigits(dailyCounts.memorizeDueCount)} للمراجعة`
          : 'مفيش مراجعة النهاردة ✓',
        done: !due,
        due,
      };
    }
    case 'intercession': {
      const due = dailyCounts.intercessionDueCount > 0;
      return {
        label: due
          ? `${toArabicDigits(dailyCounts.intercessionDueCount)} صلاة النهاردة`
          : 'خلصت صلوات النهاردة ✓',
        done: !due,
        due,
      };
    }
    case 'gratitude': {
      const done = dailyCounts.gratitudeDoneToday;
      return {
        label: done ? 'اتكتب النهاردة ✓' : 'لسه ما كتبتش النهاردة',
        done,
        due: !done,
      };
    }
    default:
      return null;
  }
}

/** Body of one Home tile; the layout adapts to its grid size (w × h cells). */
export function HomeTileBody({
  tile,
  verse,
  profile,
  dailyCounts,
  peek,
}: {
  tile: HomeTileConfig;
  verse: VerseAssignmentRow | null;
  profile: UserProfile;
  dailyCounts?: HomeDailyCounts;
  peek?: HomePeek;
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

  if (meta.kind === 'peek') {
    const lines = peek?.lines ?? [];
    return (
      <View className="flex-1 gap-1.5 p-4">
        <Text className="text-start text-sm font-bold text-accent">
          {meta.title}
        </Text>
        {peek?.heading ? (
          <Text
            numberOfLines={1}
            className="text-start text-base font-bold text-foreground"
          >
            {peek.heading}
          </Text>
        ) : null}
        {lines.slice(0, h * 2 - 1).map((line, i) => (
          <Text
            key={i}
            numberOfLines={peek?.heading ? Math.max(1, h * 2 - 2) : 1}
            className="text-start text-sm text-muted-foreground"
          >
            {line}
          </Text>
        ))}
      </View>
    );
  }

  const status = resolveToolStatus(tile.id, dailyCounts);

  const icon = (
    <View className="h-11 w-11 items-center justify-center rounded-xl bg-muted">
      <Icon
        as={meta.icon}
        size={h >= 2 && w >= 2 ? 26 : 22}
        className="text-accent"
      />
    </View>
  );

  // 1×1: icon only (the title is still the accessibility label of the tile),
  // plus an 8px accent dot when today's action is due (HOME-04, 06-UI-SPEC.md).
  if (w === 1) {
    return (
      <View className="flex-1 items-center justify-center">
        {icon}
        {status?.due ? (
          <View
            accessibilityLabel="مطلوب النهاردة"
            className="absolute h-2 w-2 rounded-full bg-accent"
            style={{ top: 8, end: 8 }}
          />
        ) : null}
      </View>
    );
  }

  const showSubtitle = (w >= 3 || h >= 2) && !status;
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
        {status ? (
          status.done ? (
            <Text
              numberOfLines={1}
              className="text-start text-sm font-bold text-accent"
            >
              {status.label}
            </Text>
          ) : (
            <View className="self-start rounded-lg bg-muted px-2 py-1">
              <Text
                numberOfLines={1}
                className="text-start text-sm font-bold text-foreground"
              >
                {status.label}
              </Text>
            </View>
          )
        ) : showSubtitle ? (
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
