import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';

import { BackButton } from '../../components/BackButton';
import { SafeAreaView } from '../../components/SafeAreaView';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { localDigits } from '../../lib/i18n/language';
import { db, deviceClock } from '../db/client';
import { fetchBibleChapter, type ChapterVerse } from '../leyaana/bible-search';
import { Scripture } from '../scripture/scripture';
import { BOOKS } from './books';
import { getPlanWithProgress, setChaptersRead } from './repository';
import { chapterKey } from './schedule';
import { S, bookName } from './strings';

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; verses: ChapterVerse[] };

/** Result of the request for `key` (`b:c:attempt`); an older key means still loading. */
type Loaded = { key: string; state: LoadState };

function toInt(v: string | undefined): number {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) ? n : -1;
}

/**
 * Optional reader for one chapter of an attempt (opened from the book icon). The text
 * comes from the internet on demand (Van Dyck in Arabic, KJV in English), so it needs a
 * connection; marking the chapter works either way.
 */
export function ChapterReaderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ plan?: string; b?: string; c?: string }>();
  const planId = params.plan ?? '';
  const b = toInt(params.b);
  const c = toInt(params.c);
  const valid = Boolean(BOOKS[b]) && c >= 1 && c <= (BOOKS[b]?.v.length ?? 0);
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${b}:${c}:${attempt}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const state: LoadState = !valid
    ? { status: 'error' }
    : loaded?.key === requestKey
      ? loaded.state
      : { status: 'loading' };
  const [data, setData] = useState(() =>
    getPlanWithProgress(db, planId, new Date(deviceClock.now())),
  );

  useEffect(() => {
    if (!valid) return;
    let active = true;
    fetchBibleChapter(BOOKS[b]!.en, c)
      .then((verses) => {
        if (active) setLoaded({ key: requestKey, state: { status: 'ready', verses } });
      })
      .catch(() => {
        if (active) setLoaded({ key: requestKey, state: { status: 'error' } });
      });
    return () => {
      active = false;
    };
  }, [b, c, valid, requestKey]);

  const label = valid ? `${bookName(b)} ${localDigits(c)}` : '';
  const read = data?.readKeys.has(chapterKey({ b, c })) ?? false;

  // The chapter after this one in the attempt's order (skips nothing: read ones too).
  const next = useMemo(() => {
    const flat = data?.info.schedule.flat() ?? [];
    const i = flat.findIndex((x) => x.b === b && x.c === c);
    return i >= 0 ? (flat[i + 1] ?? null) : null;
  }, [data, b, c]);

  const toggleRead = useCallback(() => {
    if (!data || !valid) return;
    setChaptersRead(db, deviceClock, data.plan.id, [{ b, c }], !read);
    setData(getPlanWithProgress(db, planId, new Date(deviceClock.now())));
  }, [data, valid, b, c, read, planId]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-1 border-b border-border px-4 py-3">
        <BackButton className="" />
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="flex-1 text-start text-xl font-bold text-foreground"
        >
          {label}
        </Text>
      </View>

      <ScrollView
        key={`${b}:${c}`}
        className="flex-1"
        contentContainerClassName="gap-4 px-6 py-6"
        keyboardShouldPersistTaps="handled"
      >
        {state.status === 'loading' ? (
          <View className="items-center gap-3 py-12">
            <ActivityIndicator />
            <Text className="text-center text-sm text-muted-foreground">{S.readerLoading}</Text>
          </View>
        ) : state.status === 'error' ? (
          <View className="items-center gap-3 rounded-2xl border border-border bg-card p-6">
            <Text className="text-center text-base text-muted-foreground">{S.readerError}</Text>
            {valid ? (
              <Pressable
                onPress={() => setAttempt((n) => n + 1)}
                accessibilityRole="button"
                accessibilityLabel={S.readerRetry}
                className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-2"
              >
                <Text className="text-sm font-bold text-primary-foreground">{S.readerRetry}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View className="gap-3">
            {state.verses.map((v) => (
              <Scripture key={v.verse} className="text-start text-foreground">
                <Text className="text-sm font-bold text-accent">{`${localDigits(v.verse)} `}</Text>
                {v.text}
              </Scripture>
            ))}
            <Text className="pt-2 text-start text-xs text-muted-foreground">{S.readerSource}</Text>
          </View>
        )}
      </ScrollView>

      {data && valid ? (
        <View className="gap-2 border-t border-border px-6 py-3">
          <Pressable
            onPress={toggleRead}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: read }}
            accessibilityLabel={S.readerMark}
            className={`min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl px-6 py-3 ${
              read ? 'border border-primary bg-card' : 'bg-primary'
            }`}
          >
            {read ? <Icon as={Check} size={18} className="text-accent" /> : null}
            <Text
              className={`text-sm font-bold ${read ? 'text-accent' : 'text-primary-foreground'}`}
            >
              {read ? S.readerMarked : S.readerMark}
            </Text>
          </Pressable>
          {next ? (
            <Pressable
              onPress={() => router.setParams({ b: String(next.b), c: String(next.c) })}
              accessibilityRole="button"
              accessibilityLabel={S.readerNext(`${bookName(next.b)} ${localDigits(next.c)}`)}
              className="min-h-[44px] items-center justify-center rounded-xl border border-border px-6 py-2"
            >
              <Text className="text-sm font-bold text-foreground">
                {S.readerNext(`${bookName(next.b)} ${localDigits(next.c)}`)}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </SafeAreaView>
  );
}
