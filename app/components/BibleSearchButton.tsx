import * as Network from 'expo-network';
import { Search, X } from 'lucide-react-native';
import { useState } from 'react';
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

import { MAX_FONT_SIZE_MULTIPLIER } from '../constants/theme';
import { searchBible, type BibleSearchResult } from '../features/leyaana/bible-search';
import type { Gender } from '../features/profile/repository';
import { uiCopy } from '../features/profile/ui-copy';
import { Icon } from './ui/icon';
import { Text } from './ui/text';

export interface BibleSearchButtonProps {
  gender: Gender;
  onSelect: (result: BibleSearchResult) => void;
  label?: string;
}

/**
 * Shared "ابحث في الكتاب المقدس" button + full-screen online Bible search modal.
 * Used in both ليا أنا (PersonalItemDialog) and حفظ الآيات (AddVerseDialog).
 */
export function BibleSearchButton({
  gender,
  onSelect,
  label = 'ابحث في الكتاب المقدس',
}: BibleSearchButtonProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<BibleSearchResult[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const handleOpen = () => {
    setQuery('');
    setResults(null);
    setSearchError(null);
    setOpen(true);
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

  const pickResult = (result: BibleSearchResult) => {
    onSelect(result);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={label}
        className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card px-4"
      >
        <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-foreground">{label}</Text>
        <Icon as={Search} size={18} className="text-foreground" />
      </Pressable>

      <Modal
        visible={open}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView
          className="flex-1 bg-background"
          edges={['top', 'bottom']}
        >
          <KeyboardAvoidingView className="flex-1" behavior="padding">
            <View className="flex-row items-center justify-between border-b border-border px-4 py-2">
              <Pressable
                onPress={() => setOpen(false)}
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
                  className="min-h-[44px] flex-1 rounded-xl border border-input bg-card px-4 py-3 text-start text-base text-foreground"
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
    </>
  );
}
