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

/**
 * Store update check, once per app launch (store builds only).
 * Android: Google Play's own in-app update overlay; Play Console update priority
 * picks flexible (<4) or immediate (>=4). It only works for installs from Play.
 * iOS: iTunes lookup, then our dialog; «حدّث» opens the App Store sheet.
 */
export function AppUpdatePrompt() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (__DEV__) return;
    if (Platform.OS === 'android') {
      void InAppUpdates.checkAndStartUpdate().catch(() => undefined);
      return;
    }
    void InAppUpdates.checkForUpdate()
      .then((r) => setOpen(r.updateAvailable))
      .catch(() => undefined);
  }, []);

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
