import { personalize } from '@roi/shared';
import { useAppearance } from '@/hooks/use-appearance';
import { useFocusEffect } from 'expo-router';
import { Copy, History, Star } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from '@/components/SafeAreaView';

import { BackButton } from '../../components/BackButton';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ROUTES } from '@/constants/app';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/constants/theme';
import { db, deviceClock } from '@/features/db/client';
import {
  CopyVerseDialog,
  type CopyVerseTarget,
} from '@/features/leyaana/CopyVerseDialog';
import {
  CopiedToast,
  formatPeriodBadge,
  useCopiedToast,
} from '@/features/leyaana/LeyaanaScreen';
import {
  favoriteId,
  listLiveFavoriteIds,
  listVerseHistory,
  toggleFavorite,
  type VerseAssignmentRow,
} from '@/features/leyaana/assignments';
import {
  formatVerseForCopy,
  needsRecipientPrompt,
} from '@/features/leyaana/copy';
import { S } from '@/features/leyaana/strings';
import { useProfile } from '@/features/profile/context';
import { uiCopy } from '@/features/profile/ui-copy';
import { Scripture } from '@/features/scripture/scripture';
import { useContentVersion } from '@/features/sync/ContentGate';
import L from '@/locales';

/**
 * السجل route (/leyaana/history):
 * Lists past weekly & monthly assigned verse snapshots newest-first, surviving content edits/soft-deletes (ME-03).
 */
export default function LeyaanaHistoryRoute() {
  const { profile } = useProfile();
  const contentVersion = useContentVersion();
  const { colors } = useAppearance();
  const accentHex = colors.accent;

  const [refreshTick, setRefreshTick] = useState(0);
  const [copyDialogVerse, setCopyDialogVerse] =
    useState<CopyVerseTarget | null>(null);
  const { copiedVisible, copyTextToClipboard } = useCopiedToast();

  const refresh = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const rows = useMemo(() => {
    void refreshTick;
    void contentVersion;
    return listVerseHistory(db);
  }, [refreshTick, contentVersion]);

  const favoriteIds = useMemo(() => {
    void refreshTick;
    void contentVersion;
    return new Set(listLiveFavoriteIds(db));
  }, [refreshTick, contentVersion]);

  const handleCopy = useCallback(
    (row: VerseAssignmentRow) => {
      const target: CopyVerseTarget = {
        ref: row.ref,
        text: row.text,
        textFemale: row.textFemale,
      };
      if (needsRecipientPrompt(target)) {
        setCopyDialogVerse(target);
        return;
      }
      void copyTextToClipboard(formatVerseForCopy(target, profile));
    },
    [copyTextToClipboard, profile],
  );

  const longPressHint = uiCopy('leyaanaLongPressHint', profile.gender);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-3 px-6 py-4">
        <BackButton fallback={ROUTES.leyaana} label={S.backToLeyaana} />
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="text-start text-xl font-bold text-foreground"
        >
          {S.historyTitle}
        </Text>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerClassName="flex-grow gap-4 px-6 pb-10 pt-2"
        ListEmptyComponent={
          <View className="items-center gap-3 rounded-2xl border border-border bg-card p-6">
            <Icon as={History} size={28} className="text-accent" />
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-center text-xl font-bold text-foreground"
            >
              {L.emptyHistoryTitle}
            </Text>
            <Text className="text-center text-base text-muted-foreground">
              {uiCopy('leyaanaEmptyHistoryBody', profile.gender)}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isStarred = favoriteIds.has(
            favoriteId('public', 'verse', item.verseId),
          );
          const badge =
            item.periodType === 'daily'
              ? L.dailyVerseBadge
              : item.periodType === 'weekly'
                ? L.weeklyVerseBadge
                : L.monthlyVerseBadge;
          const periodRange = formatPeriodBadge(
            item.periodType,
            item.periodKey,
          );
          const rendered = personalize(
            { text: item.text, textFemale: item.textFemale },
            profile,
          );

          return (
            <View className="gap-3 rounded-2xl border border-border bg-card p-6">
              <View className="flex-row flex-wrap items-center justify-between gap-2">
                <Text className="text-start text-sm font-bold text-accent">
                  {badge}
                </Text>
                <Text className="text-start text-sm text-muted-foreground">
                  {periodRange}
                </Text>
              </View>

              <Pressable
                onLongPress={() => handleCopy(item)}
                accessibilityRole="button"
                accessibilityLabel={`${badge} — ${longPressHint}`}
                className="gap-2"
              >
                <Scripture className="text-start">{rendered}</Scripture>
                <Text className="text-start text-sm text-muted-foreground">
                  {item.ref}
                </Text>
              </Pressable>

              <View className="flex-row items-center justify-between gap-2 border-t border-border pt-3">
                <Text className="text-start text-sm text-muted-foreground">
                  {longPressHint}
                </Text>
                <View className="flex-row items-center gap-1">
                  <Pressable
                    onPress={() => {
                      toggleFavorite(db, deviceClock, {
                        source: 'public',
                        kind: 'verse',
                        itemId: item.verseId,
                      });
                      refresh();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isStarred ? S.removeFavorite : S.addFavorite
                    }
                    accessibilityState={{ selected: isStarred }}
                    className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                  >
                    <Icon
                      as={Star}
                      size={20}
                      color={isStarred ? accentHex : undefined}
                      fill={isStarred ? accentHex : 'transparent'}
                      className={
                        isStarred ? 'text-accent' : 'text-muted-foreground'
                      }
                    />
                  </Pressable>
                  <Pressable
                    onPress={() => handleCopy(item)}
                    accessibilityRole="button"
                    accessibilityLabel={S.copyVerse}
                    className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                  >
                    <Icon
                      as={Copy}
                      size={20}
                      className="text-muted-foreground"
                    />
                  </Pressable>
                </View>
              </View>
            </View>
          );
        }}
      />

      <CopyVerseDialog
        open={copyDialogVerse !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCopyDialogVerse(null);
          }
        }}
        verse={copyDialogVerse}
        profile={profile}
        onCopy={(formatted) => {
          void copyTextToClipboard(formatted);
        }}
      />

      <CopiedToast visible={copiedVisible} />
    </SafeAreaView>
  );
}
