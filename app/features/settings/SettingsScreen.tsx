import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import {
  ExternalLink,
  Heart,
  Lock,
  MessageCircle,
  MessageSquarePlus,
  Palette,
  Share2,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { PRIVACY_POLICY_URL, ROUTES, SUPPORT_URLS } from '../../constants/app';
import { PRESETS } from '../../constants/appearance';
import { useAppearance } from '../../hooks/use-appearance';
import { useThemePreference } from '../../hooks/use-theme-preference';
import ar from '../../locales/ar.json';
import { track } from '../../services/telemetry';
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
import { getLockSettings } from '../security/app-lock';
import { SharePromptCard } from '../share-prompt/SharePromptCard';
import { recordCompleted } from '../share-prompt/state';
import { FONT_UI, THEME_OPTIONS_UI } from './options';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import {
  formatAppVersionLabel,
  openSupportUrl,
  requestAppReview,
} from './support';
import {
  getLeyaanaReminderSettings,
  getMemorizeToolSettings,
} from './tool-reminders';

const LEYAANA_COUNT_LABELS = ['', 'إشعار واحد', 'إشعارين', '٣ إشعارات'];

function readToolSummaries() {
  const gratitude = getGratitudeReminderSettings(db);
  const memorize = getMemorizeToolSettings(db);
  const leyaana = getLeyaanaReminderSettings(db);
  const sort = getDefaultIntercessionSort(db);
  const leyaanaOn = [
    leyaana.weeklyEnabled,
    leyaana.dailyEnabled,
    leyaana.monthlyEnabled,
  ].filter(Boolean).length;
  return {
    leyaana: leyaanaOn ? LEYAANA_COUNT_LABELS[leyaanaOn] : ar.settingsReminderOff,
    memorize: memorize.reminderEnabled
      ? formatArabicTime12h(memorize.reminderHour, memorize.reminderMinute)
      : ar.settingsReminderOff,
    sort: PRAYER_SORTS.find((o) => o.id === sort)?.label,
    gratitude: gratitude.enabled
      ? formatArabicTime12h(gratitude.hour, gratitude.minute)
      : ar.settingsReminderOff,
  };
}

/**
 * Settings list (SET-01..SET-04): general rows, one row per tool (each opens the
 * same page as the tool's gear), support actions, and app version footer.
 */
export function SettingsScreen() {
  const { theme } = useThemePreference();
  const { preset } = useAppearance();
  const { fontCandidate } = useScriptureSize();
  const { profile, refreshProfile } = useProfile();

  const [tools, setTools] = useState(readToolSummaries);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(() => getLockSettings().enabled);
  const [supportNotice, setSupportNotice] = useState<string | null>(null);
  const [isRunningSupportAction, setIsRunningSupportAction] = useState(false);
  const supportActionLockRef = useRef(false);
  const [shareOpen, setShareOpen] = useState(false);

  // Summaries change on the sub-pages; re-read them whenever the list is shown.
  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      setTools(readToolSummaries());
      setLockEnabled(getLockSettings().enabled);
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

  // 'share' = directed share card (manual mode); 'rate' = native in-app review (with platform store fallback); otherwise external URL.
  const runSupportAction = useCallback(
    async (action: { type: 'share' } | { type: 'rate' } | { type: 'url'; url: string }) => {
      if (supportActionLockRef.current) {
        return;
      }
      supportActionLockRef.current = true;
      setIsRunningSupportAction(true);
      setSupportNotice(null);

      try {
        if (action.type === 'share') {
          setShareOpen(true);
        } else if (action.type === 'rate') {
          const result = await requestAppReview({ fallbackRateUrl: SUPPORT_URLS.rate });
          if (!result.ok) {
            setSupportNotice('تعذر فتح صفحة التقييم دلوقتي — تأكد من الاتصال وحاول تاني');
          }
        } else if (!(await openSupportUrl(action.url)).ok) {
          setSupportNotice('تعذر فتح الرابط دلوقتي — تأكد من الاتصال وحاول تاني');
        }
      } catch {
        setSupportNotice('تعذر فتح نافذة المشاركة دلوقتي — جرّب تاني بعد شوية');
      } finally {
        supportActionLockRef.current = false;
        setIsRunningSupportAction(false);
      }
    },
    [],
  );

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
      action: { type: 'share' } as const,
      external: false,
    },
    {
      id: 'rate',
      label: uiCopy('settingsRateCta', profile.gender),
      icon: Heart,
      action: { type: 'rate' } as const,
      external: false,
    },
    {
      id: 'feedback',
      label: uiCopy('settingsFeedbackCta', profile.gender),
      icon: MessageSquarePlus,
      action: { type: 'url', url: SUPPORT_URLS.feedback } as const,
      external: true,
    },
    {
      id: 'whatsapp',
      label: ar.settingsWhatsapp,
      icon: MessageCircle,
      action: { type: 'url', url: SUPPORT_URLS.whatsapp } as const,
      external: true,
    },
    {
      id: 'privacy',
      label: 'سياسة الخصوصية',
      icon: ShieldCheck,
      action: { type: 'url', url: PRIVACY_POLICY_URL } as const,
      external: true,
    },
  ] as const;

  return (
    <SettingsPage
      title={ar.settingsTitle}
      isRoot
      overlays={
        <SharePromptCard
          open={shareOpen}
          onOpenChange={setShareOpen}
          mode="manual"
          onShared={() => {
            recordCompleted();
            track('share_prompt_shared');
          }}
        />
      }
    >
      <SettingsGroup title={ar.settingsGeneralSection}>
        <SettingsRow
          icon={UserRound}
          label={ar.settingsAccountSection}
          value={accountValue || undefined}
          href={ROUTES.settingsAccount}
        />
        <SettingsRow
          icon={Palette}
          label={ar.settingsAppearanceSection}
          value={[themeLabel, PRESETS[preset].label, fontLabel]
            .filter(Boolean)
            .join(' • ')}
          href={ROUTES.settingsAppearance}
        />
        <SettingsRow
          icon={Lock}
          label="قفل التطبيق بالبصمة"
          value={lockEnabled ? 'مفعّل' : 'مقفول'}
          href={ROUTES.settingsSecurity}
        />
      </SettingsGroup>

      <SettingsGroup title={ar.settingsToolsSection}>
        {(
          [
            ['leyaana', ROUTES.settingsLeyaana, tools.leyaana],
            ['memorize', ROUTES.settingsMemorize, tools.memorize],
            ['intercession', ROUTES.settingsIntercession, tools.sort],
            ['gratitude', ROUTES.settingsGratitude, tools.gratitude],
          ] as const
        ).map(([tool, href, value]) => (
          <SettingsRow
            key={tool}
            icon={HOME_REGISTRY[tool].icon}
            label={HOME_REGISTRY[tool].title}
            value={value}
            href={href}
          />
        ))}
      </SettingsGroup>

      <SettingsGroup title={ar.settingsSupportSection}>
        {supportRows.map((row) => (
          <SettingsRow
            key={row.id}
            icon={row.icon}
            label={row.label}
            onPress={() => void runSupportAction(row.action)}
            disabled={isRunningSupportAction}
            trailing={
              row.external ? (
                <Icon
                  as={ExternalLink}
                  size={16}
                  className="text-muted-foreground"
                />
              ) : null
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
