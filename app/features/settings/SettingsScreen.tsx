import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import {
  ExternalLink,
  Heart,
  BookHeart,
  History,
  Lightbulb,
  Lock,
  MessageCircle,
  MessageSquarePlus,
  Palette,
  Share2,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { PRIVACY_POLICY_URL, ROUTES, SUPPORT_URLS } from '../../constants/app';
import { useThemePreference } from '../../hooks/use-theme-preference';
import L from '../../locales';
import { track } from '../../services/telemetry';
import { db, deviceClock } from '../db/client';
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
import { readTipsEnabled, saveTipsEnabled } from '../tips/repository';
import { S as TIP_S } from '../tips/strings';
import { FONT_UI, THEME_OPTIONS_UI } from './options';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';
import { S } from './strings';
import {
  formatAppVersionLabel,
  openSupportUrl,
  requestAppReview,
} from './support';
import {
  getLeyaanaReminderSettings,
  getMemorizeToolSettings,
  getReadingPlanReminderSettings,
} from './tool-reminders';

const LEYAANA_COUNT_LABELS = S.leyaanaCountLabels;

function readToolSummaries() {
  const gratitude = getGratitudeReminderSettings(db);
  const memorize = getMemorizeToolSettings(db);
  const leyaana = getLeyaanaReminderSettings(db);
  const sort = getDefaultIntercessionSort(db);
  const readingPlan = getReadingPlanReminderSettings(db);
  const leyaanaOn = [
    leyaana.weeklyEnabled,
    leyaana.dailyEnabled,
    leyaana.monthlyEnabled,
  ].filter(Boolean).length;
  return {
    leyaana: leyaanaOn ? LEYAANA_COUNT_LABELS[leyaanaOn] : L.settingsReminderOff,
    memorize: memorize.reminderEnabled
      ? formatArabicTime12h(memorize.reminderHour, memorize.reminderMinute)
      : L.settingsReminderOff,
    sort: PRAYER_SORTS.find((o) => o.id === sort)?.label,
    gratitude: gratitude.enabled
      ? formatArabicTime12h(gratitude.hour, gratitude.minute)
      : L.settingsReminderOff,
    readingPlan: readingPlan.enabled
      ? formatArabicTime12h(readingPlan.hour, readingPlan.minute)
      : L.settingsReminderOff,
  };
}

/**
 * Settings list (SET-01..SET-04): general rows, one row per tool (each opens the
 * same page as the tool's gear), support actions, and app version footer.
 */
export function SettingsScreen() {
  const { theme } = useThemePreference();
  const { fontCandidate } = useScriptureSize();
  const { profile, refreshProfile } = useProfile();

  const [tools, setTools] = useState(readToolSummaries);
  const [googleConnected, setGoogleConnected] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(() => getLockSettings().enabled);
  const [supportNotice, setSupportNotice] = useState<string | null>(null);
  const [isRunningSupportAction, setIsRunningSupportAction] = useState(false);
  const supportActionLockRef = useRef(false);
  const [shareOpen, setShareOpen] = useState(false);
  // «اعرض نصايح»: synced settings row (Drive / .zip), so it follows the user.
  const [tipsEnabled, setTipsEnabled] = useState(() => readTipsEnabled(db));
  const toggleTips = useCallback((next: boolean) => {
    saveTipsEnabled(db, deviceClock, next);
    setTipsEnabled(next);
  }, []);

  // Summaries change on the sub-pages; re-read them whenever the list is shown.
  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      setTools(readToolSummaries());
      setLockEnabled(getLockSettings().enabled);
      setTipsEnabled(readTipsEnabled(db));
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
            setSupportNotice(S.rateOpenError);
          }
        } else if (!(await openSupportUrl(action.url)).ok) {
          setSupportNotice(S.linkOpenError);
        }
      } catch {
        setSupportNotice(S.shareOpenError);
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
    googleConnected ? L.settingsGoogleConnected : null,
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
      label: L.settingsWhatsapp,
      icon: MessageCircle,
      action: { type: 'url', url: SUPPORT_URLS.whatsapp } as const,
      external: true,
    },
    {
      id: 'privacy',
      label: S.privacyPolicy,
      icon: ShieldCheck,
      action: { type: 'url', url: PRIVACY_POLICY_URL } as const,
      external: true,
    },
  ] as const;

  return (
    <SettingsPage
      title={L.settingsTitle}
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
      <SettingsGroup title={L.settingsGeneralSection}>
        <SettingsRow
          icon={UserRound}
          label={L.settingsAccountSection}
          value={accountValue || undefined}
          href={ROUTES.settingsAccount}
        />
        <SettingsRow
          icon={Palette}
          label={L.settingsAppearanceSection}
          value={[themeLabel, fontLabel]
            .filter(Boolean)
            .join(' • ')}
          href={ROUTES.settingsAppearance}
        />
        <SettingsRow
          icon={Lock}
          label={S.appLock}
          value={lockEnabled ? S.lockOn : S.lockOff}
          href={ROUTES.settingsSecurity}
        />
        <SettingsRow
          icon={Lightbulb}
          label={TIP_S.settingLabel}
          onPress={() => toggleTips(!tipsEnabled)}
          trailing={
            <ThemedSwitch
              value={tipsEnabled}
              onValueChange={toggleTips}
              accessibilityRole="switch"
              accessibilityLabel={TIP_S.settingLabel}
              accessibilityState={{ checked: tipsEnabled }}
            />
          }
        />
      </SettingsGroup>

      <SettingsGroup title={L.settingsToolsSection}>
        {(
          [
            ['leyaana', ROUTES.settingsLeyaana, tools.leyaana],
            ['memorize', ROUTES.settingsMemorize, tools.memorize],
            ['intercession', ROUTES.settingsIntercession, tools.sort],
            ['gratitude', ROUTES.settingsGratitude, tools.gratitude],
            ['readingPlan', ROUTES.settingsReadingPlan, tools.readingPlan],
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

      <SettingsGroup title={L.settingsSupportSection}>
        <SettingsRow
          icon={History}
          label={S.changelog}
          href={ROUTES.settingsChangelog}
        />
        <SettingsRow
          icon={BookHeart}
          label={S.story}
          href={ROUTES.settingsStory}
        />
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
