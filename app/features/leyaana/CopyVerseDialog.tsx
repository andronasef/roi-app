import { personalize } from '@roi/shared';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import type { Gender, UserProfile } from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import { Scripture } from '../scripture/scripture';
import { S } from './strings';
import {
  formatVerseForCopy,
  hasGenderVariant,
  hasNamePlaceholder,
} from './copy';

export interface CopyVerseTarget {
  ref: string;
  text: string;
  textFemale?: string | null;
}

export interface CopyVerseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  verse: CopyVerseTarget | null;
  profile: UserProfile;
  onCopy: (formattedText: string) => void;
}

/**
 * Recipient-aware verse copy modal (ME-07, D-13):
 * Asks whether the verse is for the user ("ليا أنا") or someone else ("هبعتها لحد"),
 * letting the sender pick recipient gender and optional name with live preview.
 */
export function CopyVerseDialog({
  open,
  onOpenChange,
  verse,
  profile,
  onCopy,
}: CopyVerseDialogProps) {
  const [mode, setMode] = useState<'choose' | 'recipient'>('choose');
  const [recipientGender, setRecipientGender] = useState<Gender>('male');
  const [recipientName, setRecipientName] = useState('');

  useEffect(() => {
    if (open) {
      setMode('choose');
      setRecipientGender('male');
      setRecipientName('');
    }
  }, [open, verse]);

  if (!verse) {
    return null;
  }

  const showGenderPicker = hasGenderVariant(verse);
  const showNameInput = hasNamePlaceholder(verse);

  const recipientProfile: UserProfile = {
    name: showNameInput ? recipientName.trim() : '',
    gender: showGenderPicker ? recipientGender : profile.gender,
  };

  const previewText = personalize(
    { text: verse.text, textFemale: verse.textFemale },
    recipientProfile,
  );

  const handleCopyForSelf = () => {
    onCopy(formatVerseForCopy(verse, profile));
    onOpenChange(false);
  };

  const handleCopyForRecipient = () => {
    onCopy(formatVerseForCopy(verse, recipientProfile));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border border-border bg-background p-6">
        <DialogHeader>
          <DialogTitle
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="pe-6 text-start text-xl font-bold leading-snug text-foreground"
          >
            {uiCopy('leyaanaCopyQuestion', profile.gender)}
          </DialogTitle>
        </DialogHeader>

        <View className="gap-3">
          <Pressable
            onPress={handleCopyForSelf}
            accessibilityRole="button"
            accessibilityLabel={S.copyForMe}
            className="min-h-[44px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-foreground">{S.copyForMe}</Text>
          </Pressable>

          <Pressable
            onPress={() => setMode('recipient')}
            accessibilityRole="button"
            accessibilityLabel={S.copyForSomeone}
            accessibilityState={{ selected: mode === 'recipient' }}
            className={`min-h-[44px] w-full items-center justify-center rounded-xl border px-4 py-3 ${
              mode === 'recipient'
                ? 'border-primary bg-primary'
                : 'border-border bg-card'
            }`}
          >
            <Text
              className={`text-sm font-bold ${
                mode === 'recipient'
                  ? 'text-primary-foreground'
                  : 'text-foreground'
              }`}
            >
              {S.copyForSomeone}
            </Text>
          </Pressable>
        </View>

        {mode === 'recipient' ? (
          <View className="gap-4 pt-1">
            {showGenderPicker ? (
              <View
                accessibilityRole="radiogroup"
                accessibilityLabel={S.recipientGender}
                className="flex-row gap-3"
              >
                <Pressable
                  onPress={() => setRecipientGender('male')}
                  accessibilityRole="radio"
                  accessibilityLabel={S.boy}
                  accessibilityState={{ selected: recipientGender === 'male' }}
                  className={`min-h-[44px] flex-1 items-center justify-center rounded-xl border px-4 py-3 ${
                    recipientGender === 'male'
                      ? 'border-primary bg-primary'
                      : 'border-border bg-card'
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      recipientGender === 'male'
                        ? 'text-primary-foreground'
                        : 'text-foreground'
                    }`}
                  >
                    {S.boy}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setRecipientGender('female')}
                  accessibilityRole="radio"
                  accessibilityLabel={S.girl}
                  accessibilityState={{
                    selected: recipientGender === 'female',
                  }}
                  className={`min-h-[44px] flex-1 items-center justify-center rounded-xl border px-4 py-3 ${
                    recipientGender === 'female'
                      ? 'border-primary bg-primary'
                      : 'border-border bg-card'
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      recipientGender === 'female'
                        ? 'text-primary-foreground'
                        : 'text-foreground'
                    }`}
                  >
                    {S.girl}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {showNameInput ? (
              <TextInput
                value={recipientName}
                onChangeText={setRecipientName}
                placeholder={S.recipientName}
                placeholderClassName="text-muted-foreground"
                accessibilityLabel={S.recipientName}
                autoCapitalize="words"
                className="min-h-[44px] rounded-xl border border-input bg-card p-4 text-start text-base text-foreground"
              />
            ) : null}

            <View className="gap-2 rounded-2xl border border-border bg-card p-4">
              <Scripture className="text-start">{previewText}</Scripture>
              <Text className="text-start text-sm text-muted-foreground">
                {verse.ref}
              </Text>
            </View>

            <Pressable
              onPress={handleCopyForRecipient}
              accessibilityRole="button"
              accessibilityLabel={S.copyVerse}
              className="min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-6 py-4"
            >
              <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
                {S.copyVerse}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <DialogFooter>
          <Pressable
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            accessibilityLabel={S.closeDialog}
            className="min-h-[44px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text className="text-sm font-bold text-foreground">
              {S.closeDialog}
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
