import {
  cleanText,
  hasMeaningfulText,
  localDateKey,
  matches,
  normalizeArabic,
} from '@roi/shared';
import {
  Calendar,
  Check,
  ChevronDown,
  Edit3,
  Pin,
  Plus,
  Search,
  Trash2,
  User,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { formatLocalDate } from '../../lib/i18n/language';
import { ArabicDatePickerModal } from '../gratitude/ArabicPickers';
import type { Gender } from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import {
  PRAYER_SORTS,
  type PersonWithStats,
  type PrayerSort,
  type PrayerWithStats,
} from './models';
import { INTERCESSION_STRINGS as S } from './strings';

export interface PrayerFormValues {
  body: string;
  personId: string | null;
  personName: string | null;
  sinceLocalDate: string;
}

export interface PrayerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingPrayer: PrayerWithStats | null;
  people: readonly PersonWithStats[];
  initialPerson?: { id: string | null; name: string } | null;
  onQuickCreatePerson?: (name: string) => PersonWithStats | null;
  todayKey: string;
  onSave: (values: PrayerFormValues) => void;
}

function parseDateKey(dateKey: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    return new Date();
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Create or edit a prayer card (body required, searchable person picker from list, optional sinceLocalDate).
 */
export function PrayerFormDialog({
  open,
  onOpenChange,
  editingPrayer,
  people,
  initialPerson,
  onQuickCreatePerson,
  todayKey,
  onSave,
}: PrayerFormDialogProps) {
  const [body, setBody] = useState('');
  const [personId, setPersonId] = useState<string | null>(null);
  const [personName, setPersonName] = useState<string | null>(null);
  const [sinceLocalDate, setSinceLocalDate] = useState(todayKey);
  const [error, setError] = useState<string | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [personPickerOpen, setPersonPickerOpen] = useState(false);
  const [personSearch, setPersonSearch] = useState('');

  useEffect(() => {
    if (!open) {
      return;
    }
    setBody(editingPrayer?.body ?? '');
    if (editingPrayer) {
      setPersonId(editingPrayer.personId ?? null);
      setPersonName(editingPrayer.personName?.trim() || null);
    } else if (initialPerson) {
      setPersonId(initialPerson.id);
      setPersonName(initialPerson.name.trim() || null);
    } else {
      setPersonId(null);
      setPersonName(null);
    }
    setSinceLocalDate(editingPrayer?.sinceLocalDate ?? todayKey);
    setError(null);
    setPersonSearch('');
  }, [open, editingPrayer, initialPerson, todayKey]);

  const filteredPeople = useMemo(() => {
    const q = normalizeArabic(personSearch);
    if (!q) {
      return people;
    }
    return people.filter((p) => matches(p.name, personSearch));
  }, [people, personSearch]);

  const canQuickCreate = useMemo(() => {
    if (!onQuickCreatePerson) {
      return false;
    }
    const trimmed = cleanText(personSearch);
    if (!hasMeaningfulText(trimmed)) {
      return false;
    }
    const normalized = normalizeArabic(trimmed);
    return !people.some((p) => normalizeArabic(p.name) === normalized);
  }, [onQuickCreatePerson, people, personSearch]);

  const handleConfirm = () => {
    const trimmedBody = cleanText(body);
    if (!trimmedBody) {
      setError(S.emptyPrayerError);
      return;
    }
    onSave({
      body: trimmedBody,
      personId,
      personName: personName?.trim() || null,
      sinceLocalDate,
    });
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
              {editingPrayer ? S.editPrayerTitle : S.addPrayer}
            </DialogTitle>
          </DialogHeader>

          <View className="gap-4">
            <View className="gap-2">
              <Text className="text-start text-sm font-bold text-foreground">
                {S.prayerTextLabel}
              </Text>
              <TextInput
                value={body}
                onChangeText={(value) => {
                  setBody(value);
                  if (error) {
                    setError(null);
                  }
                }}
                placeholder={S.prayerPlaceholder}
                multiline
                textAlignVertical="top"
                accessibilityLabel={S.prayerTextLabel}
                className="min-h-[96px] rounded-xl border border-input bg-background p-4 text-start text-base text-foreground"
              />
              {error ? (
                <Text className="text-start text-sm text-destructive">
                  {error}
                </Text>
              ) : null}
            </View>

            <View className="gap-2">
              <Text className="text-start text-sm font-bold text-foreground">
                {S.forWhom}
              </Text>
              <Pressable
                onPress={() => {
                  setPersonSearch('');
                  setPersonPickerOpen(true);
                }}
                accessibilityRole="button"
                accessibilityLabel={S.pickPersonA11y}
                className="min-h-[44px] flex-row items-center justify-between rounded-xl border border-input bg-background px-4 py-2"
              >
                <View className="flex-1 flex-row items-center gap-2">
                  <Icon
                    as={User}
                    size={16}
                    className="text-muted-foreground"
                  />
                  <Text
                    numberOfLines={1}
                    className="flex-1 text-start text-base text-foreground"
                  >
                    {personName ?? S.generalNoPerson}
                  </Text>
                </View>
                <Icon
                  as={ChevronDown}
                  size={18}
                  className="text-muted-foreground"
                />
              </Pressable>
            </View>

            <View className="gap-2">
              <Text className="text-start text-sm font-bold text-foreground">
                {S.sinceWhen}
              </Text>
              <Pressable
                onPress={() => setDatePickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={S.pickDateA11y}
                className="min-h-[44px] flex-row items-center justify-between rounded-xl border border-input bg-background px-4 py-2"
              >
                <Text className="text-start text-base text-foreground">
                  {formatLocalDate(parseDateKey(sinceLocalDate))}
                </Text>
                <Icon as={Calendar} size={18} className="text-muted-foreground" />
              </Pressable>
            </View>
          </View>

          <DialogFooter>
            <Pressable
              onPress={() => onOpenChange(false)}
              accessibilityRole="button"
              accessibilityLabel={S.closeDialog}
              className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
            >
              <Text className="text-sm font-bold text-foreground">
                {S.closeDialog}
              </Text>
            </Pressable>
            <Pressable
              onPress={handleConfirm}
              disabled={!hasMeaningfulText(body)}
              accessibilityRole="button"
              accessibilityLabel={S.savePrayer}
              accessibilityState={{ disabled: !hasMeaningfulText(body) }}
              className={`min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-2 ${hasMeaningfulText(body) ? '' : 'opacity-40'}`}
            >
              <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
                {S.savePrayer}
              </Text>
            </Pressable>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={personPickerOpen} onOpenChange={setPersonPickerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
              {S.pickPersonTitle}
            </DialogTitle>
          </DialogHeader>

          <View className="gap-3">
            <View className="flex-row items-center gap-2 rounded-xl border border-input bg-background px-3">
              <Icon as={Search} size={18} className="text-muted-foreground" />
              <TextInput
                value={personSearch}
                onChangeText={setPersonSearch}
                placeholder={S.searchPeoplePlaceholder}
                accessibilityLabel={S.searchPeopleLabel}
                className="min-h-[44px] flex-1 text-start text-base text-foreground"
              />
            </View>

            <ScrollView
              className="max-h-[280px]"
              contentContainerClassName="gap-2"
              keyboardShouldPersistTaps="handled"
            >
              {!personSearch.trim() ? (
                <Pressable
                  onPress={() => {
                    setPersonId(null);
                    setPersonName(null);
                    setPersonPickerOpen(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: personName === null }}
                  className={`min-h-[44px] flex-row items-center justify-between rounded-xl border px-4 py-3 ${
                    personName === null
                      ? 'border-accent bg-primary'
                      : 'border-border bg-background'
                  }`}
                >
                  <Text
                    className={`text-start text-base font-bold ${
                      personName === null
                        ? 'text-primary-foreground'
                        : 'text-foreground'
                    }`}
                  >
                    {S.generalNoPerson}
                  </Text>
                  {personName === null ? (
                    <Icon
                      as={Check}
                      size={18}
                      className="text-primary-foreground"
                    />
                  ) : null}
                </Pressable>
              ) : null}

              {filteredPeople.map((p) => {
                const selected =
                  (p.id !== null && personId === p.id) ||
                  (p.id === null &&
                    personId === null &&
                    personName !== null &&
                    normalizeArabic(p.name) === normalizeArabic(personName));
                return (
                  <Pressable
                    key={p.id ?? `legacy:${p.name}`}
                    onPress={() => {
                      setPersonId(p.id);
                      setPersonName(p.name);
                      setPersonPickerOpen(false);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    className={`min-h-[44px] flex-row items-center justify-between rounded-xl border px-4 py-3 ${
                      selected
                        ? 'border-accent bg-primary'
                        : 'border-border bg-background'
                    }`}
                  >
                    <Text
                      className={`flex-1 text-start text-base font-bold ${
                        selected ? 'text-primary-foreground' : 'text-foreground'
                      }`}
                    >
                      {p.name}
                    </Text>
                    {selected ? (
                      <Icon
                        as={Check}
                        size={18}
                        className="text-primary-foreground"
                      />
                    ) : null}
                  </Pressable>
                );
              })}

              {filteredPeople.length === 0 && !canQuickCreate ? (
                <Text className="py-4 text-center text-sm text-muted-foreground">
                  {S.noPeopleMatch}
                </Text>
              ) : null}

              {canQuickCreate && onQuickCreatePerson ? (
                <Pressable
                  onPress={() => {
                    const created = onQuickCreatePerson(cleanText(personSearch));
                    if (created) {
                      setPersonId(created.id);
                      setPersonName(created.name);
                    }
                    setPersonPickerOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={S.addNamedA11y(cleanText(personSearch))}
                  className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-accent bg-card px-4 py-3"
                >
                  <Icon as={Plus} size={18} className="text-accent" />
                  <Text className="text-sm font-bold text-accent">
                    {S.addNamedToList(cleanText(personSearch))}
                  </Text>
                </Pressable>
              ) : null}
            </ScrollView>
          </View>

          <DialogFooter>
            <Pressable
              onPress={() => setPersonPickerOpen(false)}
              accessibilityRole="button"
              accessibilityLabel={S.close}
              className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
            >
              <Text className="text-sm font-bold text-foreground">{S.close}</Text>
            </Pressable>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ArabicDatePickerModal
        open={datePickerOpen}
        onOpenChange={setDatePickerOpen}
        initialDate={sinceLocalDate}
        maxLocalDate={todayKey || localDateKey(new Date())}
        title={S.sincePickerTitle}
        confirmLabel={S.pickDate}
        onConfirm={(picked) => setSinceLocalDate(picked)}
      />
    </>
  );
}

export interface PrayNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  onConfirm: (note: string | null) => void;
}

/**
 * Quick optional note dialog shown on صليت and صليت لكلهم (D-04).
 */
export function PrayNoteDialog({
  open,
  onOpenChange,
  title = S.logPrayerTitle,
  onConfirm,
}: PrayNoteDialogProps) {
  const [note, setNote] = useState('');

  useEffect(() => {
    if (open) {
      setNote('');
    }
  }, [open]);

  const handleConfirm = () => {
    const trimmed = cleanText(note);
    onConfirm(trimmed.length > 0 ? trimmed : null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
            {title}
          </DialogTitle>
        </DialogHeader>

        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder={S.notePlaceholder}
          multiline
          textAlignVertical="top"
          accessibilityLabel={S.prayerNoteLabel}
          className="min-h-[88px] rounded-xl border border-input bg-background p-4 text-start text-base text-foreground"
        />

        <DialogFooter>
          <Pressable
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel={S.closeDialog}
            className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
          >
            <Text className="text-sm font-bold text-foreground">
              {S.closeDialog}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleConfirm}
            accessibilityRole="button"
            accessibilityLabel={S.logPrayer}
            className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-2"
          >
            <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
              {S.logPrayer}
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface PrayerSortDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedSort: PrayerSort;
  onSelectSort: (sort: PrayerSort) => void;
}

/**
 * 5-option sort selector dialog for تشفع (D-02).
 */
export function PrayerSortDialog({
  open,
  onOpenChange,
  selectedSort,
  onSelectSort,
}: PrayerSortDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
            {S.sortPrayers}
          </DialogTitle>
        </DialogHeader>

        <View className="gap-2">
          {PRAYER_SORTS.map((option) => {
            const active = option.id === selectedSort;
            return (
              <Pressable
                key={option.id}
                onPress={() => {
                  onSelectSort(option.id);
                  onOpenChange(false);
                }}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: active }}
                className={`min-h-[44px] flex-row items-center justify-between rounded-xl border px-4 py-3 ${
                  active
                    ? 'border-accent bg-primary'
                    : 'border-border bg-background'
                }`}
              >
                <Text
                  className={`text-start text-base font-bold ${
                    active ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {option.label}
                </Text>
                {active ? (
                  <Icon
                    as={Check}
                    size={18}
                    className="text-primary-foreground"
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </DialogContent>
    </Dialog>
  );
}

export interface MarkAnsweredDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (outcome: string | null) => void;
}

/**
 * Outcome dialog shown when marking a prayer اتستجابت (D-06).
 */
export function MarkAnsweredDialog({
  open,
  onOpenChange,
  onConfirm,
}: MarkAnsweredDialogProps) {
  const [outcome, setOutcome] = useState('');

  useEffect(() => {
    if (open) {
      setOutcome('');
    }
  }, [open]);

  const handleConfirm = () => {
    const trimmed = cleanText(outcome);
    onConfirm(trimmed.length > 0 ? trimmed : null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
            {S.answeredTitle}
          </DialogTitle>
        </DialogHeader>

        <TextInput
          value={outcome}
          onChangeText={setOutcome}
          placeholder={S.outcomePlaceholder}
          multiline
          textAlignVertical="top"
          accessibilityLabel={S.outcomeLabel}
          className="min-h-[88px] rounded-xl border border-input bg-background p-4 text-start text-base text-foreground"
        />

        <DialogFooter>
          <Pressable
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel={S.closeDialog}
            className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
          >
            <Text className="text-sm font-bold text-foreground">
              {S.closeDialog}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleConfirm}
            accessibilityRole="button"
            accessibilityLabel={S.saveToCompleted}
            className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-2"
          >
            <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
              {S.saveToCompleted}
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface PrayerMenuDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  prayer: PrayerWithStats | null;
  onTogglePin: (prayer: PrayerWithStats) => void;
  onEdit: (prayer: PrayerWithStats) => void;
  onMarkAnswered: (prayer: PrayerWithStats) => void;
  onDelete: (prayer: PrayerWithStats) => void;
}

/**
 * 4-action overflow menu dialog for a prayer card.
 */
export function PrayerMenuDialog({
  open,
  onOpenChange,
  prayer,
  onTogglePin,
  onEdit,
  onMarkAnswered,
  onDelete,
}: PrayerMenuDialogProps) {
  if (!prayer) {
    return null;
  }

  const isPinned = prayer.pinnedAt !== null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
            {S.prayerOptions}
          </DialogTitle>
        </DialogHeader>

        <View className="gap-2">
          <Pressable
            onPress={() => {
              onOpenChange(false);
              onTogglePin(prayer);
            }}
            accessibilityRole="button"
            accessibilityLabel={isPinned ? S.unpin : S.pin}
            className="min-h-[44px] flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
          >
            <Icon as={Pin} size={18} className="text-accent" />
            <Text className="text-start text-base font-bold text-foreground">
              {isPinned ? S.unpin : S.pin}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onOpenChange(false);
              onEdit(prayer);
            }}
            accessibilityRole="button"
            accessibilityLabel={S.edit}
            className="min-h-[44px] flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
          >
            <Icon as={Edit3} size={18} className="text-foreground" />
            <Text className="text-start text-base font-bold text-foreground">
              {S.edit}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onOpenChange(false);
              onMarkAnswered(prayer);
            }}
            accessibilityRole="button"
            accessibilityLabel={S.answered}
            className="min-h-[44px] flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
          >
            <Icon as={Check} size={18} className="text-accent" />
            <Text className="text-start text-base font-bold text-foreground">
              {S.answered}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onOpenChange(false);
              onDelete(prayer);
            }}
            accessibilityRole="button"
            accessibilityLabel={S.delete}
            className="min-h-[44px] flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
          >
            <Icon as={Trash2} size={18} className="text-destructive" />
            <Text className="text-start text-base font-bold text-destructive">
              {S.delete}
            </Text>
          </Pressable>
        </View>
      </DialogContent>
    </Dialog>
  );
}

export interface DeletePrayerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gender: Gender;
  onConfirm: () => void;
}

/**
 * Gender-aware destructive soft-delete confirmation dialog for a prayer.
 */
export function DeletePrayerDialog({
  open,
  onOpenChange,
  gender,
  onConfirm,
}: DeletePrayerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
            {S.deletePrayerTitle}
          </DialogTitle>
          <DialogDescription>
            {uiCopy('deletePrayerBody', gender)}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Pressable
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel={S.cancelDelete}
            className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
          >
            <Text className="text-sm font-bold text-foreground">
              {S.cancelDelete}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onConfirm();
              onOpenChange(false);
            }}
            accessibilityRole="button"
            accessibilityLabel={S.deletePrayerConfirm}
            className="min-h-[44px] items-center justify-center rounded-xl bg-destructive px-6 py-2"
          >
            <Text className="text-sm font-bold text-destructive-foreground">
              {S.deletePrayerConfirm}
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface PersonFormValues {
  name: string;
  note: string | null;
}

export interface PersonFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingPerson: PersonWithStats | null;
  onSave: (values: PersonFormValues) => void;
}

/**
 * Create or edit an intercession person / subject (matching daily's _addEntityDialog / _editEntityDialog).
 */
export function PersonFormDialog({
  open,
  onOpenChange,
  editingPerson,
  onSave,
}: PersonFormDialogProps) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setName(editingPerson?.name ?? '');
    setNote(editingPerson?.note ?? '');
    setError(null);
  }, [open, editingPerson]);

  const handleConfirm = () => {
    const trimmedName = cleanText(name);
    if (!hasMeaningfulText(trimmedName)) {
      setError(S.nameRequired);
      return;
    }
    const trimmedNote = cleanText(note);
    onSave({
      name: trimmedName,
      note: trimmedNote.length > 0 ? trimmedNote : null,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
            {editingPerson ? S.editPersonTitle : S.addPersonTitle}
          </DialogTitle>
        </DialogHeader>

        <View className="gap-4">
          <View className="gap-2">
            <Text className="text-start text-sm font-bold text-foreground">
              {S.nameLabel}
            </Text>
            <TextInput
              value={name}
              onChangeText={(value) => {
                setName(value);
                if (error) {
                  setError(null);
                }
              }}
              placeholder={S.namePlaceholder}
              accessibilityLabel={S.personNameA11y}
              className="min-h-[44px] rounded-xl border border-input bg-background px-4 text-start text-base text-foreground"
            />
            {error ? (
              <Text className="text-start text-sm text-destructive">
                {error}
              </Text>
            ) : null}
          </View>

          <View className="gap-2">
            <Text className="text-start text-sm font-bold text-foreground">
              {S.noteOptional}
            </Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder={S.notePlaceholder}
              multiline
              textAlignVertical="top"
              accessibilityLabel={S.personNoteA11y}
              className="min-h-[80px] rounded-xl border border-input bg-background p-4 text-start text-base text-foreground"
            />
          </View>
        </View>

        <DialogFooter>
          <Pressable
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel={S.cancel}
            className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
          >
            <Text className="text-sm font-bold text-foreground">{S.cancel}</Text>
          </Pressable>
          <Pressable
            onPress={handleConfirm}
            disabled={!hasMeaningfulText(name)}
            accessibilityRole="button"
            accessibilityLabel={editingPerson ? S.save : S.addAction}
            accessibilityState={{ disabled: !hasMeaningfulText(name) }}
            className={`min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-2 ${hasMeaningfulText(name) ? '' : 'opacity-40'}`}
          >
            <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
              {editingPerson ? S.save : S.addAction}
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface PersonMenuDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  person: PersonWithStats | null;
  onEdit: (person: PersonWithStats) => void;
  onDelete: (person: PersonWithStats) => void;
}

/**
 * Overflow menu dialog for a person card (تعديل / حذف).
 */
export function PersonMenuDialog({
  open,
  onOpenChange,
  person,
  onEdit,
  onDelete,
}: PersonMenuDialogProps) {
  if (!person) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
            {person.name}
          </DialogTitle>
        </DialogHeader>

        <View className="gap-2">
          <Pressable
            onPress={() => {
              onOpenChange(false);
              onEdit(person);
            }}
            accessibilityRole="button"
            accessibilityLabel={S.edit}
            className="min-h-[44px] flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
          >
            <Icon as={Edit3} size={18} className="text-foreground" />
            <Text className="text-start text-base font-bold text-foreground">
              {S.edit}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              onOpenChange(false);
              onDelete(person);
            }}
            accessibilityRole="button"
            accessibilityLabel={S.delete}
            className="min-h-[44px] flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
          >
            <Icon as={Trash2} size={18} className="text-destructive" />
            <Text className="text-start text-base font-bold text-destructive">
              {S.delete}
            </Text>
          </Pressable>
        </View>
      </DialogContent>
    </Dialog>
  );
}

export interface DeletePersonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  personName: string;
  onConfirm: () => void;
}

/**
 * Confirmation dialog before soft-deleting a person and all of their prayers.
 */
export function DeletePersonDialog({
  open,
  onOpenChange,
  personName,
  onConfirm,
}: DeletePersonDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}>
            {S.deletePersonTitle}
          </DialogTitle>
          <DialogDescription>
            {S.deletePersonBody(personName)}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Pressable
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel={S.no}
            className="min-h-[44px] items-center justify-center rounded-xl border border-border px-4 py-2"
          >
            <Text className="text-sm font-bold text-foreground">{S.no}</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onConfirm();
              onOpenChange(false);
            }}
            accessibilityRole="button"
            accessibilityLabel={S.deleteShort}
            className="min-h-[44px] items-center justify-center rounded-xl bg-destructive px-6 py-2"
          >
            <Text className="text-sm font-bold text-destructive-foreground">
              {S.deleteShort}
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

