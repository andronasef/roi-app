import { useState } from 'react';
import { personalizedTextSchema, type ContentKind } from '@roi/shared';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toaster';
import { fmt, localizeValidationMessage, useI18n } from '@/lib/i18n';
import {
  TRANSLATABLE_FIELDS,
  textDirection,
  translationStatus,
  type ContentTranslationEntry,
  type TranslationField,
  type TranslationFields,
  type TranslationLang,
} from '@/lib/translations';
import { RichContentEditor } from './RichContentEditor';

export interface TranslationEditorProps {
  kind: ContentKind;
  lang: TranslationLang;
  /** The item's Arabic fields, to show which translated fields are still missing. */
  arabic: TranslationFields;
  /** Stored translation for `lang`, if any. */
  initial?: ContentTranslationEntry;
  /** Save (`fields`) or clear (`null`) the translation; throw to keep the form as is. */
  onSave: (fields: TranslationFields | null) => Promise<void>;
}

type Draft = Record<TranslationField, string>;

const toDraft = (tr?: ContentTranslationEntry): Draft => ({
  title: tr?.title ?? '',
  text: tr?.text ?? '',
  textFemale: tr?.textFemale ?? '',
  ref: tr?.ref ?? '',
  verseRef: tr?.verseRef ?? '',
});

/**
 * One language's translation of a content item, below the Arabic form. Every field is optional
 * (an empty field shows the Arabic text in the app); the same content rules as Arabic apply.
 */
export function TranslationEditor({ kind, lang, arabic, initial, onSave }: TranslationEditorProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const [errors, setErrors] = useState<Partial<Record<TranslationField, string>>>({});
  const [saving, setSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const langName = t.translations.languageNames[lang];
  const dir = textDirection(lang);
  const fields = TRANSLATABLE_FIELDS[kind];
  const status = translationStatus(kind, arabic, initial);
  const mode = kind === 'verse' ? 'verse' : 'rich';
  const set = (field: TranslationField) => (value: string) => setDraft((d) => ({ ...d, [field]: value }));

  const validate = (): Partial<Record<TranslationField, string>> => {
    const next: Partial<Record<TranslationField, string>> = {};
    for (const field of fields) {
      const value = draft[field];
      if (!value.trim()) continue;
      if (field === 'text' || field === 'textFemale') {
        const parsed = personalizedTextSchema.shape.text.safeParse(value);
        if (!parsed.success) next[field] = localizeValidationMessage(parsed.error.issues[0]?.message ?? '', t);
      } else if (value.trim().length > 200) {
        next[field] = t.errors.tooLong;
      }
    }
    if (draft.textFemale.trim() && !draft.text.trim()) next.text = t.errors.requiredField;
    return next;
  };

  const run = async (fieldsOrNull: TranslationFields | null) => {
    setSaving(true);
    try {
      await onSave(fieldsOrNull);
      toast.success(t.toast.saved);
      if (!fieldsOrNull) setDraft(toDraft());
    } catch (error) {
      toast.error(
        error instanceof Error ? localizeValidationMessage(error.message, t) : t.errors.networkFailure,
      );
    } finally {
      setSaving(false);
    }
  };

  const save = async () => {
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const out: TranslationFields = {};
    for (const field of fields) out[field] = draft[field].trim() ? draft[field] : null;
    await run(out);
  };

  const inputField = (field: 'title' | 'ref' | 'verseRef', label: string) => (
    <div className="space-y-1">
      <Label htmlFor={`tr-${lang}-${field}`}>{label}</Label>
      <Input
        id={`tr-${lang}-${field}`}
        dir={dir}
        lang={lang}
        value={draft[field]}
        onChange={(e) => set(field)(e.target.value)}
      />
      <FieldError message={errors[field]} />
    </div>
  );

  const textField = (field: 'text' | 'textFemale', label: string) => (
    <div className="space-y-1">
      <span className="block text-sm font-bold">{label}</span>
      <RichContentEditor value={draft[field]} onChange={set(field)} mode={mode} ariaLabel={label} dir={dir} lang={lang} />
      <FieldError message={errors[field]} />
    </div>
  );

  return (
    <Card data-testid={`translation-${lang}`}>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle>{fmt(t.translations.heading, langName)}</CardTitle>
          {status === 'missing' ? (
            <Badge variant="warning">{fmt(t.translations.missingBadge, langName)}</Badge>
          ) : status === 'partial' ? (
            <Badge variant="secondary">{fmt(t.translations.partialBadge, langName)}</Badge>
          ) : null}
        </div>
        <CardDescription>{t.translations.hint}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {fields.includes('ref') ? inputField('ref', fmt(t.translations.refLabel, langName)) : null}
        {fields.includes('title') ? inputField('title', fmt(t.translations.titleLabel, langName)) : null}
        {fields.includes('verseRef') ? inputField('verseRef', fmt(t.translations.verseRefLabel, langName)) : null}
        {textField('text', fmt(t.translations.textLabel, langName))}
        {fields.includes('textFemale') ? textField('textFemale', fmt(t.translations.femaleTextLabel, langName)) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" loading={saving} onClick={() => void save()}>
            {fmt(t.translations.save, langName)}
          </Button>
          {initial ? (
            <Button type="button" variant="outline" disabled={saving} onClick={() => setConfirmClear(true)}>
              {fmt(t.translations.clear, langName)}
            </Button>
          ) : null}
        </div>
      </CardContent>

      <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.translations.clearConfirm.title}</AlertDialogTitle>
            <AlertDialogDescription>{t.translations.clearConfirm.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.translations.clearConfirm.cancel}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmClear(false);
                void run(null);
              }}
            >
              {t.translations.clearConfirm.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="text-sm font-bold text-destructive">
      {message}
    </p>
  ) : null;
}
