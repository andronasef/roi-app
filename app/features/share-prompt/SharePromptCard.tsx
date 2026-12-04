import { useCallback, useState } from 'react';
import { Pressable } from 'react-native';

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
import { uiCopy } from '../profile/ui-copy';
import { SHARE_PROMPT_SHEET_DELAY_MS } from './rule';
import { runShare, type ShareChannel } from './share';

type Phase = 'note' | 'sharing';

interface SharePromptCardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'auto' | 'manual';
  onShared: () => void;
}

/**
 * Directed share card. While the OS share sheet is up the Dialog is hidden (on iOS its
 * FullWindowOverlay would draw above the sheet); backing out of the sheet brings it back.
 */
export function SharePromptCard({ open, onOpenChange, onShared }: SharePromptCardProps) {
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

  const share = useCallback(
    async (channel: ShareChannel) => {
      setFailed(false);
      setPhase('sharing');
      await new Promise((resolve) => setTimeout(resolve, SHARE_PROMPT_SHEET_DELAY_MS));
      const result = await runShare(channel);
      if (result === 'shared') {
        onShared();
        handleOpenChange(false);
        return;
      }
      setPhase('note');
      setFailed(result === 'failed');
    },
    [handleOpenChange, onShared],
  );

  return (
    <Dialog open={open && phase !== 'sharing'} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-2xl border border-border bg-background p-6">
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
        {failed ? (
          <Text accessibilityRole="alert" className="text-start text-sm text-destructive">
            {ar.shareOpenFailed}
          </Text>
        ) : null}
        <DialogFooter className="flex-col gap-2 pt-2">
          <Pressable
            onPress={() => void share('story')}
            accessibilityRole="button"
            style={{ minHeight: MIN_TOUCH }}
            className="w-full items-center justify-center rounded-xl bg-primary px-6 py-3 active:opacity-80"
          >
            <Text className="text-sm font-bold text-primary-foreground">
              {uiCopy('shareStoryCta', gender)}
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
