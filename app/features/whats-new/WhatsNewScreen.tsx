import { toArabicDigits } from '@roi/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton } from '../../components/BackButton';
import { SafeAreaView } from '../../components/SafeAreaView';
import { TabPager } from '../../components/TabPager';
import { Text } from '../../components/ui/text';
import { ROUTES } from '../../constants/app';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { findRelease, LATEST_RELEASE, markWhatsNewSeen } from './releases';

/** «إيه الجديد»: one release's slides in a swipeable, RTL pager. */
export function WhatsNewScreen() {
  const router = useRouter();
  const { version } = useLocalSearchParams<{ version?: string }>();
  const release = findRelease(version);
  const [index, setIndex] = useState(0);
  const last = release.slides.length - 1;

  // Marked on open (not on «تمام») so every way of leaving counts and Home won't
  // push it again. An older release opened from the Changelog never touches it.
  const isLatest = release === LATEST_RELEASE;
  useEffect(() => {
    if (isLatest) markWhatsNewSeen();
  }, [isLatest]);

  const onNext = () => {
    if (index < last) {
      setIndex(index + 1);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.push(ROUTES.home);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <View className="flex-row items-center gap-3 px-6 py-4">
        <BackButton label="رجوع" />
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="flex-1 text-start text-xl font-bold text-foreground"
        >
          إيه الجديد
        </Text>
      </View>

      <TabPager
        hideTabBar
        tabs={release.slides.map((s) => ({ id: s.id, label: s.title }))}
        activeIndex={index}
        onChange={setIndex}
        pages={release.slides.map(({ id, title, body, where, Mockup }) => (
          <View key={id} className="gap-4">
            <Mockup />
            <Text
              accessibilityRole="header"
              className="text-center text-xl font-bold text-foreground"
            >
              {title}
            </Text>
            <Text className="text-center text-base leading-relaxed text-muted-foreground">
              {body}
            </Text>
            <Text className="text-center text-sm font-bold text-accent">
              فين: {where}
            </Text>
          </View>
        ))}
      />

      <View className="gap-4 px-6 pb-4 pt-2">
        <View
          accessible
          accessibilityLabel={`الشريحة ${toArabicDigits(index + 1)} من ${toArabicDigits(last + 1)}`}
          className="flex-row items-center justify-center gap-2"
        >
          {release.slides.map((s, i) => (
            <View
              key={s.id}
              className={`h-2 rounded-full ${i === index ? 'w-6 bg-accent' : 'w-2 bg-border'}`}
            />
          ))}
        </View>
        <Pressable
          onPress={onNext}
          accessibilityRole="button"
          className="min-h-[48px] items-center justify-center rounded-xl bg-primary px-6 py-3 active:opacity-80"
        >
          <Text className="text-base font-bold text-primary-foreground">
            {index < last ? 'التالي' : 'تمام'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
