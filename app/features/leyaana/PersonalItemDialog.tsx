import {
  NAME_TOKEN,
  cleanText,
  hasMeaningfulText,
  personalize,
  submitSuggestionInputSchema,
  type ContentKind,
} from '@roi/shared';
import * as Network from 'expo-network';
import {
  Check,
  Copy,
  Edit3,
  Plus,
  Search,
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react-native';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ZodError } from 'zod';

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
import ar from '../../locales/ar.json';
import { db, deviceClock } from '../db/client';
import {
  getGoogleSessionToken,
  refreshGoogleIdToken,
  signInWithGoogleDriveScope,
} from '../google/auth';
import { useProfile } from '../profile/context';
import type { Gender } from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import { Scripture } from '../scripture/scripture';
import { guardTokenEdit } from './nameToken';
import { createSyncApiClient, SuggestionSubmitError } from '../sync/api';
import {
  getSuggestExplainerSeen,
  setSuggestExplainerSeen,
} from '../../services/storage';
import { favoriteId } from './assignments';
import { searchBible, type BibleSearchResult } from './bible-search';
import {
  createPersonalItem,
  toSuggestionInput,
  updatePersonalItem,
  type PersonalItemRow,
} from './personal-items';

const KIND_OPTIONS: readonly { id: ContentKind; label: string }[] = [
  { id: 'verse', label: 'آية' },
  { id: 'name_of_god', label: 'اسم من أسماء الله' },
  { id: 'blessing', label: 'بركة' },
];

export interface SuggestFeedback {
  type: 'success' | 'error';
  message: string;
  itemId: string;
}

const SUGGEST_SUCCESS_MESSAGE = 'تم إرسال اقتراحك للمراجعة — شكراً لمشاركتك';
const DAILY_LIMIT_MESSAGE =
  'وصلت للحد اليومي للاقتراحات النهاردة — جرّب تاني بكرة';
const SUGGEST_NOT_ALLOWED_MESSAGE =
  'النص ده مينفعش يتقترح للكل لأن فيه روابط أو رموز غير مسموحة — شيلها وجرّب تاني';
const RATE_LIMIT_MESSAGE =
  'بعتّ اقتراحات كتير في وقت قصير — استنى دقيقة وجرّب تاني';

function mapSuggestionErrorMessage(err: unknown, gender: Gender): string {
  if (err instanceof SuggestionSubmitError) {
    if (err.code === 'daily_limit') {
      return DAILY_LIMIT_MESSAGE;
    }
    if (err.code === 'rate_limited') {
      return RATE_LIMIT_MESSAGE;
    }
    if (err.code === 'validation') {
      return err.message;
    }
  }
  if (err instanceof ZodError) {
    return SUGGEST_NOT_ALLOWED_MESSAGE;
  }
  return uiCopy('leyaanaSuggestSubmitError', gender);
}

/**
 * Shared hook orchestrating "اقترح للكل" (ME-09, D-12):
 * checks connectivity, prompts inline Google Sign-In when unauthenticated,
 * and submits via SyncApiClient.submitSuggestion with calm error handling.
 */
export function usePersonalSuggestion(gender: Gender) {
  const [suggestingItemId, setSuggestingItemId] = useState<string | null>(null);
  const [signInDialogItem, setSignInDialogItem] =
    useState<PersonalItemRow | null>(null);
  const [signInSubmitting, setSignInSubmitting] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [suggestFeedback, setSuggestFeedback] =
    useState<SuggestFeedback | null>(null);
  const [explainerItem, setExplainerItem] = useState<PersonalItemRow | null>(
    null,
  );
  const suggestLockRef = useRef(false);
  const signInLockRef = useRef(false);

  const submitWithToken = useCallback(
    async (item: PersonalItemRow, idToken: string): Promise<boolean> => {
      const api = createSyncApiClient();
      const payload = toSuggestionInput(item);
      await api.submitSuggestion(payload, idToken);
      setSuggestFeedback({
        type: 'success',
        message: SUGGEST_SUCCESS_MESSAGE,
        itemId: item.id,
      });
      return true;
    },
    [],
  );

  const handleSuggest = useCallback(
    async (item: PersonalItemRow) => {
      if (suggestLockRef.current || suggestingItemId !== null) {
        return;
      }
      if (!getSuggestExplainerSeen()) {
        setExplainerItem(item);
        return;
      }
      suggestLockRef.current = true;
      setSuggestFeedback(null);
      setSignInError(null);

      try {
        try {
          const net = await Network.getNetworkStateAsync();
          if (!net.isConnected || net.isInternetReachable === false) {
            setSuggestFeedback({
              type: 'error',
              message: uiCopy('leyaanaSuggestOfflineError', gender),
              itemId: item.id,
            });
            return;
          }
        } catch {
          // Proceed if network probe itself throws; fetch will handle offline errors.
        }

        setSuggestingItemId(item.id);
        const session = await getGoogleSessionToken();
        if (session.status === 'unauthenticated') {
          setSignInDialogItem(item);
          return;
        }
        if (session.status === 'error') {
          setSuggestFeedback({
            type: 'error',
            message: uiCopy('onboardingGoogleError', gender),
            itemId: item.id,
          });
          return;
        }

        try {
          await submitWithToken(item, session.idToken);
        } catch (err) {
          if (
            err instanceof SuggestionSubmitError &&
            err.code === 'unauthenticated'
          ) {
            const refreshed = await refreshGoogleIdToken();
            if (refreshed && refreshed !== session.idToken) {
              try {
                await submitWithToken(item, refreshed);
              } catch (retryErr) {
                if (
                  retryErr instanceof SuggestionSubmitError &&
                  retryErr.code === 'unauthenticated'
                ) {
                  setSignInDialogItem(item);
                } else {
                  setSuggestFeedback({
                    type: 'error',
                    message: mapSuggestionErrorMessage(retryErr, gender),
                    itemId: item.id,
                  });
                }
              }
              return;
            }
            setSignInDialogItem(item);
            return;
          }

          setSuggestFeedback({
            type: 'error',
            message: mapSuggestionErrorMessage(err, gender),
            itemId: item.id,
          });
        }
      } finally {
        suggestLockRef.current = false;
        setSuggestingItemId(null);
      }
    },
    [gender, submitWithToken, suggestingItemId],
  );

  const confirmExplainer = useCallback(() => {
    const item = explainerItem;
    setSuggestExplainerSeen(true);
    setExplainerItem(null);
    if (item) {
      void handleSuggest(item);
    }
  }, [explainerItem, handleSuggest]);

  const handleConfirmSignInAndSubmit = useCallback(async () => {
    if (!signInDialogItem || signInLockRef.current || signInSubmitting) {
      return;
    }
    signInLockRef.current = true;
    const targetItem = signInDialogItem;
    setSignInSubmitting(true);
    setSignInError(null);

    try {
      const result = await signInWithGoogleDriveScope();
      if (result.status !== 'success') {
        setSignInError(uiCopy('onboardingGoogleError', gender));
        return;
      }

      await submitWithToken(targetItem, result.idToken);
      setSignInDialogItem(null);
    } catch (err) {
      setSignInError(mapSuggestionErrorMessage(err, gender));
    } finally {
      signInLockRef.current = false;
      setSignInSubmitting(false);
    }
  }, [gender, signInDialogItem, signInSubmitting, submitWithToken]);

  return {
    suggestingItemId,
    signInDialogItem,
    setSignInDialogItem,
    signInSubmitting,
    signInError,
    setSignInError,
    suggestFeedback,
    handleSuggest,
    explainerItem,
    setExplainerItem,
    confirmExplainer,
    handleConfirmSignInAndSubmit,
  };
}

export interface PersonalItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialKind: ContentKind;
  editingItem: PersonalItemRow | null;
  gender: Gender;
  onSaved: () => void;
}

/**
 * Plain-text create/edit dialog for local personal items across all 3 kinds (ME-08, D-11).
 * Exposes zero {الاسم} tokens or Markdown syntax controls.
 */
export function PersonalItemDialog({
  open,
  onOpenChange,
  initialKind,
  editingItem,
  gender,
  onSaved,
}: PersonalItemDialogProps) {
  const [kind, setKind] = useState<ContentKind>(initialKind);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [verseRef, setVerseRef] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<BibleSearchResult[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSearchOpen(false);
      setQuery('');
      setResults(null);
      setSearchError(null);
      setKind(editingItem?.kind ?? initialKind);
      setTitle(editingItem?.title ?? '');
      setText(editingItem?.text ?? '');
      setVerseRef(editingItem?.verseRef ?? '');
      setError(null);
    }
  }, [editingItem, initialKind, open]);

  const isEditing = editingItem !== null;
  const titleLabel =
    kind === 'verse' ? ar.personalItemRefLabel : ar.personalItemTitleLabel;

  const canSave = hasMeaningfulText(title) && hasMeaningfulText(text);

  const handleSave = () => {
    const trimmedTitle = cleanText(title);
    const trimmedText = cleanText(text);
    const trimmedVerseRef = cleanText(verseRef);

    if (!trimmedTitle || !trimmedText) {
      setError(uiCopy('leyaanaPersonalFormEmptyError', gender));
      return;
    }

    const parsed = submitSuggestionInputSchema.safeParse({
      kind,
      title: trimmedTitle,
      text: trimmedText,
      ...(kind === 'blessing' && trimmedVerseRef
        ? { verseRef: trimmedVerseRef }
        : {}),
    });

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          uiCopy('leyaanaPersonalFormEmptyError', gender),
      );
      return;
    }

    try {
      if (editingItem) {
        updatePersonalItem(db, deviceClock, {
          id: editingItem.id,
          title: trimmedTitle,
          text: trimmedText,
          verseRef: kind === 'blessing' ? trimmedVerseRef || null : null,
        });
      } else {
        createPersonalItem(db, deviceClock, {
          kind,
          title: trimmedTitle,
          text: trimmedText,
          verseRef: kind === 'blessing' ? trimmedVerseRef || null : null,
        });
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : uiCopy('leyaanaPersonalFormEmptyError', gender),
      );
    }
  };

  const insertNameToken = () => {
    const { start, end } = selection;
    setText((prev) => prev.slice(0, start) + NAME_TOKEN + prev.slice(end));
    const caret = start + NAME_TOKEN.length;
    setSelection({ start: caret, end: caret });
    if (error) setError(null);
  };

  const runSearch = async () => {
    const q = query.trim();
    if (!q || searching) return;
    setSearching(true);
    setSearchError(null);
    try {
      const net = await Network.getNetworkStateAsync();
      if (!net.isConnected || net.isInternetReachable === false) {
        setSearchError(uiCopy('leyaanaSuggestOfflineError', gender));
        return;
      }
      setResults(await searchBible(q));
    } catch {
      setSearchError('مقدرناش نبحث دلوقتي، جرّب تاني بعد شوية.');
    } finally {
      setSearching(false);
    }
  };

  const pickResult = (r: BibleSearchResult) => {
    setTitle(r.ref);
    setText(r.text);
    setSelection({ start: r.text.length, end: r.text.length });
    setSearchOpen(false);
    setError(null);
  };

  const inputClass =
    'rounded-xl border border-input bg-card px-4 py-3 text-start text-base text-foreground';

  return (
    <Modal
      visible={open}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => onOpenChange(false)}
    >
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
        <KeyboardAvoidingView className="flex-1" behavior="padding">
          <View className="flex-row items-center justify-between border-b border-border px-4 py-2">
            <Pressable
              onPress={() => onOpenChange(false)}
              accessibilityRole="button"
              accessibilityLabel="إغلاق"
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
            >
              <Icon as={X} size={22} className="text-foreground" />
            </Pressable>
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="flex-1 text-center text-lg font-bold text-foreground"
            >
              {isEditing ? 'تعديل عنصر شخصي' : 'إضافة عنصر شخصي'}
            </Text>
            <Pressable
              onPress={handleSave}
              disabled={!canSave}
              accessibilityRole="button"
              accessibilityLabel={ar.saveItem}
              accessibilityState={{ disabled: !canSave }}
              hitSlop={8}
              className={`min-h-[36px] flex-row items-center gap-1 rounded-xl bg-primary px-3 ${canSave ? '' : 'opacity-40'}`}
            >
              <Text className="text-sm font-bold text-primary-foreground">
                {ar.homeSave}
              </Text>
              <Icon as={Check} size={16} className="text-primary-foreground" />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="gap-5 px-6 py-6"
          >
            <View className="flex-row flex-wrap gap-2">
              {KIND_OPTIONS.map((option) => {
                const isSelected = kind === option.id;
                return (
                  <Pressable
                    key={option.id}
                    disabled={isEditing}
                    onPress={() => {
                      setKind(option.id);
                      setError(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{
                      selected: isSelected,
                      disabled: isEditing,
                    }}
                    className={`min-h-[44px] items-center justify-center rounded-xl border px-3 py-2 ${
                      isSelected
                        ? 'border-primary bg-primary'
                        : 'border-border bg-card'
                    } ${isEditing && !isSelected ? 'opacity-50' : ''}`}
                  >
                    <Text
                      className={`text-sm font-bold ${
                        isSelected
                          ? 'text-primary-foreground'
                          : 'text-foreground'
                      }`}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {kind === 'verse' ? (
              <View className="gap-3">
                <Pressable
                  onPress={() => setSearchOpen(true)}
                  accessibilityRole="button"
                  className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card px-4"
                >
                  <Text className="text-sm font-bold text-foreground">
                    ابحث في الكتاب المقدس
                  </Text>
                  <Icon as={Search} size={18} className="text-foreground" />
                </Pressable>
              </View>
            ) : null}

            <View className="gap-2">
              <Text className="text-start text-sm font-bold text-foreground">
                {titleLabel}
              </Text>
              <TextInput
                value={title}
                onChangeText={(value) => {
                  setTitle(value);
                  if (error) setError(null);
                }}
                placeholder={titleLabel}
                placeholderClassName="text-muted-foreground"
                accessibilityLabel={titleLabel}
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className={`min-h-[44px] ${inputClass}`}
              />
            </View>

            <View className="gap-2">
              <Text className="text-start text-sm font-bold text-foreground">
                {ar.personalItemTextLabel}
              </Text>
              <TextInput
                onChangeText={(value) => {
                  const g = guardTokenEdit(text, value, NAME_TOKEN);
                  setText(g.text);
                  if (g.text !== value)
                    setSelection({ start: g.caret, end: g.caret });
                  if (error) setError(null);
                }}
                selection={selection}
                onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
                placeholder={ar.personalItemTextLabel}
                placeholderClassName="text-muted-foreground"
                accessibilityLabel={ar.personalItemTextLabel}
                multiline
                textAlignVertical="top"
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className={`min-h-[220px] ${inputClass}`}
              >
                {text.split(NAME_TOKEN).map((part, i, all) => (
                  <Fragment key={i}>
                    {part}
                    {i < all.length - 1 ? (
                      <Text className="font-bold text-accent">
                        {NAME_TOKEN}
                      </Text>
                    ) : null}
                  </Fragment>
                ))}
              </TextInput>
            </View>

            {kind === 'blessing' ? (
              <View className="gap-2">
                <Text className="text-start text-sm font-bold text-foreground">
                  {ar.personalItemVerseRefLabel}
                </Text>
                <TextInput
                  value={verseRef}
                  onChangeText={setVerseRef}
                  placeholder={ar.personalItemVerseRefLabel}
                  placeholderClassName="text-muted-foreground"
                  accessibilityLabel={ar.personalItemVerseRefLabel}
                  maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                  className={`min-h-[44px] ${inputClass}`}
                />
              </View>
            ) : null}

            {error ? (
              <Text className="text-start text-sm text-destructive">
                {error}
              </Text>
            ) : null}
          </ScrollView>
          {kind === 'verse' ? (
            <View className="flex-row items-center gap-3 border-t border-border bg-card px-4 py-2">
              <Pressable
                onPress={insertNameToken}
                accessibilityRole="button"
                accessibilityLabel="أدخل اسمك في النص"
                className="min-h-[44px] items-center justify-center rounded-full border border-accent bg-background px-4"
              >
                <Text className="text-sm font-bold text-accent">
                  {NAME_TOKEN}
                </Text>
              </Pressable>
              <Text className="flex-1 text-start text-xs text-muted-foreground">
                اضغط عشان تدخل اسمك في مكان المؤشر، وهيظهر باسمك في الآية.
              </Text>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </SafeAreaView>

      <Modal
        visible={searchOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setSearchOpen(false)}
      >
        <SafeAreaView
          className="flex-1 bg-background"
          edges={['top', 'bottom']}
        >
          <KeyboardAvoidingView className="flex-1" behavior="padding">
            <View className="flex-row items-center justify-between border-b border-border px-4 py-2">
              <Pressable
                onPress={() => setSearchOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="إغلاق البحث"
                className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
              >
                <Icon as={X} size={22} className="text-foreground" />
              </Pressable>
              <Text
                accessibilityRole="header"
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="flex-1 text-center text-lg font-bold text-foreground"
              >
                ابحث في الكتاب المقدس
              </Text>
              <View className="min-w-[44px]" />
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerClassName="gap-3 px-6 py-4"
            >
              <View className="flex-row items-center gap-2">
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={() => void runSearch()}
                  returnKeyType="search"
                  placeholder="كلمة أو شاهد، مثلًا: حياة"
                  placeholderClassName="text-muted-foreground"
                  accessibilityLabel="بحث في الكتاب المقدس"
                  maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                  className={`min-h-[44px] flex-1 ${inputClass}`}
                />
                <Pressable
                  onPress={() => void runSearch()}
                  accessibilityRole="button"
                  accessibilityLabel="ابحث"
                  className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-primary"
                >
                  {searching ? (
                    <ActivityIndicator size="small" />
                  ) : (
                    <Icon
                      as={Search}
                      size={18}
                      className="text-primary-foreground"
                    />
                  )}
                </Pressable>
              </View>
              <Text className="text-start text-xs text-muted-foreground">
                الكلمة اللي بتكتبها بس بتتبعت لموقع biblesupersearch للبحث.
              </Text>
              {searchError ? (
                <Text className="text-start text-sm text-destructive">
                  {searchError}
                </Text>
              ) : null}
              {results && results.length === 0 ? (
                <Text className="text-start text-sm text-muted-foreground">
                  مفيش نتايج.
                </Text>
              ) : null}
              {results?.map((r) => (
                <Pressable
                  key={r.ref}
                  onPress={() => pickResult(r)}
                  accessibilityRole="button"
                  accessibilityLabel={r.ref}
                  className="gap-1 rounded-xl border border-border bg-background p-3"
                >
                  <Text className="text-start text-sm font-bold text-accent">
                    {r.ref}
                  </Text>
                  <Text className="text-start text-sm text-foreground">
                    {r.text}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </Modal>
  );
}

export interface DeletePersonalItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: PersonalItemRow | null;
  gender: Gender;
  onConfirmDelete: (item: PersonalItemRow) => void;
}

/** Confirmation dialog for soft-deleting a personal item (ME-08). */
export function DeletePersonalItemDialog({
  open,
  onOpenChange,
  item,
  gender,
  onConfirmDelete,
}: DeletePersonalItemDialogProps) {
  if (!item) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border border-border bg-background p-6">
        <DialogHeader className="gap-2">
          <DialogTitle
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="pe-6 text-start text-xl font-bold leading-snug text-foreground"
          >
            حذف العنصر الشخصي
          </DialogTitle>
          <DialogDescription className="text-start text-base text-muted-foreground">
            {uiCopy('leyaanaDeleteConfirmBody', gender)}
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="gap-2 pt-4">
          <Pressable
            onPress={() => {
              onConfirmDelete(item);
              onOpenChange(false);
            }}
            accessibilityRole="button"
            accessibilityLabel="احذف العنصر"
            className="min-h-[44px] w-full items-center justify-center rounded-xl bg-destructive px-6 py-3"
          >
            <Text className="text-sm font-bold text-destructive-foreground">
              احذف العنصر
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel="ارجع عن الحذف"
            className="min-h-[44px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text className="text-sm font-bold text-foreground">
              ارجع عن الحذف
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const EXPLAINER_BODY: Record<ContentKind, string> = {
  verse:
    'ضفت آية شخصية — تقدر تقترحها للكل، فتظهر لباقي المستخدمين بعد ما نراجعها.',
  name_of_god:
    'ضفت اسم شخصي من أسماء الله — تقدر تقترحه للكل، فيظهر لباقي المستخدمين بعد ما نراجعه.',
  blessing:
    'ضفت بركة شخصية — تقدر تقترحها للكل، فتظهر لباقي المستخدمين بعد ما نراجعها.',
};

/** One-time explanation shown on the first tap of "اقترح للكل". */
export function SuggestExplainerDialog({
  item,
  onCancel,
  onConfirm,
}: {
  item: PersonalItemRow | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="rounded-2xl border border-border bg-background p-6">
        <DialogHeader className="gap-2">
          <DialogTitle className="pe-6 text-start text-xl font-bold leading-snug text-foreground">
            {ar.suggestToAll}
          </DialogTitle>
          <DialogDescription className="text-start text-base text-muted-foreground">
            {item ? EXPLAINER_BODY[item.kind as ContentKind] : ''}
            {'\n\n'}
            هنبعت النص ده بس، ومن غير أي بيانات تانية عنك.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 pt-4">
          <Pressable
            onPress={onConfirm}
            accessibilityRole="button"
            className="min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-6 py-3"
          >
            <Text className="text-sm font-bold text-primary-foreground">
              فهمت، كمّل
            </Text>
          </Pressable>
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            className="min-h-[44px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text className="text-sm font-bold text-foreground">مش دلوقتي</Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface SuggestSignInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submitting: boolean;
  errorMessage: string | null;
  onConfirmSignInAndSubmit: () => void;
}

/**
 * Inline Google Sign-In explanation dialog for "اقترح للكل" (ME-09, D-12).
 */
export function SuggestSignInDialog({
  open,
  onOpenChange,
  submitting,
  errorMessage,
  onConfirmSignInAndSubmit,
}: SuggestSignInDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) {
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogContent className="rounded-2xl border border-border bg-background p-6">
        <DialogHeader className="gap-2">
          <DialogTitle
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="pe-6 text-start text-xl font-bold leading-snug text-foreground"
          >
            {ar.suggestToAll}
          </DialogTitle>
          <DialogDescription className="text-start text-base text-muted-foreground">
            عشان نراجع الاقتراحات ونمنع السبام، محتاجين نسجّل بحساب جوجل الأول —
            ومن غير ما نرفع أي بيانات شخصية تانية.
          </DialogDescription>
        </DialogHeader>

        {errorMessage ? (
          <Text className="pt-2 text-start text-sm text-destructive">
            {errorMessage}
          </Text>
        ) : null}

        <DialogFooter className="gap-2 pt-4">
          <Pressable
            disabled={submitting}
            onPress={onConfirmSignInAndSubmit}
            accessibilityRole="button"
            accessibilityLabel="سجّل بجوجل وابعت الاقتراح"
            className={`min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 ${
              submitting ? 'opacity-70' : ''
            }`}
          >
            {submitting ? <ActivityIndicator size="small" /> : null}
            <Text className="text-sm font-bold text-primary-foreground">
              سجّل بجوجل وابعت الاقتراح
            </Text>
          </Pressable>
          <Pressable
            disabled={submitting}
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel="إغلاق النافذة"
            className="min-h-[44px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text className="text-sm font-bold text-foreground">
              إغلاق النافذة
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export interface PersonalItemsSectionProps {
  items: PersonalItemRow[];
  favoriteIds: Set<string>;
  accentHex: string;
  gender: Gender;
  suggestingItemId: string | null;
  suggestFeedback: SuggestFeedback | null;
  onAddPress: () => void;
  onToggleFavorite: (item: PersonalItemRow) => void;
  onCopy: (item: PersonalItemRow) => void;
  onEdit: (item: PersonalItemRow) => void;
  onDelete: (item: PersonalItemRow) => void;
  onSuggest: (item: PersonalItemRow) => void;
  onPressItem?: (item: PersonalItemRow) => void;
}

/**
 * Reusable "عناصري الشخصية" list section with dedicated empty state,
 * ⭐ favorite toggle, copy/long-press, edit, soft-delete, and "اقترح للكل".
 */
export function PersonalItemsSection({
  items,
  favoriteIds,
  accentHex,
  gender,
  suggestingItemId,
  suggestFeedback,
  onAddPress,
  onToggleFavorite,
  onCopy,
  onEdit,
  onDelete,
  onSuggest,
  onPressItem,
}: PersonalItemsSectionProps) {
  const { profile } = useProfile();
  return (
    <View className="gap-3 pt-2">
      <View className="flex-row items-center justify-between gap-2">
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="text-start text-xl font-bold text-foreground"
        >
          عناصري الشخصية
        </Text>
        <Pressable
          onPress={onAddPress}
          accessibilityRole="button"
          accessibilityLabel="أضف عنصر شخصي"
          className="min-h-[44px] shrink-0 flex-row items-center gap-1 rounded-xl border border-border bg-card px-3 py-2"
        >
          <Text numberOfLines={1} textBreakStrategy="simple" className="text-sm font-bold text-foreground">
            {ar.addPersonalItem}
          </Text>
          <Icon as={Plus} size={16} className="text-foreground" />
        </Pressable>
      </View>

      {items.length === 0 ? (
        <View className="items-center gap-2 rounded-2xl border border-border bg-card p-6">
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="text-center text-xl font-bold text-foreground"
          >
            {ar.emptyPersonalTitle}
          </Text>
          <Text className="text-center text-base text-muted-foreground">
            {uiCopy('leyaanaEmptyPersonalBody', gender)}
          </Text>
        </View>
      ) : (
        <View className="gap-3">
          {items.map((item) => {
            const isStarred = favoriteIds.has(
              favoriteId('personal', item.kind, item.id),
            );
            const isSuggesting = suggestingItemId === item.id;
            const itemFeedback =
              suggestFeedback?.itemId === item.id ? suggestFeedback : null;
            const copyA11yLabel =
              item.kind === 'verse'
                ? 'انسخ الآية'
                : item.kind === 'name_of_god'
                  ? 'انسخ الاسم'
                  : 'انسخ البركة';

            return (
              <View
                key={item.id}
                className="gap-3 rounded-2xl border border-border bg-card p-4"
              >
                <Pressable
                  onPress={onPressItem ? () => onPressItem(item) : undefined}
                  onLongPress={() => onCopy(item)}
                  accessibilityRole="button"
                  accessibilityLabel={item.title}
                  className="gap-2"
                >
                  {item.kind === 'verse' ? (
                    <>
                      <Scripture className="text-start">
                        {personalize({ text: item.text }, profile)}
                      </Scripture>
                      <Text className="text-start text-sm text-muted-foreground">
                        {item.title}
                      </Text>
                    </>
                  ) : (
                    <>
                      <Text
                        maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                        className="text-start text-xl font-bold text-foreground"
                      >
                        {item.title}
                      </Text>
                      {item.verseRef ? (
                        <Text className="text-start text-sm font-bold text-accent">
                          {item.verseRef}
                        </Text>
                      ) : null}
                      <Text className="text-start text-base text-foreground">
                        {item.text}
                      </Text>
                    </>
                  )}
                </Pressable>

                <View className="flex-row items-center justify-between gap-2 border-t border-border pt-2">
                  <Pressable
                    disabled={isSuggesting}
                    onPress={() => onSuggest(item)}
                    accessibilityRole="button"
                    accessibilityLabel={ar.suggestToAll}
                    className={`min-h-[44px] flex-row items-center gap-1.5 rounded-xl border border-border bg-background px-3 ${
                      isSuggesting ? 'opacity-70' : ''
                    }`}
                  >
                    <Text className="text-xs font-bold text-foreground">
                      {ar.suggestToAll}
                    </Text>
                    {isSuggesting ? (
                      <ActivityIndicator size="small" />
                    ) : (
                      <Icon as={Send} size={16} className="text-accent" />
                    )}
                  </Pressable>

                  <View className="flex-row items-center gap-1">
                    <Pressable
                      onPress={() => onToggleFavorite(item)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isStarred ? 'إزالة من المفضلة' : 'أضف للمفضلة'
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
                      onPress={() => onCopy(item)}
                      accessibilityRole="button"
                      accessibilityLabel={copyA11yLabel}
                      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                    >
                      <Icon
                        as={Copy}
                        size={20}
                        className="text-muted-foreground"
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => onEdit(item)}
                      accessibilityRole="button"
                      accessibilityLabel="عدّل العنصر الشخصي"
                      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                    >
                      <Icon
                        as={Edit3}
                        size={20}
                        className="text-muted-foreground"
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => onDelete(item)}
                      accessibilityRole="button"
                      accessibilityLabel="احذف العنصر الشخصي"
                      className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
                    >
                      <Icon
                        as={Trash2}
                        size={20}
                        className="text-destructive"
                      />
                    </Pressable>
                  </View>
                </View>

                {itemFeedback ? (
                  <Text
                    className={`text-start text-sm ${
                      itemFeedback.type === 'success'
                        ? 'text-accent'
                        : 'text-destructive'
                    }`}
                  >
                    {itemFeedback.message}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}
