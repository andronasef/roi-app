import { Bell } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AnimatedCollapse } from '../../components/AnimatedCollapse';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import {
  getReminderPromptDismissed,
  setReminderPromptDismissed,
  type ReminderToolKey,
} from '../../services/storage';
import { useTourBlocksPrompts } from '../attention/useAttention';
import { useProfile } from '../profile/context';
import { pick } from '../../lib/i18n/language';
import { uiCopy } from '../profile/ui-copy';

const S = pick({
  ar: { enable: 'فعّل التذكير', notNow: 'مش دلوقتي' },
  en: { enable: 'Turn on reminder', notNow: 'Not now' },
});

export interface ReminderPromptCardProps {
  tool: ReminderToolKey;
  /** Whether the tool's reminder is already enabled. When true, the card is hidden. */
  enabled: boolean;
  /** Called when the user taps "فعّل التذكير". */
  onEnable: () => void | Promise<void>;
  /** Optional callback after the user taps "مش دلوقتي". */
  onDismiss?: () => void;
  /** Show inline permission-denied guidance if OS notification permission was refused. */
  permissionDenied?: boolean;
}

/**
 * Calm dismissible first-visit notification prompt card (D-05, 06-UI-SPEC.md).
 * Shown only when the tool's reminder is OFF, not previously dismissed, and the
 * tool's first-run tour is not due or showing.
 */
export function ReminderPromptCard({
  tool,
  enabled,
  onEnable,
  onDismiss,
  permissionDenied = false,
}: ReminderPromptCardProps) {
  const { profile } = useProfile();
  const [dismissed, setDismissed] = useState(() =>
    getReminderPromptDismissed(tool),
  );
  const [busy, setBusy] = useState(false);
  // Never at the same time as this screen's first-run tour: wait until it ends
  // (or a later visit). See features/attention/coordinator.ts.
  const tourBlocking = useTourBlocksPrompts(tool);

  const handleDismiss = () => {
    setReminderPromptDismissed(tool, true);
    setDismissed(true);
    onDismiss?.();
  };

  const handleEnable = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      await onEnable();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatedCollapse visible={!enabled && !dismissed && !tourBlocking} collapseGap={16}>
      <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row items-center gap-2">
        <Icon as={Bell} size={18} className="text-accent" />
        <Text className="flex-1 text-start text-base font-bold text-foreground">
          {uiCopy('reminderPromptHeading', profile.gender)}
        </Text>
      </View>

      <Text className="text-start text-sm text-muted-foreground">
        {uiCopy('reminderPromptBody', profile.gender)}
      </Text>

      {permissionDenied ? (
        <Text className="text-start text-sm text-destructive">
          {uiCopy('notificationDeniedError', profile.gender)}
        </Text>
      ) : null}

      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={S.enable}
          disabled={busy}
          onPress={() => void handleEnable()}
          className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-2 active:opacity-80 disabled:opacity-50"
        >
          <Text className="text-sm font-bold text-primary-foreground">
            {S.enable}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={S.notNow}
          disabled={busy}
          onPress={handleDismiss}
          className="min-h-[44px] items-center justify-center rounded-xl px-4 py-2 active:opacity-70"
        >
          <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-muted-foreground">
            {S.notNow}
          </Text>
        </Pressable>
      </View>
      </View>
    </AnimatedCollapse>
  );
}
