import { matches, personalize } from '@roi/shared';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { Check, Plus } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, useWindowDimensions, View } from 'react-native';

import { TabPager } from '../../components/TabPager';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { db, deviceClock } from '../db/client';
import { personalItems, verses } from '../db/schema';
import { useProfile } from '../profile/context';
import { Scripture } from '../scripture/scripture';
import { customVerseInputSchema } from './models';
import {
  addCustomMemVerse,
  addLibraryMemVerse,
  updateCustomMemVerse,
  type LibraryVerseSnapshot,
  type MemVerseItem,
} from './repository';

const ADD_VERSE_TABS = [
  { id: 'library', label: 'من مكتبة روعي' },
  { id: 'custom', label: 'آية خاصة' },
] as const;

const PAGE_SIZE = 25;
// Smaller than the reading size: these are list rows, not the verse being read.
const COMPACT_VERSE = { fontSize: 15, lineHeight: 24 } as const;

const EMPTY_VERSE_ERROR = 'اكتب نص الآية والمرجع الأول عشان نقدر نحفظها';

export interface AddVerseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Library verse IDs already added to mem_verses (to show "مضافة ✓"). */
  existingLibraryVerseIds: ReadonlySet<string>;
  /** When provided, opens directly on the custom verse tab to edit this verse. */
  editingVerse?: MemVerseItem | null;
  onSaved: () => void;
}

function loadLibraryPool(): LibraryVerseSnapshot[] {
  const publicRows = db
    .select({
      id: verses.id,
      ref: verses.ref,
      text: verses.text,
      textFemale: verses.textFemale,
    })
    .from(verses)
    .where(isNull(verses.deletedAt))
    .orderBy(asc(verses.sortOrder), asc(verses.id))
    .all()
    .map((row) => ({
      id: row.id,
      ref: row.ref,
      text: row.text,
      textFemale: row.textFemale,
      category: null,
    }));

  const personalRows = db
    .select({
      id: personalItems.id,
      title: personalItems.title,
      text: personalItems.text,
    })
    .from(personalItems)
    .where(
      and(eq(personalItems.kind, 'verse'), isNull(personalItems.deletedAt)),
    )
    .all()
    .map((row) => ({
      id: row.id,
      ref: row.title,
      text: row.text,
      textFemale: null,
      category: null,
    }));

  return [...personalRows, ...publicRows];
}

export function AddVerseDialog({
  open,
  onOpenChange,
  existingLibraryVerseIds,
  editingVerse = null,
  onSaved,
}: AddVerseDialogProps) {
  const { profile } = useProfile();
  const { height } = useWindowDimensions();

  const [activeTab, setActiveTab] = useState(0);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [customText, setCustomText] = useState('');
  const [customRef, setCustomRef] = useState('');
  const [customCategory, setCustomCategory] = useState('');
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [customSearch, setCustomSearch] = useState('');

  const libraryPool = useMemo(() => (open ? loadLibraryPool() : []), [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    setLibraryQuery('');
    setShown(PAGE_SIZE);
    setCustomSearch('');
    setAddedIds(new Set());
    setLibraryError(null);
    setCustomError(null);
    if (editingVerse) {
      setActiveTab(1);
      setCustomText(editingVerse.text ?? '');
      setCustomRef(editingVerse.ref ?? '');
      setCustomCategory(editingVerse.category ?? '');
    } else {
      setActiveTab(0);
      setCustomText('');
      setCustomRef('');
      setCustomCategory('');
    }
  }, [open, editingVerse]);

  const filteredLibrary = useMemo(() => {
    if (!libraryQuery.trim()) {
      return libraryPool;
    }
    return libraryPool.filter((item) => {
      const haystack = [item.ref, item.text, item.textFemale]
        .filter(Boolean)
        .join(' ');
      return matches(haystack, libraryQuery);
    });
  }, [libraryPool, libraryQuery]);

  // Searching resets the page size back to the first page of results.
  const onLibraryQuery = (value: string) => {
    setLibraryQuery(value);
    setShown(PAGE_SIZE);
  };

  // Custom tab search: find an existing verse and copy it into the fields to edit.
  const customMatches = useMemo(
    () =>
      customSearch.trim()
        ? libraryPool
            .filter((item) =>
              matches(
                [item.ref, item.text, item.textFemale]
                  .filter(Boolean)
                  .join(' '),
                customSearch,
              ),
            )
            .slice(0, 5)
        : [],
    [libraryPool, customSearch],
  );

  const handleAddLibraryVerse = async (verse: LibraryVerseSnapshot) => {
    if (
      saving ||
      existingLibraryVerseIds.has(verse.id) ||
      addedIds.has(verse.id)
    ) {
      return;
    }
    setSaving(true);
    setLibraryError(null);
    try {
      await addLibraryMemVerse(db, deviceClock, verse);
      setAddedIds((prev) => new Set(prev).add(verse.id));
      onSaved();
    } catch {
      setLibraryError('حصل مشكلة في إضافة الآية — حاول مرة تانية');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCustomVerse = async () => {
    const parsed = customVerseInputSchema.safeParse({
      text: customText,
      ref: customRef,
      category: customCategory.trim() ? customCategory.trim() : null,
    });
    if (!parsed.success) {
      setCustomError(EMPTY_VERSE_ERROR);
      return;
    }
    if (saving) {
      return;
    }
    setSaving(true);
    setCustomError(null);
    try {
      if (editingVerse) {
        await updateCustomMemVerse(
          db,
          deviceClock,
          editingVerse.id,
          parsed.data,
        );
      } else {
        await addCustomMemVerse(db, deviceClock, parsed.data);
      }
      onSaved();
      onOpenChange(false);
    } catch {
      setCustomError('حصل مشكلة في حفظ الآية — حاول مرة تانية');
    } finally {
      setSaving(false);
    }
  };

  const pagerHeight = Math.max(360, Math.min(height * 0.62, 480));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-4">
        <DialogHeader className="px-2 pt-1">
          <DialogTitle className="text-start">
            {editingVerse ? 'تعديل الآية' : 'أضف آية للحفظ'}
          </DialogTitle>
        </DialogHeader>

        <View style={{ height: pagerHeight }}>
          <TabPager
            tabs={ADD_VERSE_TABS}
            activeIndex={activeTab}
            onChange={setActiveTab}
            pages={[
              <View key="library" className="gap-3">
                <TextInput
                  value={libraryQuery}
                  onChangeText={onLibraryQuery}
                  placeholder="ابحث في المكتبة أو المراجع..."
                  accessibilityLabel="ابحث في المكتبة أو المراجع"
                  className="min-h-[44px] rounded-xl border border-input bg-card px-4 text-start text-base text-foreground"
                />
                {libraryError ? (
                  <Text className="text-start text-sm font-bold text-destructive">
                    {libraryError}
                  </Text>
                ) : null}
                {filteredLibrary.length === 0 ? (
                  <Text className="py-8 text-center text-sm text-muted-foreground">
                    مفيش آيات مطابقة لبحثك
                  </Text>
                ) : null}
                {filteredLibrary.slice(0, shown).map((item) => {
                  const isAdded =
                    existingLibraryVerseIds.has(item.id) ||
                    addedIds.has(item.id);
                  const rendered = personalize(
                    { text: item.text, textFemale: item.textFemale },
                    profile,
                  );
                  return (
                    <View
                      key={item.id}
                      className="gap-2 rounded-2xl border border-border bg-card p-3"
                    >
                      <Scripture
                        numberOfLines={2}
                        style={COMPACT_VERSE}
                        className="text-start"
                      >
                        {rendered}
                      </Scripture>
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="flex-1 text-start text-sm font-bold text-foreground">
                          {item.ref}
                        </Text>
                        <Pressable
                          disabled={isAdded || saving}
                          onPress={() => void handleAddLibraryVerse(item)}
                          accessibilityRole="button"
                          accessibilityLabel={
                            isAdded ? 'مضافة' : `أضف ${item.ref}`
                          }
                          className={`min-h-[44px] flex-row items-center justify-center gap-1 rounded-xl px-4 py-2 ${
                            isAdded
                              ? 'border border-border bg-muted'
                              : 'bg-primary'
                          }`}
                        >
                          <Icon
                            as={isAdded ? Check : Plus}
                            size={16}
                            className={
                              isAdded
                                ? 'text-accent'
                                : 'text-primary-foreground'
                            }
                          />
                          <Text
                            className={`text-sm font-bold ${
                              isAdded
                                ? 'text-accent'
                                : 'text-primary-foreground'
                            }`}
                          >
                            {isAdded ? 'مضافة ✓' : 'أضف'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
                {filteredLibrary.length > shown ? (
                  <Pressable
                    onPress={() => setShown((n) => n + PAGE_SIZE)}
                    accessibilityRole="button"
                    className="min-h-[44px] items-center justify-center rounded-xl border border-border"
                  >
                    <Text className="text-sm font-bold text-foreground">
                      عرض المزيد
                    </Text>
                  </Pressable>
                ) : null}
              </View>,

              <View key="custom" className="gap-3">
                {editingVerse ? null : (
                  <>
                    <TextInput
                      value={customSearch}
                      onChangeText={setCustomSearch}
                      placeholder="ابحث عن آية تنسخها وتعدّلها..."
                      accessibilityLabel="ابحث عن آية"
                      className="min-h-[44px] rounded-xl border border-input bg-card px-4 text-start text-base text-foreground"
                    />
                    {customMatches.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          setCustomText(
                            personalize(
                              { text: item.text, textFemale: item.textFemale },
                              profile,
                            ),
                          );
                          setCustomRef(item.ref);
                          setCustomCategory('');
                          setCustomSearch('');
                          setCustomError(null);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`استخدم ${item.ref}`}
                        className="gap-1 rounded-xl border border-border bg-card p-3 active:opacity-80"
                      >
                        <Text className="text-start text-sm font-bold text-foreground">
                          {item.ref}
                        </Text>
                        <Scripture
                          numberOfLines={1}
                          style={COMPACT_VERSE}
                          className="text-start"
                        >
                          {personalize(
                            { text: item.text, textFemale: item.textFemale },
                            profile,
                          )}
                        </Scripture>
                      </Pressable>
                    ))}
                  </>
                )}
                <TextInput
                  multiline
                  value={customText}
                  onChangeText={(value) => {
                    setCustomText(value);
                    if (customError) setCustomError(null);
                  }}
                  placeholder="اكتب نص الآية..."
                  accessibilityLabel="نص الآية"
                  textAlignVertical="top"
                  className="min-h-[110px] rounded-xl border border-input bg-card p-4 text-start text-base text-foreground"
                />
                <TextInput
                  value={customRef}
                  onChangeText={(value) => {
                    setCustomRef(value);
                    if (customError) setCustomError(null);
                  }}
                  placeholder="المرجع (مثلاً: مزمور ٢٣: ١)"
                  accessibilityLabel="مرجع الآية"
                  className="min-h-[44px] rounded-xl border border-input bg-card px-4 text-start text-base text-foreground"
                />
                <TextInput
                  value={customCategory}
                  onChangeText={setCustomCategory}
                  placeholder="تصنيف اختياري (مثلاً: تعزية، سلام)"
                  accessibilityLabel="تصنيف اختياري"
                  className="min-h-[44px] rounded-xl border border-input bg-card px-4 text-start text-base text-foreground"
                />

                {customError ? (
                  <Text className="text-start text-sm text-destructive">
                    {customError}
                  </Text>
                ) : null}

                <Pressable
                  disabled={saving}
                  onPress={() => void handleSaveCustomVerse()}
                  accessibilityRole="button"
                  accessibilityLabel="احفظ الآية"
                  className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-3 active:opacity-80 disabled:opacity-50"
                >
                  <Text className="text-sm font-bold text-primary-foreground">
                    احفظ الآية
                  </Text>
                </Pressable>
              </View>,
            ]}
          />
        </View>
      </DialogContent>
    </Dialog>
  );
}
