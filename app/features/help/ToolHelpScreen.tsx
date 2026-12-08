import { type Href, useRouter } from 'expo-router';
import {
  ChevronDown,
  ExternalLink,
  MessageCircle,
  RotateCcw,
} from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { BackButton } from '@/components/BackButton';
import { SafeAreaView } from '@/components/SafeAreaView';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { SUPPORT_URLS } from '@/constants/app';
import { MAX_FONT_SIZE_MULTIPLIER } from '@/constants/theme';
import { HOME_REGISTRY } from '@/features/home/registry';
import { useProfile } from '@/features/profile/context';
import { openSupportUrl } from '@/features/settings/support';
import { setTourSeen } from '@/services/storage';
import {
  resolveGenderedText,
  TOOL_HELP_CONTENT,
  type ToolId,
} from './help-content';
import { HELP_STRINGS as S } from './strings';

interface ToolHelpScreenProps {
  tool: ToolId;
}

export function ToolHelpScreen({ tool }: ToolHelpScreenProps) {
  const router = useRouter();
  const { profile } = useProfile();
  const gender = profile.gender;
  const content = TOOL_HELP_CONTENT[tool];
  const ToolIcon = HOME_REGISTRY[tool].icon;

  const scrollViewRef = useRef<ScrollView>(null);
  const faqSectionY = useRef(0);
  const faqItemOffsets = useRef<Record<string, number>>({});

  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(
    content.faqs[0]?.id ?? null,
  );
  const [activeChipId, setActiveChipId] = useState<string | null>(
    content.faqs[0]?.id ?? null,
  );

  const handleReplayTour = useCallback(() => {
    setTourSeen(tool, false);
    router.push(`${content.route}?replayTour=1` as Href);
  }, [content.route, router, tool]);

  const handleSelectChip = useCallback((faqId: string) => {
    setActiveChipId(faqId);
    setExpandedFaqId(faqId);
    const itemOffset = faqItemOffsets.current[faqId];
    if (itemOffset !== undefined) {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, faqSectionY.current + itemOffset - 16),
        animated: true,
      });
    }
  }, []);

  const handleToggleFaq = useCallback((faqId: string) => {
    setActiveChipId(faqId);
    setExpandedFaqId((prev) => (prev === faqId ? null : faqId));
  }, []);

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <View className="flex-row items-center gap-3 px-6 py-3">
        <BackButton label={S.back} />
        <Text
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="flex-1 text-xl font-bold text-foreground"
        >
          {S.screenTitle(content.title)}
        </Text>
      </View>

      <ScrollView
        ref={scrollViewRef}
        className="flex-1"
        contentContainerClassName="px-6 pt-2 pb-16 gap-6"
        showsVerticalScrollIndicator={false}
      >
        {/* Purpose Summary Card */}
        <View className="gap-2 rounded-2xl border border-border bg-card p-4">
          <View className="flex-row items-center gap-2">
            <Icon as={ToolIcon} size={22} className="text-accent" />
            <Text
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-xl font-bold text-foreground"
            >
              {content.title}
            </Text>
          </View>
          <Text className="text-base leading-6 text-foreground">
            {resolveGenderedText(content.purpose, gender)}
          </Text>
        </View>

        {/* Replay Tour CTA */}
        <Pressable
          onPress={handleReplayTour}
          accessibilityRole="button"
          accessibilityLabel={S.replayTour}
          className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 py-3"
        >
          <Icon as={RotateCcw} size={18} className="text-accent" />
          <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-foreground">
            {S.replayTour}
          </Text>
        </Pressable>

        {/* FAQ Shortcut Chips */}
        <View className="gap-3">
          <Text className="text-sm font-bold text-muted-foreground">
            {S.faqHeading}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2"
          >
            {content.faqs.map((faq) => {
              const isActive = activeChipId === faq.id;
              return (
                <Pressable
                  key={faq.id}
                  onPress={() => handleSelectChip(faq.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                  className={`min-h-[44px] items-center justify-center rounded-xl border bg-card px-4 py-2 ${
                    isActive ? 'border-accent' : 'border-border'
                  }`}
                >
                  <Text className="text-sm font-bold text-foreground">
                    {faq.chipLabel}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Collapsible FAQ Accordions */}
        <View
          className="gap-3"
          onLayout={(e) => {
            faqSectionY.current = e.nativeEvent.layout.y;
          }}
        >
          {content.faqs.map((faq) => {
            const isExpanded = expandedFaqId === faq.id;
            return (
              <View
                key={faq.id}
                onLayout={(e) => {
                  faqItemOffsets.current[faq.id] = e.nativeEvent.layout.y;
                }}
                className="overflow-hidden rounded-2xl border border-border bg-card"
              >
                <Pressable
                  onPress={() => handleToggleFaq(faq.id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  className="min-h-[44px] flex-row items-center justify-between gap-3 p-4"
                >
                  <Text className="flex-1 text-base font-bold text-foreground">
                    {faq.question}
                  </Text>
                  <View
                    style={{
                      transform: [{ rotate: isExpanded ? '180deg' : '0deg' }],
                    }}
                  >
                    <Icon
                      as={ChevronDown}
                      size={20}
                      className="text-muted-foreground"
                    />
                  </View>
                </Pressable>
                {isExpanded ? (
                  <View className="px-4 pb-4">
                    <Text className="text-base leading-6 text-muted-foreground">
                      {resolveGenderedText(faq.answer, gender)}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {/* Support Footer */}
        <View className="gap-3 rounded-2xl border border-border bg-card p-4">
          <Text className="text-sm font-bold text-foreground">
            {S.needMoreHelp}
          </Text>
          <View className="gap-2">
            <Pressable
              onPress={() => {
                void openSupportUrl(SUPPORT_URLS.whatsapp);
              }}
              accessibilityRole="button"
              accessibilityLabel={S.whatsapp}
              className="min-h-[44px] flex-row items-center justify-between rounded-xl border border-border bg-background px-4 py-3"
            >
              <View className="flex-row items-center gap-2">
                <Icon as={MessageCircle} size={18} className="text-accent" />
                <Text className="text-sm font-bold text-foreground">
                  {S.whatsapp}
                </Text>
              </View>
              <Icon
                as={ExternalLink}
                size={16}
                className="text-muted-foreground"
              />
            </Pressable>

            <Pressable
              onPress={() => {
                void openSupportUrl(SUPPORT_URLS.support);
              }}
              accessibilityRole="button"
              accessibilityLabel={S.sendQuestion}
              className="min-h-[44px] flex-row items-center justify-between rounded-xl border border-border bg-background px-4 py-3"
            >
              <Text className="text-sm font-bold text-foreground">
                {S.sendQuestion}
              </Text>
              <Icon
                as={ExternalLink}
                size={16}
                className="text-muted-foreground"
              />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
