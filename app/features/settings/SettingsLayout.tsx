import { type Href, Link } from 'expo-router';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';

import { BackButton } from '../../components/BackButton';
import { SafeAreaView } from '../../components/SafeAreaView';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { ROUTES } from '../../constants/app';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import L from '../../locales';
import { isRtlUi } from '../../lib/i18n/language';
import { S } from './strings';

/** Points to the end side (forward): left in RTL, right in LTR. */
const ForwardChevron = isRtlUi() ? ChevronLeft : ChevronRight;

/** Screen shell shared by the settings list and every settings page. */
export function SettingsPage({
  title,
  isRoot = false,
  children,
  overlays,
}: {
  title: string;
  isRoot?: boolean;
  children: ReactNode;
  /** Dialogs/modals rendered outside the scroll view. */
  overlays?: ReactNode;
}) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View className="flex-row items-center gap-3 px-6 py-4">
          {isRoot ? (
            <BackButton />
          ) : (
            <BackButton fallback={ROUTES.settings} label={L.settingsBack} />
          )}
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="flex-1 text-start text-xl font-bold text-foreground"
          >
            {title}
          </Text>
        </View>
        <ScrollView
          className="flex-1 bg-background"
          contentContainerClassName="gap-6 px-6 pb-10 pt-2"
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      {overlays}
    </SafeAreaView>
  );
}

/** Titled card; children are separated by hairline dividers. */
export function SettingsGroup({
  title,
  children,
}: {
  title?: string;
  children: ReactNode;
}) {
  const items = Children.toArray(children);
  return (
    <View className="gap-2">
      {title ? (
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
          className="px-1 text-start text-sm font-bold text-muted-foreground"
        >
          {title}
        </Text>
      ) : null}
      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 ? <View className="ms-14 h-px bg-border" /> : null}
            {child}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

type RowProps = {
  icon: LucideIcon;
  label: string;
  value?: string;
  trailing?: ReactNode;
} & ({ href: Href; onPress?: never } | { onPress: () => void; href?: never });

/** One list row: icon, label, current value, chevron (or a custom trailing icon). */
export function SettingsRow({
  icon,
  label,
  value,
  trailing,
  href,
  onPress,
  disabled,
}: RowProps & { disabled?: boolean }) {
  const row = (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}${S.labelValueSep}${value}` : label}
      accessibilityState={{ disabled }}
      className="min-h-[52px] flex-row items-center gap-3 px-4 py-3 active:bg-muted"
    >
      <View className="h-8 w-8 items-center justify-center rounded-lg bg-muted">
        <Icon as={icon} size={18} className="text-accent" />
      </View>
      <Text className="flex-1 text-start text-base text-foreground">
        {label}
      </Text>
      {value ? (
        <Text
          numberOfLines={1}
          className="max-w-[45%] text-sm text-muted-foreground"
        >
          {value}
        </Text>
      ) : null}
      {trailing ?? (
        <Icon as={ForwardChevron} size={18} className="text-muted-foreground" />
      )}
    </Pressable>
  );
  return href ? (
    <Link href={href} asChild>
      {row}
    </Link>
  ) : (
    row
  );
}
