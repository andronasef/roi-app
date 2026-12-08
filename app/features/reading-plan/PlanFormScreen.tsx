import { localDateKey } from '@roi/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';

import { BackButton } from '../../components/BackButton';
import { SafeAreaView } from '../../components/SafeAreaView';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { localDigits } from '../../lib/i18n/language';
import { db, deviceClock } from '../db/client';
import { ArabicDatePickerModal } from '../gratitude/ArabicPickers';
import { BOOKS, OT } from './books';
import { DAY_PRESETS, MAX_DAYS, MIN_DAYS } from './models';
import { createPlan, getPlan, updatePlan } from './repository';
import { addDays, ALL_BOOKS, chapterCount, NT_BOOKS, OT_BOOKS, scopeOf } from './schedule';
import { S, bookName, formatKey, localDecimal } from './strings';

const PRESET_LABELS: Record<(typeof DAY_PRESETS)[number], string> = {
  7: S.dayPresetWeek,
  30: S.dayPresetMonth,
  90: S.dayPreset3Months,
  365: S.dayPresetYear,
};

/** "٣٦٥" / "365" → 365 (Arabic-Indic and Persian digits accepted). */
export function parseDays(text: string): number {
  const ascii = text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[^0-9]/g, '');
  return ascii ? Number.parseInt(ascii, 10) : Number.NaN;
}

function Chip({
  label,
  on,
  onPress,
  a11y,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  a11y?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={a11y ?? label}
      className={`min-h-[40px] items-center justify-center rounded-full border px-3 ${
        on ? 'border-primary bg-primary' : 'border-border bg-card'
      }`}
    >
      <Text
        className={`text-sm font-bold ${on ? 'text-primary-foreground' : 'text-foreground'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * New / edit / «ابدأها من جديد» form for a reading-plan attempt (a full route, so the
 * date picker never stacks on another dialog). Editing keeps every read mark.
 */
export function PlanFormScreen() {
  const router = useRouter();
  const { id, copy } = useLocalSearchParams<{ id?: string; copy?: string }>();
  const todayKey = localDateKey(new Date(deviceClock.now()));
  const editing = id ? getPlan(db, id) : null;
  const source = editing ?? (copy ? getPlan(db, copy) : null);

  const [books, setBooks] = useState<Set<number>>(
    () => new Set(source?.books ?? ALL_BOOKS),
  );
  const [daysText, setDaysText] = useState(() => localDigits(source?.days ?? 365));
  const [startDate, setStartDate] = useState(() => editing?.startDate ?? todayKey);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const days = parseDays(daysText);
  const daysValid = Number.isInteger(days) && days >= MIN_DAYS && days <= MAX_DAYS;
  const sortedBooks = useMemo(() => [...books].sort((a, b) => a - b), [books]);
  const scope = scopeOf(sortedBooks);
  const total = chapterCount(sortedBooks);

  const title = editing ? S.editPlan : copy ? S.restartPlan : S.newPlan;
  const summary =
    total > 0
      ? S.summary(
          S.chapters(total),
          daysValid ? localDecimal(total / days) : null,
          daysValid ? formatKey(addDays(startDate, days - 1)) : null,
        )
      : null;

  const setScope = (next: readonly number[]) => setBooks(new Set(next));
  const toggleBook = (b: number) =>
    setBooks((prev) => {
      const next = new Set(prev);
      if (next.has(b)) next.delete(b);
      else next.add(b);
      return next;
    });

  const save = () => {
    setSubmitted(true);
    if (sortedBooks.length === 0 || !daysValid) return;
    const input = { books: sortedBooks, days, startDate };
    if (editing) updatePlan(db, deviceClock, editing.id, input);
    else createPlan(db, deviceClock, input);
    router.back();
  };

  const bookChips = (list: readonly number[]) => (
    <View className="flex-row flex-wrap gap-2">
      {list.map((b) => {
        const on = books.has(b);
        const name = bookName(b);
        return (
          <Chip
            key={b}
            label={name}
            on={on}
            a11y={S.bookSelectedA11y(name, on)}
            onPress={() => toggleBook(b)}
          />
        );
      })}
    </View>
  );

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
          {title}
        </Text>
      </View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-6 px-6 py-6"
          keyboardShouldPersistTaps="handled"
        >
          <Text className="text-start text-base text-muted-foreground">{S.formIntro}</Text>

          <View className="gap-3">
            <Text accessibilityRole="header" className="text-start text-lg font-bold text-foreground">
              {S.whatToRead}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Chip label={S.scopeAll} on={scope === 'all'} onPress={() => setScope(ALL_BOOKS)} />
              <Chip label={S.scopeOt} on={scope === 'ot'} onPress={() => setScope(OT_BOOKS)} />
              <Chip label={S.scopeNt} on={scope === 'nt'} onPress={() => setScope(NT_BOOKS)} />
              {books.size > 0 ? (
                <Pressable
                  onPress={() => setScope([])}
                  accessibilityRole="button"
                  accessibilityLabel={S.scopeNone}
                  className="min-h-[40px] items-center justify-center rounded-full px-3"
                >
                  <Text className="text-sm font-bold text-muted-foreground">{S.scopeNone}</Text>
                </Pressable>
              ) : null}
            </View>
            <Text className="text-start text-sm font-bold text-muted-foreground">{S.scopeOt}</Text>
            {bookChips(BOOKS.slice(0, OT).map((_, i) => i))}
            <Text className="text-start text-sm font-bold text-muted-foreground">{S.scopeNt}</Text>
            {bookChips(BOOKS.slice(OT).map((_, i) => OT + i))}
            {submitted && books.size === 0 ? (
              <Text className="text-start text-sm text-destructive">{S.errNoBooks}</Text>
            ) : null}
          </View>

          <View className="gap-3">
            <Text accessibilityRole="header" className="text-start text-lg font-bold text-foreground">
              {S.howManyDays}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {DAY_PRESETS.map((d) => (
                <Chip
                  key={d}
                  label={PRESET_LABELS[d]}
                  on={days === d}
                  onPress={() => setDaysText(localDigits(d))}
                />
              ))}
            </View>
            <View className="flex-row items-center gap-3">
              <TextInput
                value={daysText}
                onChangeText={setDaysText}
                keyboardType="number-pad"
                maxLength={5}
                accessibilityLabel={S.daysInputA11y}
                className="min-h-[44px] w-28 rounded-xl border border-input bg-card px-4 text-center text-base text-foreground"
              />
              <Text className="text-start text-base text-muted-foreground">
                {daysValid ? S.days(days) : ''}
              </Text>
            </View>
            {(submitted || daysText.length > 0) && !daysValid ? (
              <Text className="text-start text-sm text-destructive">{S.errDays}</Text>
            ) : null}
          </View>

          <View className="gap-3">
            <Text accessibilityRole="header" className="text-start text-lg font-bold text-foreground">
              {S.startWhen}
            </Text>
            <Pressable
              onPress={() => setPickerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`${S.startDateA11y}${S.listSep}${formatKey(startDate)}`}
              className="min-h-[44px] flex-row items-center gap-3 self-start rounded-xl border border-border bg-card px-4 py-3"
            >
              <Icon as={CalendarDays} size={18} className="text-accent" />
              <Text className="text-start text-base font-bold text-foreground">
                {formatKey(startDate)}
              </Text>
            </Pressable>
          </View>

          {summary ? (
            <View className="rounded-2xl border border-border bg-card p-4">
              <Text className="text-start text-sm text-foreground">{summary}</Text>
            </View>
          ) : null}

          <View className="flex-row gap-3">
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel={S.cancel}
              className="min-h-[44px] flex-1 items-center justify-center rounded-xl border border-border px-4 py-3"
            >
              <Text className="text-sm font-bold text-foreground">{S.cancel}</Text>
            </Pressable>
            <Pressable
              onPress={save}
              accessibilityRole="button"
              accessibilityLabel={editing ? S.saveButton : S.startButton}
              className="min-h-[44px] flex-1 items-center justify-center rounded-xl bg-primary px-4 py-3"
            >
              <Text className="text-sm font-bold text-primary-foreground">
                {editing ? S.saveButton : S.startButton}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <ArabicDatePickerModal
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        initialDate={startDate}
        maxLocalDate={addDays(todayKey, 365)}
        title={S.pickStartTitle}
        onConfirm={(picked) => setStartDate(picked)}
      />
    </SafeAreaView>
  );
}
