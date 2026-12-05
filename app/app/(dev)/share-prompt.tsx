import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { SafeAreaView } from '@/components/SafeAreaView';
import { ROUTES } from '@/constants/app';
import { MIN_TOUCH } from '@/constants/theme';
import { db } from '@/features/db/client';
import type { SyncDatabase } from '@/features/db/events';
import {
  armDevForceShow,
  getSharePromptSession,
  isDevForceShowArmed,
  resetSharePromptSession,
  shouldSharePromptFor,
} from '@/features/share-prompt/rule';
import { SharePromptCard } from '@/features/share-prompt/SharePromptCard';
import { countMeaningfulActions, readPromptState } from '@/features/share-prompt/state';
import { resetSharePromptState } from '@/services/storage';

/** Dev-only (deep link roi://share-prompt): force-show, arm the real host, reset state. */
export default function SharePromptDevScreen() {
  const router = useRouter();
  const [cardOpen, setCardOpen] = useState(false);
  const [tick, setTick] = useState(0);

  // `tick` re-reads the readout after every action.
  void tick;
  const actions = countMeaningfulActions(db as unknown as SyncDatabase);
  const state = readPromptState();
  const session = getSharePromptSession();
  const decision = shouldSharePromptFor({ actions, state, session });

  const goHome = () => {
    if (router.canGoBack()) router.back();
    else router.replace(ROUTES.home);
  };

  const buttons = [
    { label: 'Show card now (auto mode)', onPress: () => setCardOpen(true) },
    {
      label: 'Arm host for next Home visit, then go Home',
      onPress: () => {
        armDevForceShow();
        goHome();
      },
    },
    {
      label: 'Reset prompt state',
      onPress: () => {
        resetSharePromptState();
        resetSharePromptSession();
        setTick((n) => n + 1);
      },
    },
  ];

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <ScrollView contentContainerClassName="gap-4 p-4">
        <Text className="text-lg font-bold text-foreground">Share prompt (dev)</Text>
        <View className="gap-1 rounded-xl border border-border bg-card p-3">
          <Text className="text-foreground">actions: {actions}</Text>
          <Text className="text-foreground">state: {JSON.stringify(state)}</Text>
          <Text className="text-foreground">session: {JSON.stringify(session)}</Text>
          <Text className="text-foreground">armed: {String(isDevForceShowArmed())}</Text>
          <Text className="text-foreground">shouldShare: {String(decision)}</Text>
        </View>
        {buttons.map(({ label, onPress }) => (
          <Pressable
            key={label}
            onPress={onPress}
            accessibilityRole="button"
            style={{ minHeight: MIN_TOUCH }}
            className="items-center justify-center rounded-xl bg-primary px-4 py-3 active:opacity-80"
          >
            <Text className="font-bold text-primary-foreground">{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <SharePromptCard
        open={cardOpen}
        onOpenChange={setCardOpen}
        mode="auto"
        onShared={() => setTick((n) => n + 1)}
        onLater={() => setCardOpen(false)}
        onNoThanks={() => setCardOpen(false)}
      />
    </SafeAreaView>
  );
}
