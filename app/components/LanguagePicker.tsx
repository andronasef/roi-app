import { type AppLanguage, SUPPORTED_LANGUAGES } from '@roi/shared';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { changeAppLanguage, currentLanguage, pick } from '../lib/i18n';
import { Text } from './ui/text';

/** Each language is named in its own language, so anyone can find theirs. */
const NATIVE_NAMES: Record<AppLanguage, string> = {
  ar: 'العربية',
  en: 'English',
};

const S = pick({
  ar: {
    label: 'اللغة',
    hint: 'التطبيق هيقفل ويفتح تاني باللغة اللي تختارها. الآيات والمحتوى هيتحمّلوا باللغة الجديدة أول ما يكون فيه نت.',
  },
  en: {
    label: 'Language',
    hint: 'The app restarts in the language you pick. Verses and content download in the new language once you are online.',
  },
});

/**
 * App language radio group (Settings › المظهر والقراءة, and the first
 * onboarding screen). Picking a language saves it and restarts the app
 * (`changeAppLanguage`); the list follows SUPPORTED_LANGUAGES, so a new
 * language shows up here once it is added there.
 */
export function LanguagePicker({ showHint = true }: { showHint?: boolean }) {
  const active = currentLanguage();
  const [pending, setPending] = useState<AppLanguage | null>(null);

  return (
    <View className="gap-2">
      <Text className="text-start text-sm font-bold text-foreground">
        {S.label}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={S.label}
        className="flex-row gap-2"
      >
        {SUPPORTED_LANGUAGES.map((lang) => {
          const isSelected = (pending ?? active) === lang;
          return (
            <Pressable
              key={lang}
              disabled={pending !== null}
              onPress={() => {
                if (lang === active) return;
                setPending(lang);
                void changeAppLanguage(lang).catch(() => setPending(null));
              }}
              accessibilityRole="radio"
              accessibilityLabel={NATIVE_NAMES[lang]}
              accessibilityState={{ checked: isSelected }}
              className={`min-h-[44px] flex-1 items-center justify-center rounded-xl border px-3 py-2 ${
                isSelected
                  ? 'border-primary bg-primary'
                  : 'border-border bg-background'
              }`}
            >
              <Text
                className={`text-sm font-bold ${
                  isSelected ? 'text-primary-foreground' : 'text-foreground'
                }`}
              >
                {NATIVE_NAMES[lang]}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {showHint ? (
        <Text className="text-start text-xs text-muted-foreground">{S.hint}</Text>
      ) : null}
    </View>
  );
}
