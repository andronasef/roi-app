import { Pressable, View } from 'react-native';

import { Text } from '../../components/ui/text';
import ar from '../../locales/ar.json';
import {
  Scripture,
  ScriptureSizeSlider,
  useScriptureSize,
} from '../scripture/scripture';
import { SettingsPage } from './SettingsLayout';
import { FONT_UI } from './options';

const SCRIPTURE_PREVIEW_SAMPLE = 'اَلرَّبُّ رَاعِيَّ فَلاَ يُعْوِزُنِي شَيْءٌ.';

/** القراءة: scripture font and size with a live preview. */
export function ReadingSettings() {
  const { fontCandidate, setFontCandidate } = useScriptureSize();

  return (
    <SettingsPage title={ar.settingsReading}>
      <View className="gap-4 rounded-2xl border border-border bg-card p-4">
        <View className="rounded-xl border border-border bg-background p-4">
          <Scripture className="text-start">{SCRIPTURE_PREVIEW_SAMPLE}</Scripture>
        </View>

        <View className="gap-2">
          <Text className="text-start text-sm font-bold text-foreground">
            {ar.fontLabel}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={ar.fontLabel}
            className="flex-row gap-2"
          >
            {FONT_UI.map((option) => {
              const isSelected = fontCandidate === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setFontCandidate(option.value)}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ checked: isSelected }}
                  className={`min-h-[44px] flex-1 items-center justify-center rounded-xl border px-3 py-2 ${
                    isSelected
                      ? 'border-primary bg-primary'
                      : 'border-border bg-background'
                  }`}
                >
                  <Text
                    className={`text-base font-bold ${
                      isSelected ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="gap-2 border-t border-border pt-4">
          <Text className="text-start text-sm font-bold text-foreground">
            {ar.scriptureSizeLabel}
          </Text>
          <ScriptureSizeSlider />
        </View>
      </View>
    </SettingsPage>
  );
}
