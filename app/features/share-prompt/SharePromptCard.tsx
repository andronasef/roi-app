import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER, MIN_TOUCH } from '../../constants/theme';
import ar from '../../locales/ar.json';
import { useProfile } from '../profile/context';
import { uiCopy, type UiCopyKey } from '../profile/ui-copy';
import { SHARE_PROMPT_SHEET_DELAY_MS, SHARE_PROMPT_THANKS_MS } from './rule';
import { runShare, type ShareChannel } from './share';

type Phase = 'note' | 'sharing' | 'thanks';

interface SharePromptCardProps {
  open: boolean;
  /** X, backdrop, Android back and the thank-you timeout. A close is never a share. */
  onOpenChange: (open: boolean) => void;
  /** Auto mode adds بعدين / لا شكراً; manual (Settings) shows only the three channels. */
  mode: 'auto' | 'manual';
  /** Fires once, on the transition to the thank-you. */
  onShared: () => void;
  /** Auto mode: the host persists the choice and closes the card itself. */
  onLater?: () => void;
  onNoThanks?: () => void;
}

const CHANNELS: readonly { channel: ShareChannel; label: UiCopyKey; primary?: boolean }[] = [
  { channel: 'story', label: 'shareStoryCta', primary: true },
  { channel: 'social', label: 'shareSocialCta' },
  { channel: 'message', label: 'shareMessageCta' },
];

/**
 * Directed share card. While the OS share sheet is up the Dialog is hidden (on iOS its
 * FullWindowOverlay would draw above the sheet); backing out of the sheet brings it back.
 */
export function SharePromptCard({
  open,
  onOpenChange,
  mode,
  onShared,
  onLater,
  onNoThanks,
}: SharePromptCardProps) {
  const { profile } = useProfile();
  const gender = profile.gender;
  const [phase, setPhase] = useState<Phase>('note');
  const [failed, setFailed] = useState(false);

  // Every card-initiated close goes through here so the next open starts on the note.
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) {
        setPhase('note');
        setFailed(false);
      }
      onOpenChange(next);
    },
    [onOpenChange],
  );

  useEffect(() => {
    if (phase !== 'thanks') return;
    const timer = setTimeout(() => handleOpenChange(false), SHARE_PROMPT_THANKS_MS);
    return () => clearTimeout(timer);
  }, [phase, handleOpenChange]);

  const share = useCallback(
    async (channel: ShareChannel) => {
      setFailed(false);
      setPhase('sharing');
      await new Promise((resolve) => setTimeout(resolve, SHARE_PROMPT_SHEET_DELAY_MS));
      const result = await runShare(channel);
      if (result === 'shared') {
        setPhase('thanks');
        onShared();
        return;
      }
      setPhase('note');
      setFailed(result === 'failed');
    },
    [onShared],
  );

  return (
    <Dialog open={open && phase !== 'sharing'} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-2xl border border-border bg-background p-6">
        {phase === 'thanks' ? (
          <DialogHeader>
            <DialogTitle
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="pe-6 text-start text-xl font-bold leading-snug text-foreground"
            >
              {uiCopy('shareThanks', gender)}
            </DialogTitle>
          </DialogHeader>
        ) : (
          <DialogHeader className="gap-2">
            <DialogTitle
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="pe-6 text-start text-xl font-bold leading-snug text-foreground"
            >
              {uiCopy('shareTitle', gender)}
            </DialogTitle>
            <DialogDescription className="text-start text-base leading-relaxed text-muted-foreground">
              {uiCopy('shareBody', gender)}
            </DialogDescription>
          </DialogHeader>
        )}
        {phase !== 'thanks' && failed ? (
          <Text accessibilityRole="alert" className="text-start text-sm text-destructive">
            {ar.shareOpenFailed}
          </Text>
        ) : null}
        {phase !== 'thanks' ? (
          <DialogFooter className="flex-col gap-2 pt-2">
            {CHANNELS.map(({ channel, label, primary }) => (
              <Pressable
                key={channel}
                onPress={() => void share(channel)}
                accessibilityRole="button"
                style={{ minHeight: MIN_TOUCH }}
                className={
                  primary
                    ? 'w-full items-center justify-center rounded-xl bg-primary px-6 py-3 active:opacity-80'
                    : 'w-full items-center justify-center rounded-xl border border-border bg-card px-6 py-3 active:opacity-80'
                }
              >
                <Text
                  className={
                    primary
                      ? 'text-sm font-bold text-primary-foreground'
                      : 'text-sm font-bold text-foreground'
                  }
                >
                  {uiCopy(label, gender)}
                </Text>
              </Pressable>
            ))}
            {mode === 'auto' ? (
              <View className="flex-row items-center justify-center gap-2">
                <Pressable
                  onPress={onLater}
                  accessibilityRole="button"
                  style={{ minHeight: MIN_TOUCH }}
                  className="flex-1 items-center justify-center px-4 active:opacity-70"
                >
                  <Text className="text-sm text-muted-foreground">{ar.shareLaterCta}</Text>
                </Pressable>
                <Pressable
                  onPress={onNoThanks}
                  accessibilityRole="button"
                  style={{ minHeight: MIN_TOUCH }}
                  className="flex-1 items-center justify-center px-4 active:opacity-70"
                >
                  <Text className="text-sm text-muted-foreground">{ar.shareNoThanksCta}</Text>
                </Pressable>
              </View>
            ) : null}
          </DialogFooter>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
