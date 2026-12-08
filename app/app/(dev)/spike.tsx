import { toArabicDigits } from '@roi/shared';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from 'react-native';

import { SafeAreaView } from '@/components/SafeAreaView';
import { SPIKE_CHECK_TIMEOUT_MS } from '@/constants/spike';
import { MIN_TOUCH } from '@/constants/theme';
import {
  AUTOMATIC_CHECKS,
  getDeviceLocaleTag,
  getTelemetryConsent,
  runGoogleSignInCheck,
  sendSpikeTestEvent,
  throwSpikeSentinelError,
  toggleTelemetryConsent,
  triggerSpikeTestCrash,
} from '@/features/spike/rows';
import {
  runChecks,
  summaryLine,
  type SpikeCheckResult,
} from '@/features/spike/runner';
import L from '@/locales';

const CHECK_TITLES: Record<string, string> = {
  spikeRowRtl: L.spikeRowRtl,
  spikeRowFonts: L.spikeRowFonts,
  spikeRowMmkv: L.spikeRowMmkv,
  spikeRowSqlite: L.spikeRowSqlite,
  spikeRowReanimated: L.spikeRowReanimated,
  spikeRowFsrs: L.spikeRowFsrs,
  spikeRowFirebase: L.spikeRowFirebase,
  spikeRowWidget: L.spikeRowWidget,
};

type ManualStatus = 'idle' | 'running' | 'pass' | 'fail';

export default function SpikeScreen() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [results, setResults] = useState<SpikeCheckResult[]>([]);
  const [running, setRunning] = useState(true);
  const [consentEnabled, setConsentEnabled] = useState(getTelemetryConsent);
  const [eventSent, setEventSent] = useState(false);
  const [googleStatus, setGoogleStatus] = useState<ManualStatus>('idle');
  const [googleError, setGoogleError] = useState<string | null>(null);

  const localeTag = getDeviceLocaleTag();

  const runAllChecks = useCallback(async () => {
    const nextResults = await runChecks(
      AUTOMATIC_CHECKS,
      SPIKE_CHECK_TIMEOUT_MS,
    );
    return nextResults;
  }, []);

  useEffect(() => {
    let cancelled = false;
    void runAllChecks().then((nextResults) => {
      if (cancelled) {
        return;
      }
      setResults(nextResults);
      setRunning(false);
      console.log(summaryLine(Platform.OS, nextResults));
    });
    return () => {
      cancelled = true;
    };
  }, [runAllChecks]);

  const handleRerun = async () => {
    setRunning(true);
    try {
      const nextResults = await runAllChecks();
      setResults(nextResults);
      console.log(summaryLine(Platform.OS, nextResults));
    } catch {
      console.warn('spike rerun failed');
    } finally {
      setRunning(false);
    }
  };

  const handleToggleConsent = async (next: boolean) => {
    try {
      await toggleTelemetryConsent(next);
      setConsentEnabled(next);
    } catch {
      console.warn('telemetry consent update failed');
      setConsentEnabled(getTelemetryConsent());
    }
  };

  const handleSendTestEvent = async () => {
    try {
      await sendSpikeTestEvent();
      setEventSent(true);
    } catch {
      console.warn('spike test event failed');
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleStatus('running');
    setGoogleError(null);
    try {
      const ok = await runGoogleSignInCheck();
      setGoogleStatus(ok ? 'pass' : 'fail');
    } catch (error) {
      setGoogleStatus('fail');
      setGoogleError(
        error instanceof Error ? error.message.slice(0, 160) : String(error),
      );
    }
  };

  const passCount = results.filter((r) => r.status === 'pass').length;
  const failCount = results.filter((r) => r.status === 'fail').length;
  const currentSummaryLine = summaryLine(Platform.OS, results);

  const googleStatusText =
    googleStatus === 'pass'
      ? L.spikeStatusPass
      : googleStatus === 'fail'
        ? L.spikeStatusFail
        : googleStatus === 'running'
          ? L.spikeRunning
          : L.spikeStatusPending;

  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="px-5 py-6 gap-4"
      >
      {from === 'widget' ? (
        <View className="rounded-2xl border border-accent bg-card px-4 py-3">
          <Text className="text-center text-base font-bold text-foreground">
            {L.spikeFromWidgetBanner}
          </Text>
        </View>
      ) : null}

      <Text
        accessibilityRole="header"
        className="text-center text-2xl font-bold text-foreground"
      >
        {L.spikeTitle}
      </Text>

      <View className="flex-row items-center justify-between rounded-2xl border border-border bg-card p-4">
        <Text testID={currentSummaryLine} className="text-base font-bold text-foreground">
          {running
            ? L.spikeRunning
            : `${L.spikeSummaryLabel}: ${toArabicDigits(passCount)} ${L.spikePassCountLabel} · ${toArabicDigits(failCount)} ${L.spikeFailCountLabel}`}
        </Text>
        <Pressable
          onPress={() => void handleRerun()}
          accessibilityRole="button"
          accessibilityLabel={L.spikeRerun}
          style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH }}
          className="items-center justify-center rounded-xl bg-primary px-4 py-2"
        >
          <Text className="text-sm font-medium text-primary-foreground">
            {L.spikeRerun}
          </Text>
        </Pressable>
      </View>

      <View className="gap-2.5">
        {results.map((result) => {
          const title = CHECK_TITLES[result.titleKey] ?? result.titleKey;
          const isPass = result.status === 'pass';
          return (
            <View
              key={result.id}
              className="gap-1 rounded-2xl border border-border bg-card p-3.5"
            >
              <View className="flex-row items-center justify-between gap-2">
                <Text className="flex-1 text-sm font-medium text-foreground">
                  {title}
                </Text>
                <Text
                  className={`text-sm font-bold ${
                    isPass ? 'text-accent' : 'text-destructive'
                  }`}
                >
                  {isPass ? L.spikeStatusPass : L.spikeStatusFail}
                </Text>
              </View>
              {result.id === 'rtl' ? (
                <Text className="text-xs text-muted-foreground">
                  {`${L.spikeLocaleLabel}: ${localeTag}`}
                </Text>
              ) : null}
              {result.reason ? (
                <Text className="text-xs text-destructive">
                  {result.reason}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>

      <View className="mt-2 gap-3 rounded-2xl border border-border bg-card p-4">
        <Text
          accessibilityRole="header"
          className="text-base font-bold text-foreground"
        >
          {L.spikeManualHeading}
        </Text>

        <View
          style={{ minHeight: MIN_TOUCH }}
          className="flex-row items-center justify-between gap-3"
        >
          <View className="flex-1">
            <Text className="text-sm font-medium text-foreground">
              {L.spikeManualConsent}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {consentEnabled ? L.spikeManualConsentOn : L.spikeManualConsentOff}
            </Text>
          </View>
          <Switch
            value={consentEnabled}
            onValueChange={(next) => void handleToggleConsent(next)}
            accessibilityRole="switch"
            accessibilityLabel={L.spikeManualConsent}
          />
        </View>

        <Pressable
          onPress={() => void handleSendTestEvent()}
          accessibilityRole="button"
          accessibilityLabel={L.spikeManualTestEvent}
          style={{ minHeight: MIN_TOUCH }}
          className="flex-row items-center justify-between rounded-xl border border-border bg-background px-4 py-2.5"
        >
          <Text className="text-sm font-medium text-foreground">
            {L.spikeManualTestEvent}
          </Text>
          {eventSent ? (
            <Text className="text-xs font-bold text-accent">
              {L.spikeManualEventSent}
            </Text>
          ) : null}
        </Pressable>

        <Pressable
          onPress={triggerSpikeTestCrash}
          accessibilityRole="button"
          accessibilityLabel={L.spikeManualTestCrash}
          style={{ minHeight: MIN_TOUCH }}
          className="items-center justify-center rounded-xl border border-border bg-background px-4 py-2.5"
        >
          <Text className="text-sm font-medium text-foreground">
            {L.spikeManualTestCrash}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => throwSpikeSentinelError()}
          accessibilityRole="button"
          accessibilityLabel={L.spikeManualSentinelError}
          style={{ minHeight: MIN_TOUCH }}
          className="items-center justify-center rounded-xl border border-border bg-background px-4 py-2.5"
        >
          <Text className="text-sm font-medium text-foreground">
            {L.spikeManualSentinelError}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => void handleGoogleSignIn()}
          accessibilityRole="button"
          accessibilityLabel={L.spikeManualGoogleSignIn}
          style={{ minHeight: MIN_TOUCH }}
          className="flex-row items-center justify-between rounded-xl border border-border bg-background px-4 py-2.5"
        >
          <Text className="text-sm font-medium text-foreground">
            {L.spikeManualGoogleSignIn}
          </Text>
          <Text className="text-xs font-bold text-muted-foreground">
            {googleStatusText}
          </Text>
        </Pressable>
        {googleError ? (
          <Text className="text-xs text-destructive">{googleError}</Text>
        ) : null}

        <View className="rounded-xl border border-border bg-background p-3">
          <Text className="text-xs leading-5 text-muted-foreground">
            {L.spikeManualWidgetInstructions}
          </Text>
        </View>
      </View>
      </ScrollView>
    </SafeAreaView>
  );
}
