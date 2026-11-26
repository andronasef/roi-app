import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import {
  BookOpenText,
  ExternalLink,
  Heart,
  HelpCircle,
  MessageCircle,
  Palette,
  Share2,
  UserRound,
} from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { Share } from 'react-native';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { ROUTES, SUPPORT_URLS } from '../../constants/app';
import { PRESETS } from '../../constants/appearance';
import { useAppearance } from '../../hooks/use-appearance';
import { useThemePreference } from '../../hooks/use-theme-preference';
import ar from '../../locales/ar.json';
import { db } from '../db/client';
import { getGoogleAccountStatus } from '../google/auth';
import { formatArabicTime12h } from '../gratitude/ArabicPickers';
import { getGratitudeReminderSettings } from '../gratitude/repository';
import { HOME_REGISTRY } from '../home/registry';
import { PRAYER_SORTS } from '../intercession/models';
import { getDefaultIntercessionSort } from '../intercession/repository';
import { useProfile } from '../profile/context';
import { uiCopy } from '../profile/ui-copy';
import { useScriptureSize } from '../scripture/scripture';
import { FONT_UI, THEME_OPTIONS_UI } from './options';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import {
  buildShareMessage,
  formatAppVersionLabel,
  openSupportUrl,
} from './support';

function readToolSummaries() {
  const reminder = getGratitudeReminderSettings(db);
  const sort = getDefaultIntercessionSort(db);
  return {
    sort: PRAYER_SORTS.find((o) => o.id === sort)?.label,
    reminder: reminder.enabled
      ? formatArabicTime12h(reminder.hour, reminder.minute)
      : ar.settingsReminderOff,
  };
}

/**
 * Settings list (SET-01): grouped rows, each opening its own page —
 * حسابك, المظهر, القراءة, one row per tool that has settings, plus the
 * support actions (share, rate, help, WhatsApp) and the app version footer.
 */
export function SettingsScreen() {
  const { theme } = useThemePreference();
  const { preset } = useAppearance();
  const { fontCandidate } = useScriptureSize();
  const { profile, refreshProfile } = useProfile();

  const [tools, setTools] = useState(readToolSummaries);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [supportNotice, setSupportNotice] = useState<string | null>(null);
  const [isRunningSupportAction, setIsRunningSupportAction] = useState(false);
  const supportActionLockRef = useRef(false);

  // Summaries change on the sub-pages; re-read them whenever the list is shown.
  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      setTools(readToolSummaries());
      let active = true;
      void getGoogleAccountStatus().then((status) => {
        if (active) {
          setGoogleConnected(status.signedIn && status.hasDriveScope);
        }
      });
      return () => {
        active = false;
      };
    }, [refreshProfile]),
  );

  // url null = share sheet; otherwise open the external link.
  const runSupportAction = useCallback(async (url: string | null) => {
    if (supportActionLockRef.current) {
      return;
    }
    supportActionLockRef.current = true;
    setIsRunningSupportAction(true);
    setSupportNotice(null);

    try {
      if (url === null) {
        await Share.share({ message: buildShareMessage(SUPPORT_URLS.share) });
      } else if (!(await openSupportUrl(url)).ok) {
        setSupportNotice('تعذر فتح الرابط دلوقتي — تأكد من الاتصال وحاول تاني');
      }
    } catch {
      setSupportNotice('تعذر فتح نافذة المشاركة دلوقتي — جرّب تاني بعد شوية');
    } finally {
      supportActionLockRef.current = false;
      setIsRunningSupportAction(false);
    }
  }, []);

  const appVersionLabel = formatAppVersionLabel(
    Constants.expoConfig?.version ?? '0.1.0',
  );

  const accountValue = [
    profile.name.trim(),
    googleConnected ? ar.settingsGoogleConnected : null,
  ]
    .filter(Boolean)
    .join(' • ');
  const themeLabel = THEME_OPTIONS_UI.find((o) => o.value === theme)?.label;
  const fontLabel = FONT_UI.find((o) => o.value === fontCandidate)?.label;

  const supportRows = [
    {
      id: 'share',
      label: uiCopy('settingsShareCta', profile.gender),
      icon: Share2,
      url: null,
    },
    {
      id: 'rate',
      label: uiCopy('settingsRateCta', profile.gender),
      icon: Heart,
      url: SUPPORT_URLS.rate,
    },
    {
      id: 'help',
      label: uiCopy('settingsHelpCta', profile.gender),
      icon: HelpCircle,
      url: SUPPORT_URLS.support,
    },
    {
      id: 'whatsapp',
      label: ar.settingsWhatsapp,
      icon: MessageCircle,
      url: SUPPORT_URLS.whatsapp,
    },
  ] as const;

  return (
    <SettingsPage title={ar.settingsTitle} isRoot>
      <SettingsGroup>
        <SettingsRow
          icon={UserRound}
          label={ar.settingsAccountSection}
          value={accountValue || undefined}
          href={ROUTES.settingsAccount}
        />
      </SettingsGroup>

      <SettingsGroup title={ar.settingsAppearanceSection}>
        <SettingsRow
          icon={Palette}
          label={ar.settingsAppearance}
          value={[themeLabel, PRESETS[preset].label].filter(Boolean).join(' • ')}
          href={ROUTES.settingsAppearance}
        />
        <SettingsRow
          icon={BookOpenText}
          label={ar.settingsReading}
          value={fontLabel}
          href={ROUTES.settingsReading}
        />
      </SettingsGroup>

      <SettingsGroup title={ar.settingsToolsSection}>
        <SettingsRow
          icon={HOME_REGISTRY.intercession.icon}
          label={HOME_REGISTRY.intercession.title}
          value={tools.sort}
          href={ROUTES.settingsIntercession}
        />
        <SettingsRow
          icon={HOME_REGISTRY.gratitude.icon}
          label={HOME_REGISTRY.gratitude.title}
          value={tools.reminder}
          href={ROUTES.settingsGratitude}
        />
      </SettingsGroup>

      <SettingsGroup title={ar.settingsSupportSection}>
        {supportRows.map((row) => (
          <SettingsRow
            key={row.id}
            icon={row.icon}
            label={row.label}
            onPress={() => void runSupportAction(row.url)}
            disabled={isRunningSupportAction}
            trailing={
              <Icon
                as={ExternalLink}
                size={16}
                className="text-muted-foreground"
              />
            }
          />
        ))}
      </SettingsGroup>

      {supportNotice ? (
        <Text className="text-start text-sm text-destructive">
          {supportNotice}
        </Text>
      ) : null}

      <Text className="pt-2 text-center text-sm text-muted-foreground">
        {appVersionLabel}
      </Text>
    </SettingsPage>
  );
}
