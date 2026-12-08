import { Portal } from '@rn-primitives/portal';
import * as Network from 'expo-network';
import { Search, X } from 'lucide-react-native';
import { Fragment, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
} from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { FullWindowOverlay as RNFullWindowOverlay } from 'react-native-screens';

import { MAX_FONT_SIZE_MULTIPLIER } from '../constants/theme';
import { searchBible, type BibleSearchResult } from '../features/leyaana/bible-search';
import type { Gender } from '../features/profile/repository';
import { uiCopy } from '../features/profile/ui-copy';
import { pick } from '../lib/i18n/language';
import { Icon } from './ui/icon';
import { Text } from './ui/text';

const FullWindowOverlay = Platform.OS === 'ios' ? RNFullWindowOverlay : Fragment;

const S = pick({
  ar: {
    title: 'ابحث في الكتاب المقدس',
    searchFailed: 'مقدرناش نبحث دلوقتي، جرّب تاني بعد شوية.',
    closeSearch: 'إغلاق البحث',
    placeholder: 'كلمة أو شاهد، مثلًا: حياة',
    inputLabel: 'بحث في الكتاب المقدس',
    search: 'ابحث',
    privacyNote: 'الكلمة اللي بتكتبها بس بتتبعت لموقع biblesupersearch للبحث.',
    noResults: 'مفيش نتايج.',
  },
  en: {
    title: 'Search the Bible',
    searchFailed: "We couldn't search right now. Please try again in a little while.",
    closeSearch: 'Close search',
    placeholder: 'A word or reference, e.g. life',
    inputLabel: 'Search the Bible',
    search: 'Search',
    privacyNote: 'Only the words you type are sent to biblesupersearch to search.',
    noResults: 'No results.',
  },
});

export interface BibleSearchButtonProps {
  gender: Gender;
  onSelect: (result: BibleSearchResult) => void;
  label?: string;
  /**
   * Set when the button lives inside an RN `<Modal>` (e.g. PersonalItemDialog): the
   * search then opens in its own nested Modal. The default Portal overlay renders in
   * the root window, which is under any RN Modal (Android: invisible, tap seems dead).
   */
  inNativeModal?: boolean;
}

/**
 * Shared "ابحث في الكتاب المقدس" button + full-screen online Bible search overlay.
 * Uses Portal + FullWindowOverlay (instead of RN Modal) so it presents above open
 * Dialogs on iOS as well as Android.
 */
export function BibleSearchButton({
  gender,
  onSelect,
  label = S.title,
  inNativeModal = false,
}: BibleSearchButtonProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<BibleSearchResult[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    // A nested <Modal> gets the back press via onRequestClose instead.
    if (!open || inNativeModal || Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open, inNativeModal]);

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
      // Follows the app language: Van Dyck («svd») in Arabic, KJV in English.
      setResults(await searchBible(q));
    } catch {
      setSearchError(S.searchFailed);
    } finally {
      setSearching(false);
    }
  };

  const pickResult = (result: BibleSearchResult) => {
    onSelect(result);
    setOpen(false);
  };

  const searchBody = (
    <SafeAreaProvider>
      <SafeAreaView
        className="flex-1 bg-background"
        edges={['top', 'bottom']}
      >
        <KeyboardAvoidingView
          className="flex-1"
          // A <Modal> window doesn't resize for the keyboard on Android: pad there too.
          behavior={inNativeModal || Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View className="flex-row items-center justify-between border-b border-border px-4 py-2">
            <Pressable
              onPress={() => setOpen(false)}
              accessibilityRole="button"
              accessibilityLabel={S.closeSearch}
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl"
            >
              <Icon as={X} size={22} className="text-foreground" />
            </Pressable>
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="flex-1 text-center text-lg font-bold text-foreground"
            >
              {S.title}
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
                placeholder={S.placeholder}
                placeholderClassName="text-muted-foreground"
                accessibilityLabel={S.inputLabel}
                maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                className="min-h-[44px] flex-1 rounded-xl border border-input bg-card px-4 py-3 text-start text-base text-foreground"
              />
              <Pressable
                onPress={() => void runSearch()}
                accessibilityRole="button"
                accessibilityLabel={S.search}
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
              {S.privacyNote}
            </Text>
            {searchError ? (
              <Text className="text-start text-sm text-destructive">
                {searchError}
              </Text>
            ) : null}
            {results && results.length === 0 ? (
              <Text className="text-start text-sm text-muted-foreground">
                {S.noResults}
              </Text>
            ) : null}
            {results?.map((item, idx) => (
              <Pressable
                key={`${item.ref}-${idx}`}
                onPress={() => pickResult(item)}
                accessibilityRole="button"
                accessibilityLabel={item.ref}
                className="gap-1.5 rounded-2xl border border-border bg-card p-4 active:bg-muted"
              >
                <Text className="text-start text-sm font-bold text-accent">
                  {item.ref}
                </Text>
                <Text className="text-start text-base leading-7 text-foreground">
                  {item.text}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );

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

      {inNativeModal ? (
        // Inside an RN <Modal> (a separate native window) the root PortalHost sits
        // underneath it, so the search would open invisibly behind the modal.
        <Modal
          visible={open}
          animationType="fade"
          presentationStyle="fullScreen"
          onRequestClose={() => setOpen(false)}
        >
          {searchBody}
        </Modal>
      ) : null}
      {open && !inNativeModal ? (
        <Portal name="bible-search-overlay">
          <FullWindowOverlay>
            <Animated.View
              entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
              style={StyleSheet.absoluteFill}
              className="bg-background"
            >
              {searchBody}
            </Animated.View>
          </FullWindowOverlay>
        </Portal>
      ) : null}
    </>
  );
}
