import { personalize } from '@roi/shared';
import { useState } from 'react';
import { View, type LayoutChangeEvent, type TextLayoutEvent } from 'react-native';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import type { VerseAssignmentRow } from '../leyaana/assignments';
import type { HomeTileConfig, UserProfile } from '../profile/repository';
import type { HomePeek } from './daily';
import { Scripture } from '../scripture/scripture';
import { HOME_REGISTRY } from './registry';
import { S } from './strings';

export interface HomeDailyCounts {
  memorizeDueCount: number;
  intercessionDueCount: number;
  gratitudeDoneToday: boolean;
}

/** Card chrome shared by the normal grid and the editor; fills its grid rect. */
export const TILE_CARD =
  'flex-1 overflow-hidden rounded-2xl border border-border bg-card';

/**
 * Clamp text to the whole lines that fit the space left in the tile, so it ends in "…" at
 * the card's edge at any size. First pass renders unclamped inside an overflow-hidden box;
 * onLayout/onTextLayout then give the box and line heights.
 */
function useFitLines() {
  const [boxH, setBoxH] = useState(0);
  const [lineH, setLineH] = useState(0);
  /** Lines (or one-line rows `gap` apart) that fit; undefined until measured. */
  const fit = (gap = 0) =>
    boxH && lineH ? Math.max(1, Math.floor((boxH + gap) / (lineH + gap))) : undefined;
  return {
    fit,
    onLayout: (e: LayoutChangeEvent) => setBoxH(e.nativeEvent.layout.height),
    onTextLayout: (e: TextLayoutEvent) => {
      const first = e.nativeEvent.lines[0];
      if (first && first.height !== lineH) setLineH(first.height);
    },
  };
}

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
          ? S.memorizeDue(dailyCounts.memorizeDueCount)
          : S.memorizeDone,
        done: !due,
        due,
      };
    }
    case 'intercession': {
      const due = dailyCounts.intercessionDueCount > 0;
      return {
        label: due
          ? S.intercessionDue(dailyCounts.intercessionDueCount)
          : S.intercessionDone,
        done: !due,
        due,
      };
    }
    case 'gratitude': {
      const done = dailyCounts.gratitudeDoneToday;
      return {
        label: done ? S.gratitudeDone : S.gratitudeDue,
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

  // A peek tile with nothing to show yet (e.g. no reading plan) falls back to the icon card.
  const asTool = meta.kind === 'tool' || (meta.kind === 'peek' && !peek && meta.emptyAsTool);
  if (!asTool) {
    return (
      <ContentTileBody tile={tile} verse={verse} profile={profile} peek={peek} />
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
            accessibilityLabel={S.dueToday}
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

/** Verse and peek tiles: title on top, then as much text as the card's size holds. */
function ContentTileBody({
  tile,
  verse,
  profile,
  peek,
}: {
  tile: HomeTileConfig;
  verse: VerseAssignmentRow | null;
  profile: UserProfile;
  peek?: HomePeek;
}) {
  const meta = HOME_REGISTRY[tile.id];
  const { fit, onLayout, onTextLayout } = useFitLines();
  // Small cards get smaller type so a useful amount of text still shows.
  const compact = (tile.w ?? 4) <= 2 || (tile.h ?? 1) <= 1;
  const bodyText = compact ? 'text-sm' : 'text-base leading-relaxed';

  let body;
  if (meta.kind === 'verse') {
    body = verse ? (
      <Scripture
        numberOfLines={fit()}
        onTextLayout={onTextLayout}
        className="text-start"
        style={compact ? { fontSize: 15, lineHeight: 24 } : undefined}
      >
        {personalize({ text: verse.text, textFemale: verse.textFemale }, profile)}
      </Scripture>
    ) : (
      <Text className={`text-start text-muted-foreground ${bodyText}`}>
        {S.openLeyaanaForVerse}
      </Text>
    );
  } else if (peek?.heading) {
    // Article (name / blessing): one paragraph, clamped to the space left.
    body = (
      <Text
        numberOfLines={fit()}
        onTextLayout={onTextLayout}
        className={`text-start text-muted-foreground ${bodyText}`}
      >
        {peek.lines.join(' ')}
      </Text>
    );
  } else {
    // List (prayers): one line per item, as many items as fit.
    const lines = peek?.lines ?? [];
    const shown = fit(6) ?? lines.length;
    body = (
      <View className="gap-1.5">
        {lines.slice(0, shown).map((line, i) => (
          <Text
            key={i}
            numberOfLines={1}
            onTextLayout={i === 0 ? onTextLayout : undefined}
            className={`text-start text-muted-foreground ${compact ? 'text-sm' : 'text-base'}`}
          >
            {line}
          </Text>
        ))}
      </View>
    );
  }

  return (
    <View className={`flex-1 gap-1.5 ${compact ? 'p-3' : 'p-4'}`}>
      <Text numberOfLines={1} className="text-start text-sm font-bold text-accent">
        {meta.title}
      </Text>
      {peek?.heading ? (
        <Text
          numberOfLines={1}
          className={`text-start font-bold text-foreground ${compact ? 'text-sm' : 'text-base'}`}
        >
          {peek.heading}
        </Text>
      ) : null}
      <View className="flex-1 overflow-hidden" onLayout={onLayout}>
        {body}
      </View>
      {peek?.progress ? (
        <View className="gap-1">
          <View className="h-1.5 flex-row overflow-hidden rounded-full bg-muted">
            <View
              className="rounded-full bg-accent"
              style={{
                width: `${Math.round(Math.max(0, Math.min(1, peek.progress.value)) * 100)}%`,
              }}
            />
          </View>
          {compact ? null : (
            <Text numberOfLines={1} className="text-start text-xs text-muted-foreground">
              {peek.progress.label}
            </Text>
          )}
        </View>
      ) : null}
      {meta.kind === 'verse' && verse ? (
        <Text numberOfLines={1} className="text-start text-sm text-muted-foreground">
          {verse.ref}
        </Text>
      ) : null}
    </View>
  );
}
