import { localDateKey } from '@roi/shared';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  Pin,
  Plus,
} from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from '@/components/SafeAreaView';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { ROUTES } from '../../constants/app';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { formatLocalDate, isRtlUi } from '../../lib/i18n/language';
import { db, deviceClock } from '../db/client';
import { useProfile } from '../profile/context';
import {
  DeletePrayerDialog,
  MarkAnsweredDialog,
  PrayerFormDialog,
  PrayerMenuDialog,
  PrayNoteDialog,
  type PrayerFormValues,
} from './IntercessionDialogs';
import {
  DEFAULT_PERSON_LABEL,
  normalizePersonKey,
  type PersonWithStats,
  type PrayerWithStats,
} from './models';
import {
  createPerson,
  createPrayer,
  deletePrayer,
  listPeopleWithStats,
  listPrayersWithStats,
  logBatchPrayed,
  logPrayerWithNote,
  markPrayerAnswered,
  reopenPrayer,
  togglePinPrayer,
  updatePrayer,
} from './repository';
import { INTERCESSION_STRINGS as S } from './strings';

// Back points toward the start side (lucide icons don't mirror in RTL).
const BACK_ICON = isRtlUi() ? ArrowRight : ArrowLeft;

function formatDateKey(dateKey: string | null, fallbackMs: number): string {
  const match = dateKey ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey) : null;
  return formatLocalDate(
    match
      ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
      : new Date(fallbackMs),
  );
}

/**
 * Person-grouped prayer detail with صليت لكلهم and collapsible المكتمل (INT-03, INT-06).
 */
export function PersonDetailScreen() {
  const router = useRouter();
  const { profile } = useProfile();
  const { id, name } = useLocalSearchParams<{ id?: string; name?: string }>();
  const personName = name?.trim() || DEFAULT_PERSON_LABEL;
  const personKey = normalizePersonKey(personName);

  const [people, setPeople] = useState<PersonWithStats[]>([]);
  const [person, setPerson] = useState<PersonWithStats | null>(null);
  const [prayers, setPrayers] = useState<PrayerWithStats[]>([]);
  const [completedOpen, setCompletedOpen] = useState(false);
  const [batchOpen, setBatchOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [prayNoteTarget, setPrayNoteTarget] =
    useState<PrayerWithStats | null>(null);
  const [menuTarget, setMenuTarget] = useState<PrayerWithStats | null>(null);
  const [editTarget, setEditTarget] = useState<PrayerWithStats | null>(null);
  const [answerTarget, setAnswerTarget] = useState<PrayerWithStats | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<PrayerWithStats | null>(
    null,
  );

  const reload = useCallback(() => {
    const allPeople = listPeopleWithStats(db);
    setPeople(allPeople);
    const matchedPerson =
      (id ? allPeople.find((p) => p.id === id) : undefined) ??
      allPeople.find((p) => normalizePersonKey(p.name) === personKey) ??
      null;
    setPerson(matchedPerson);
    setPrayers(
      listPrayersWithStats(db).filter((prayer) =>
        id && prayer.personId
          ? prayer.personId === id
          : normalizePersonKey(prayer.personName) === personKey,
      ),
    );
  }, [id, personKey]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const todayKey = localDateKey(new Date(deviceClock.now()));
  const active = useMemo(
    () =>
      prayers
        .filter((prayer) => prayer.answeredAt === null)
        .sort((a, b) => a.createdAt - b.createdAt),
    [prayers],
  );
  const answered = useMemo(
    () =>
      prayers
        .filter((prayer) => prayer.answeredAt !== null)
        .sort((a, b) => (b.answeredAt ?? 0) - (a.answeredAt ?? 0)),
    [prayers],
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center justify-between gap-2 border-b border-border px-4 py-3">
        <View className="flex-1 flex-row items-center gap-1">
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={S.back}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
          >
            <Icon as={BACK_ICON} size={22} className="text-foreground" />
          </Pressable>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            numberOfLines={1}
            className="flex-1 text-start text-xl font-bold text-foreground"
          >
            {personName}
          </Text>
        </View>
        {active.length > 0 ? (
          <Pressable
            onPress={() => setBatchOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={S.prayedForAll}
            className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2"
          >
            <Text className="text-sm font-bold text-primary-foreground">
              {S.prayedForAll}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="gap-4 px-6 py-4 pb-16"
      >
        {person?.note ? (
          <View className="rounded-2xl border border-border bg-card p-4">
            <Text className="text-start text-sm text-muted-foreground">
              {person.note}
            </Text>
          </View>
        ) : null}

        <Pressable
          onPress={() => setCreateOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={S.addPrayer}
          className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3"
        >
          <Text className="text-sm font-bold text-primary-foreground">
            {S.addPrayer}
          </Text>
          <Icon as={Plus} size={18} className="text-primary-foreground" />
        </Pressable>

        {active.length === 0 ? (
          <View className="items-center gap-2 rounded-2xl border border-border bg-card p-6 py-8">
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-center text-xl font-bold text-foreground"
            >
              {S.noActivePrayers}
            </Text>
          </View>
        ) : (
          active.map((prayer) => (
            <View
              key={prayer.id}
              className="gap-4 rounded-2xl border border-border bg-card p-4"
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-1 flex-row items-center gap-2">
                  {prayer.pinnedAt !== null ? (
                    <Icon as={Pin} size={16} className="text-accent" />
                  ) : null}
                  {prayer.lastPrayedLocalDate === todayKey ? (
                    <View className="rounded-lg bg-muted px-2 py-1">
                      <Text className="text-sm text-muted-foreground">
                        {S.prayedToday}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => setMenuTarget(prayer)}
                  accessibilityRole="button"
                  accessibilityLabel={S.prayerOptions}
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                >
                  <Icon
                    as={MoreVertical}
                    size={18}
                    className="text-muted-foreground"
                  />
                </Pressable>
              </View>

              <Pressable
                onPress={() =>
                  router.push({
                    pathname: ROUTES.intercessionPrayer,
                    params: { id: prayer.id },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel={S.prayerDetails}
                className="min-h-[44px] justify-center"
              >
                <Text className="text-start text-base text-foreground">
                  {prayer.body}
                </Text>
              </Pressable>

              <View className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 text-start text-sm text-muted-foreground">
                  {`${S.since(formatDateKey(prayer.sinceLocalDate, prayer.createdAt))} • ${S.prayedCount(prayer.prayedCount)}`}
                </Text>
                <Pressable
                  onPress={() => setPrayNoteTarget(prayer)}
                  accessibilityRole="button"
                  accessibilityLabel={S.prayed}
                  className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2"
                >
                  <Text className="text-sm font-bold text-primary-foreground">
                    {S.prayed}
                  </Text>
                </Pressable>
              </View>
            </View>
          ))
        )}

        {answered.length > 0 ? (
          <View className="gap-4">
            <Pressable
              onPress={() => setCompletedOpen((prev) => !prev)}
              accessibilityRole="button"
              accessibilityState={{ expanded: completedOpen }}
              accessibilityLabel={S.completed(answered.length)}
              className="min-h-[44px] flex-row items-center justify-between rounded-2xl border border-border bg-card px-4"
            >
              <Text className="text-start text-base font-bold text-foreground">
                {S.completed(answered.length)}
              </Text>
              <Icon
                as={completedOpen ? ChevronUp : ChevronDown}
                size={20}
                className="text-muted-foreground"
              />
            </Pressable>

            {completedOpen
              ? answered.map((prayer) => (
                  <View
                    key={prayer.id}
                    className="gap-4 rounded-2xl border border-border bg-card p-4"
                  >
                    <Text className="text-start text-base text-foreground">
                      {prayer.body}
                    </Text>
                    {prayer.outcome ? (
                      <View className="rounded-xl bg-muted/50 p-4">
                        <Text className="text-start text-sm text-foreground">
                          {prayer.outcome}
                        </Text>
                      </View>
                    ) : null}
                    <Pressable
                      onPress={() => {
                        reopenPrayer(db, deviceClock, prayer.id);
                        reload();
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={S.reopen}
                      className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
                    >
                      <Text className="text-sm font-bold text-foreground">
                        {S.reopen}
                      </Text>
                    </Pressable>
                  </View>
                ))
              : null}
          </View>
        ) : null}
      </ScrollView>

      <PrayNoteDialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        title={S.prayedForAll}
        onConfirm={(note) => {
          logBatchPrayed(
            db,
            deviceClock,
            active.map((prayer) => prayer.id),
            note,
          );
          reload();
        }}
      />

      <PrayNoteDialog
        open={prayNoteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPrayNoteTarget(null);
          }
        }}
        onConfirm={(note) => {
          if (prayNoteTarget) {
            logPrayerWithNote(db, deviceClock, prayNoteTarget.id, note);
            setPrayNoteTarget(null);
            reload();
          }
        }}
      />

      <PrayerMenuDialog
        open={menuTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setMenuTarget(null);
          }
        }}
        prayer={menuTarget}
        onTogglePin={(prayer) => {
          togglePinPrayer(db, deviceClock, prayer.id);
          reload();
        }}
        onEdit={setEditTarget}
        onMarkAnswered={setAnswerTarget}
        onDelete={setDeleteTarget}
      />

      <PrayerFormDialog
        open={createOpen || editTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setCreateOpen(false);
            setEditTarget(null);
          }
        }}
        editingPrayer={editTarget}
        people={people}
        initialPerson={
          editTarget
            ? null
            : { id: person?.id ?? id ?? null, name: person?.name ?? personName }
        }
        onQuickCreatePerson={(newName) => {
          const created = createPerson(db, deviceClock, { name: newName });
          reload();
          return {
            id: created.id,
            name: created.name,
            note: created.note,
            createdAt: created.createdAt,
            activeCount: 0,
            answeredCount: 0,
            lastPrayedAt: null,
          };
        }}
        todayKey={todayKey}
        onSave={(values: PrayerFormValues) => {
          if (editTarget) {
            updatePrayer(db, deviceClock, { id: editTarget.id, ...values });
          } else {
            createPrayer(db, deviceClock, values);
          }
          reload();
        }}
      />

      <MarkAnsweredDialog
        open={answerTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAnswerTarget(null);
          }
        }}
        onConfirm={(outcome) => {
          if (answerTarget) {
            markPrayerAnswered(db, deviceClock, answerTarget.id, outcome);
            setAnswerTarget(null);
            reload();
          }
        }}
      />

      <DeletePrayerDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteTarget(null);
          }
        }}
        gender={profile.gender}
        onConfirm={() => {
          if (deleteTarget) {
            deletePrayer(db, deviceClock, deleteTarget.id);
            setDeleteTarget(null);
            reload();
          }
        }}
      />
    </SafeAreaView>
  );
}
