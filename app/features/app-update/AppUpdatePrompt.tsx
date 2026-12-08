import * as InAppUpdates from 'expo-in-app-updates';
import { useEffect, useState } from 'react';
import { Platform, Pressable, Text } from 'react-native';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { pick } from '../../lib/i18n/language';
import {
  beginUpdateCheck,
  claimAttention,
  consumeDevForcedAttention,
  getAttentionSnapshot,
  settleUpdateCheck,
} from '../attention/coordinator';
import { useAttentionSnapshot } from '../attention/useAttention';

const S = pick({
  ar: {
    title: 'فيه نسخة جديدة من روعي',
    body: 'حدّث التطبيق عشان توصلك آخر الإضافات والتصليحات.',
    later: 'بعدين',
    update: 'حدّث',
  },
  en: {
    title: "A new version of Ro'i is here",
    body: 'Update the app to get the latest additions and fixes.',
    later: 'Later',
    update: 'Update',
  },
});

/** Session whose update check already ran (the host remounts after every app-lock unlock). */
let checkedSessionId: number | null = null;

/**
 * Store update check, once per attention session (store builds only).
 * Android: Google Play's own in-app update overlay; Play Console update priority
 * picks flexible (<4) or immediate (>=4). It only works for installs from Play.
 * iOS: iTunes lookup, then our dialog; «حدّث» opens the App Store sheet.
 *
 * Highest priority in the attention coordinator (features/attention): it shows
 * only if no other self-appearing prompt took this session first; otherwise it
 * waits for the next session. Tips and the share prompt wait for this check
 * (settleUpdateCheck) so they are never joined by it. A Play update marked
 * IMMEDIATE (required) always starts.
 */
export function AppUpdatePrompt() {
  const [open, setOpen] = useState(false);
  const { sessionId } = useAttentionSnapshot();

  useEffect(() => {
    if (checkedSessionId === sessionId) return;
    checkedSessionId = sessionId;
    // Dev tools: show our dialog without asking the store (Play's overlay can't be forced).
    if (consumeDevForcedAttention('appUpdate')) {
      settleUpdateCheck(sessionId);
      setOpen(true);
      return;
    }
    if (__DEV__) {
      settleUpdateCheck(sessionId);
      return;
    }
    beginUpdateCheck(sessionId);
    void InAppUpdates.checkForUpdate()
      .then((r) => {
        // Stale answer from an older session: that session's turn is over.
        if (!r.updateAvailable || getAttentionSnapshot().sessionId !== sessionId) return;
        const granted = claimAttention('appUpdate').status === 'granted';
        if (Platform.OS === 'android') {
          const forced = r.serverUpdateType === 'IMMEDIATE' || r.updateInProgress === true;
          if (granted || forced) void InAppUpdates.startUpdate().catch(() => undefined);
          return;
        }
        if (granted) setOpen(true);
      })
      .catch(() => undefined)
      .finally(() => settleUpdateCheck(sessionId));
  }, [sessionId]);

  const update = () => {
    setOpen(false);
    void InAppUpdates.startUpdate().catch(() => undefined);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-start">{S.title}</DialogTitle>
          <DialogDescription className="text-start">
            {S.body}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Pressable
            onPress={() => setOpen(false)}
            accessibilityRole="button"
            className="min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text className="text-sm font-bold text-foreground">{S.later}</Text>
          </Pressable>
          <Pressable
            onPress={update}
            accessibilityRole="button"
            className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-3"
          >
            <Text className="text-sm font-bold text-primary-foreground">{S.update}</Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
