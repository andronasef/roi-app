import { Plus } from "lucide-react-native";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { Icon } from "../../components/ui/icon";
import { Text } from "../../components/ui/text";
import {
  ACCENTS,
  accentOf,
  CUSTOM_ACCENT,
  hslColor,
  PRESET_IDS,
  PRESETS,
} from "../../constants/appearance";
import { useAppearance } from "../../hooks/use-appearance";
import { useThemePreference } from "../../hooks/use-theme-preference";
import ar from "../../locales/ar.json";
import { ColorPickerDialog } from "./ColorPickerDialog";
import { SettingsPage } from "./SettingsLayout";
import { THEME_OPTIONS_UI } from "./options";
import { ReadingSection } from "./ReadingSettings";

/** المظهر: theme mode, preset, accent colour. */
export function AppearanceSettings() {
  const { theme, setTheme } = useThemePreference();
  const {
    preset,
    setPreset,
    accent,
    setAccent,
    custom,
    setCustomAccent,
    isDark,
  } = useAppearance();
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <SettingsPage
      title={ar.settingsAppearanceSection}
      overlays={
        <ColorPickerDialog
          open={pickerOpen}
          initial={custom}
          onClose={() => setPickerOpen(false)}
          onPick={setCustomAccent}
        />
      }
    >
      <View className="gap-4 rounded-2xl border border-border bg-card p-4">
        <View className="gap-2">
          <Text className="text-start text-sm font-bold text-foreground">
            {ar.themeLabel}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={ar.themeLabel}
            className="flex-row gap-2"
          >
            {THEME_OPTIONS_UI.map((option) => {
              const isSelected = theme === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setTheme(option.value)}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ checked: isSelected }}
                  className={`min-h-[44px] flex-1 items-center justify-center rounded-xl border px-3 py-2 ${
                    isSelected
                      ? "border-primary bg-primary"
                      : "border-border bg-background"
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      isSelected ? "text-primary-foreground" : "text-foreground"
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
            {ar.presetLabel}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={ar.presetLabel}
            className="flex-row gap-2"
          >
            {PRESET_IDS.map((id) => {
              const isSelected = preset === id;
              return (
                <Pressable
                  key={id}
                  onPress={() => setPreset(id)}
                  accessibilityRole="radio"
                  accessibilityLabel={PRESETS[id].label}
                  accessibilityState={{ checked: isSelected }}
                  className={`min-h-[44px] flex-1 items-center justify-center rounded-xl border px-3 py-2 ${
                    isSelected
                      ? "border-accent bg-accent"
                      : "border-border bg-background"
                  }`}
                >
                  <Text
                    className={`text-sm font-bold ${
                      isSelected ? "text-accent-foreground" : "text-foreground"
                    }`}
                  >
                    {PRESETS[id].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="gap-2 border-t border-border pt-4">
          <Text className="text-start text-sm font-bold text-foreground">
            {ar.accentLabel}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={ar.accentLabel}
            className="flex-row gap-3"
          >
            {ACCENTS.map((a) => {
              const isSelected = accent === a.id;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setAccent(a.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={a.label}
                  accessibilityState={{ checked: isSelected }}
                  className={`h-11 w-11 items-center justify-center rounded-full border-2 ${
                    isSelected ? "border-foreground" : "border-transparent"
                  }`}
                >
                  <View
                    className="h-8 w-8 rounded-full"
                    style={{
                      backgroundColor: hslColor(a[isDark ? "dark" : "light"]),
                    }}
                  />
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => setPickerOpen(true)}
              accessibilityRole="radio"
              accessibilityLabel={ar.accentCustom}
              accessibilityState={{ checked: accent === CUSTOM_ACCENT }}
              className={`h-11 w-11 items-center justify-center rounded-full border-2 ${
                accent === CUSTOM_ACCENT
                  ? "border-foreground"
                  : "border-transparent"
              }`}
            >
              {accent === CUSTOM_ACCENT ? (
                <View
                  className="h-8 w-8 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: hslColor(
                      accentOf(CUSTOM_ACCENT, custom)[
                        isDark ? "dark" : "light"
                      ],
                    ),
                  }}
                >
                  <Icon
                    as={Plus}
                    size={16}
                    className="text-accent-foreground"
                  />
                </View>
              ) : (
                <View className="h-8 w-8 items-center justify-center rounded-full border-2 border-dashed border-muted-foreground">
                  <Icon as={Plus} size={16} className="text-muted-foreground" />
                </View>
              )}
            </Pressable>
          </View>
        </View>
      </View>
      <ReadingSection />
    </SettingsPage>
  );
}
