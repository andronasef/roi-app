import { localDateKey } from '@roi/shared';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';

import { BackButton } from '../../components/BackButton';
import { SafeAreaView } from '../../components/SafeAreaView';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { db, deviceClock } from '../db/client';
import { ChapterGroups } from './ChapterGroups';
import { planTitle } from './models';
import { getPlanWithProgress, setChaptersRead } from './repository';
import { addDays, type ChapterRef } from './schedule';
import { S, formatKey } from './strings';

function load(id: string | undefined) {
  return id ? getPlanWithProgress(db, id, new Date(deviceClock.now())) : null;
}

/** «الخطة كلها»: every day of one attempt; tap a chapter to mark it. Opens scrolled to today. */
export function FullScheduleScreen() {
  const { plan: planId } = useLocalSearchParams<{ plan?: string }>();
  const [data, setData] = useState(() => load(planId));
  const listRef = useRef<FlatList<ChapterRef[]>>(null);

  useFocusEffect(
    useCallback(() => {
      setData(load(planId));
    }, [planId]),
  );

  const todayIndex = data ? data.info.dayIndex : -1;
  const days = data?.info.schedule.length ?? 0;
  useEffect(() => {
    if (todayIndex <= 0 || todayIndex >= days) return;
    const t = setTimeout(
      () => listRef.current?.scrollToIndex({ index: todayIndex, animated: false }),
      50,
    );
    return () => clearTimeout(t);
    // Only on open: later reloads (marking chapters) must not jump the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (x: ChapterRef, read: boolean) => {
    if (!data) return;
    setChaptersRead(db, deviceClock, data.plan.id, [x], read);
    setData(load(planId));
  };

  const todayKey = localDateKey(new Date(deviceClock.now()));

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-1 border-b border-border px-4 py-3">
        <BackButton className="" />
        <View className="flex-1">
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="text-start text-xl font-bold text-foreground"
          >
            {S.scheduleTitle}
          </Text>
          {data ? (
            <Text numberOfLines={1} className="text-start text-sm text-muted-foreground">
              {planTitle(data.plan)}
            </Text>
          ) : null}
        </View>
      </View>

      {data ? (
        <FlatList
          ref={listRef}
          data={data.info.schedule}
          keyExtractor={(_, i) => String(i)}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-3 px-6 py-6"
          initialNumToRender={Math.min(days, Math.max(12, todayIndex + 6))}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
            setTimeout(
              () => listRef.current?.scrollToIndex({ index, animated: false }),
              100,
            );
          }}
          ListHeaderComponent={
            <Text className="pb-1 text-start text-sm text-muted-foreground">
              {S.scheduleHint}
            </Text>
          }
          renderItem={({ item, index }) => {
            const dateKey = addDays(data.plan.startDate, index);
            const isToday = dateKey === todayKey;
            return (
              <View
                className={`gap-3 rounded-2xl border bg-card p-4 ${
                  isToday ? 'border-primary' : 'border-border'
                }`}
              >
                <View className="flex-row flex-wrap items-center gap-2">
                  <Text className="text-start text-base font-bold text-foreground">
                    {S.dayLabel(index + 1)}
                  </Text>
                  <Text className="text-start text-sm text-muted-foreground">
                    {formatKey(dateKey)}
                  </Text>
                  {isToday ? (
                    <View className="rounded-lg bg-muted px-2 py-0.5">
                      <Text className="text-xs font-bold text-accent">{S.todayTag}</Text>
                    </View>
                  ) : null}
                </View>
                {item.length ? (
                  <ChapterGroups
                    dense
                    chapters={item}
                    readKeys={data.readKeys}
                    onToggle={toggle}
                  />
                ) : (
                  <Text className="text-start text-sm text-muted-foreground">{S.restDay}</Text>
                )}
              </View>
            );
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}
