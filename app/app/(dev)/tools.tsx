import { reloadAppAsync } from 'expo';
import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { SafeAreaView } from '@/components/SafeAreaView';
import { ROUTES } from '@/constants/app';
import { MIN_TOUCH } from '@/constants/theme';
import { devForceAttention, startAttentionSession } from '@/features/attention/coordinator';
import { db, deviceClock } from '@/features/db/client';
import { armDevForceShow, resetSharePromptSession } from '@/features/share-prompt/rule';
import { clearHandledTips } from '@/features/tips/repository';
import { armDevTip } from '@/features/tips/session';
import { TIPS } from '@/features/tips/tips';
import {
  resetSharePromptState,
  setHomeIntroDismissed,
  setOnboardingCompleted,
  setReminderPromptDismissed,
  setTourSeen,
  setWhatsNewSeen,
} from '@/services/storage';

/**
 * Dev-only (Settings › Developer tools, route /tools): force-show every
 * self-appearing prompt, which otherwise appear only by chance, and reset the
 * state behind them. Gated by `(dev)/_layout.tsx`.
 */
const TOOLS = [
  ['leyaana', ROUTES.leyaana],
  ['memorize', ROUTES.memorize],
  ['intercession', ROUTES.intercession],
  ['gratitude', ROUTES.gratitude],
  ['readingPlan', ROUTES.readingPlan],
] as const;

export default function DevToolsScreen() {
  const router = useRouter();
  const [note, setNote] = useState('');

  // Pop back to Home (keeps the transition); the prompt shows there.
  const goHome = () => router.dismissTo(ROUTES.home);
  const push = (href: string) => router.push(href as Href);

  const forceTip = (id: string) => {
    clearHandledTips(db, deviceClock, [id]);
    devForceAttention('tip');
    armDevTip(id);
    goHome();
  };

  const resetAll = () => {
    startAttentionSession();
    resetSharePromptState();
    resetSharePromptSession();
    clearHandledTips(db, deviceClock);
    setWhatsNewSeen('');
    setHomeIntroDismissed(false);
    for (const [tool] of TOOLS) {
      setTourSeen(tool, false);
      setReminderPromptDismissed(tool, false);
    }
    setNote('Prompt state reset.');
  };

  const sections: { title: string; buttons: { label: string; onPress: () => void }[] }[] = [
    {
      title: 'Home prompts',
      buttons: [
        { label: "What's New", onPress: () => push(ROUTES.whatsNew) },
        {
          label: 'App update dialog',
          onPress: () => {
            devForceAttention('appUpdate');
            goHome();
          },
        },
        {
          label: 'Home intro',
          onPress: () => {
            setHomeIntroDismissed(false);
            devForceAttention('homeIntro');
            goHome();
          },
        },
        {
          label: 'Share prompt',
          onPress: () => {
            armDevForceShow();
            goHome();
          },
        },
      ],
    },
    {
      title: 'Tips',
      buttons: TIPS.map((t) => ({ label: `Tip: ${t.id}`, onPress: () => forceTip(t.id) })),
    },
    {
      title: 'Tool tours',
      buttons: TOOLS.map(([tool, route]) => ({
        label: `Tour: ${tool}`,
        onPress: () => {
          setTourSeen(tool, false);
          push(route);
        },
      })),
    },
    {
      title: 'Reminder cards (show while that tool\'s reminder is off)',
      buttons: TOOLS.map(([tool, route]) => ({
        label: `Reminder card: ${tool}`,
        onPress: () => {
          setReminderPromptDismissed(tool, false);
          setTourSeen(tool, true);
          push(route);
        },
      })),
    },
    {
      title: 'State',
      buttons: [
        { label: 'Reset all prompt state', onPress: resetAll },
        {
          label: 'Restart onboarding',
          onPress: () => {
            setOnboardingCompleted(false);
            void reloadAppAsync('dev: restart onboarding');
          },
        },
      ],
    },
    {
      title: 'Other dev screens',
      buttons: [
        { label: 'Spike', onPress: () => push(ROUTES.spike) },
        { label: 'Torture', onPress: () => push(ROUTES.torture) },
        { label: 'Share prompt', onPress: () => push(ROUTES.devSharePrompt) },
      ],
    },
  ];

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <ScrollView contentContainerClassName="gap-4 p-4" keyboardShouldPersistTaps="handled">
        <Text className="text-lg font-bold text-foreground">Developer tools</Text>
        {note ? <Text className="text-foreground">{note}</Text> : null}
        {sections.map(({ title, buttons }) => (
          <View key={title} className="gap-2">
            <Text className="text-sm font-bold text-muted-foreground">{title}</Text>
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
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
