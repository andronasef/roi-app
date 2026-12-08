import type { BackupItemCounts } from '@roi/shared';
import { ActivityIndicator, Pressable, View } from 'react-native';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import { S } from './strings';

export interface RestorePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Backup origin: Google Drive (`SYNC-05`) or an offline `.zip` file (`SET-06`). */
  source: 'drive' | 'zip';
  /** Epoch ms the backup was exported at. */
  exportedAt: number;
  counts: BackupItemCounts;
  isRestoring?: boolean;
  /** Copywriting Contract error shown inline (`text-destructive`). */
  error?: string | null;
  onConfirm: () => void;
}

const SOURCE_LABEL: Record<RestorePreviewDialogProps['source'], string> = {
  drive: S.sourceDrive,
  zip: S.sourceZip,
};

/** Shared Restore Preview + Safe Merge dialog for Drive restore and `.zip` import. */
export function RestorePreviewDialog({
  open,
  onOpenChange,
  source,
  exportedAt,
  counts,
  isRestoring = false,
  error,
  onConfirm,
}: RestorePreviewDialogProps) {
  const rows = [
    S.countVerses(counts.verses),
    S.countPrayers(counts.prayers),
    S.countGratitudeLines(counts.gratitudeLines),
    S.countRecordings(counts.recordings),
    S.countReadingPlans(counts.readingPlans),
  ];

  return (
    <Dialog open={open} onOpenChange={(next) => !isRestoring && onOpenChange(next)}>
      <DialogContent className="rounded-2xl border border-border bg-background p-6">
        <DialogHeader className="gap-2">
          <DialogTitle
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="pe-6 text-start text-xl font-bold leading-snug text-foreground"
          >
            {S.previewTitle}
          </DialogTitle>
          <DialogDescription className="text-start text-base text-muted-foreground">
            {S.previewSubtitle(SOURCE_LABEL[source], new Date(exportedAt))}
          </DialogDescription>
        </DialogHeader>

        <View className="mt-4 gap-2 rounded-xl border border-border bg-background p-3">
          {rows.map((row) => (
            <Text
              key={row}
              maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
              className="text-start text-base text-foreground"
            >
              {row}
            </Text>
          ))}
        </View>

        <Text
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="mt-3 text-start text-sm text-muted-foreground"
        >
          {S.mergeNote}
        </Text>

        {error ? (
          <Text
            accessibilityRole="alert"
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="mt-3 text-start text-sm text-destructive"
          >
            {error}
          </Text>
        ) : null}

        <DialogFooter className="gap-2 pt-4">
          <Pressable
            onPress={onConfirm}
            disabled={isRestoring}
            accessibilityRole="button"
            accessibilityLabel={S.restoreAndMerge}
            accessibilityState={{ disabled: isRestoring }}
            className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3"
          >
            {isRestoring ? <ActivityIndicator size="small" /> : null}
            <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
              {S.restoreAndMerge}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onOpenChange(false)}
            disabled={isRestoring}
            accessibilityRole="button"
            accessibilityLabel={S.cancel}
            accessibilityState={{ disabled: isRestoring }}
            className="min-h-[44px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text className="text-sm font-bold text-foreground">{S.cancel}</Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
