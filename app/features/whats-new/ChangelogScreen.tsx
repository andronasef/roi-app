import { Link } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { ROUTES } from '../../constants/app';
import { isRtlUi } from '../../lib/i18n/language';
import { SettingsPage } from '../settings/SettingsLayout';
import { RELEASES } from './releases';
import { WHATS_NEW_STRINGS as S } from './strings';

// Points forward: left in RTL, right in LTR.
const ForwardChevron = isRtlUi() ? ChevronLeft : ChevronRight;

/** «سجل التحديثات»: every release, newest first; each opens its slides. */
export function ChangelogScreen() {
  return (
    <SettingsPage title={S.changelogTitle}>
      {RELEASES.map((release) => {
        const label = S.version(release.version);
        return (
          <Link
            key={release.version}
            href={{ pathname: ROUTES.whatsNew, params: { version: release.version } }}
            asChild
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label}
              className="min-h-[44px] gap-3 rounded-2xl border border-border bg-card p-4 active:bg-muted"
            >
              <View className="flex-row items-center gap-3">
                <Text className="flex-1 text-start text-base font-bold text-foreground">
                  {label}
                </Text>
                <Icon as={ForwardChevron} size={18} className="text-muted-foreground" />
              </View>
              {release.slides.map((slide) => (
                <View key={slide.id} className="gap-0.5">
                  <Text className="text-start text-sm font-bold text-foreground">
                    {slide.title}
                  </Text>
                  <Text className="text-start text-sm text-muted-foreground">
                    {slide.body}
                  </Text>
                  <Text className="text-start text-xs font-bold text-accent">
                    {S.where(slide.where)}
                  </Text>
                </View>
              ))}
            </Pressable>
          </Link>
        );
      })}
    </SettingsPage>
  );
}
