import { formatArabicDate, toArabicDigits, type BackupItemCounts } from '@roi/shared';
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
  drive: 'من جوجل درايف',
  zip: 'من ملف .zip',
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
    `${toArabicDigits(counts.verses)} آية في الحفظ`,
    `${toArabicDigits(counts.prayers)} صلاة`,
    `${toArabicDigits(counts.gratitudeLines)} سطر شكر`,
    `${toArabicDigits(counts.recordings)} تسجيل صوتي`,
  ];

  return (
    <Dialog open={open} onOpenChange={(next) => !isRestoring && onOpenChange(next)}>
      <DialogContent className="rounded-2xl border border-border bg-background p-6">
        <DialogHeader className="gap-2">
          <DialogTitle
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="pe-6 text-start text-xl font-bold leading-snug text-foreground"
          >
            معاينة النسخة الاحتياطية
          </DialogTitle>
          <DialogDescription className="text-start text-base text-muted-foreground">
            {`${SOURCE_LABEL[source]} · تاريخ النسخة: ${formatArabicDate(new Date(exportedAt))}`}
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
          بياناتك الحالية على الموبايل هتفضل موجودة وهيتم دمجها بأمان.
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
            accessibilityLabel="استعادة ودمج البيانات"
            accessibilityState={{ disabled: isRestoring }}
            className="min-h-[44px] w-full flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3"
          >
            {isRestoring ? <ActivityIndicator size="small" /> : null}
            <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
              استعادة ودمج البيانات
            </Text>
          </Pressable>
          <Pressable
            onPress={() => onOpenChange(false)}
            disabled={isRestoring}
            accessibilityRole="button"
            accessibilityLabel="إلغاء"
            accessibilityState={{ disabled: isRestoring }}
            className="min-h-[44px] w-full items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text className="text-sm font-bold text-foreground">إلغاء</Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
