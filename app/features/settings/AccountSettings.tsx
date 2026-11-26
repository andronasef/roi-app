import { formatArabicDate } from '@roi/shared';
import { useFocusEffect } from 'expo-router';
import { BarChart3, CheckCircle2 } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { ThemedSwitch } from '../../components/ThemedSwitch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { MAX_FONT_SIZE_MULTIPLIER } from '../../constants/theme';
import ar from '../../locales/ar.json';
import {
  getDriveLastSyncAt,
  setDriveInitialSyncDone,
} from '../../services/storage';
import {
  getTelemetryConsent,
  toggleTelemetryConsent,
  track,
} from '../../services/telemetry';
import { db } from '../db/client';
import type { SyncDatabase } from '../db/events';
import {
  getGoogleAccountStatus,
  requestGoogleDriveScopeUpgrade,
  signInWithGoogleDriveScope,
  type GoogleAccountStatus,
} from '../google/auth';
import { useProfile } from '../profile/context';
import type { Gender } from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import { inspectRemoteDriveBackup, runDriveSync } from '../sync/drive-sync';
import { useRestorePreview } from '../sync/useRestorePreview';
import { exportZipBackup, pickAndPreviewZipBackup } from '../sync/zip-backup';
import { SettingsPage } from './SettingsLayout';
import { validateSettingsProfile } from './support';

/** حسابك: name + gender (refreshes the whole app copy) and Google drive.appdata connect. */
export function AccountSettings() {
  const { profile, updateProfile, refreshProfile } = useProfile();

  const [nameInput, setNameInput] = useState<string>(profile.name);
  const [genderInput, setGenderInput] = useState<Gender>(profile.gender);
  // A restore can replace the stored profile; keep the form in step with it.
  useEffect(() => {
    setNameInput(profile.name);
    setGenderInput(profile.gender);
  }, [profile.name, profile.gender]);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);

  const [googleStatus, setGoogleStatus] = useState<GoogleAccountStatus>({
    signedIn: false,
    email: null,
    hasDriveScope: false,
  });
  const [googleDialogOpen, setGoogleDialogOpen] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);
  const googleConnectLockRef = useRef(false);

  const [lastSyncAt, setLastSyncAt] = useState<number | null>(
    getDriveLastSyncAt,
  );
  const [analyticsOn, setAnalyticsOn] = useState(getTelemetryConsent);

  const toggleAnalytics = useCallback(async (next: boolean) => {
    setAnalyticsOn(next);
    try {
      await toggleTelemetryConsent(next);
    } catch {
      setAnalyticsOn(!next);
    }
  }, []);
  const [driveAction, setDriveAction] = useState<'sync' | 'restore' | null>(
    null,
  );
  const [justSynced, setJustSynced] = useState(false);
  const [driveNotice, setDriveNotice] = useState<string | null>(null);
  const driveLockRef = useRef(false);

  const [zipAction, setZipAction] = useState<'export' | 'import' | null>(null);
  const [zipNotice, setZipNotice] = useState<string | null>(null);
  const zipLockRef = useRef(false);

  const restore = useRestorePreview(profile.gender, () => {
    setLastSyncAt(getDriveLastSyncAt());
  });

  const loadGoogleStatus = useCallback(async () => {
    const status = await getGoogleAccountStatus();
    setGoogleStatus(status);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshProfile();
      setLastSyncAt(getDriveLastSyncAt());
      let active = true;
      void getGoogleAccountStatus().then((status) => {
        if (active) {
          setGoogleStatus(status);
        }
      });
      return () => {
        active = false;
      };
    }, [refreshProfile]),
  );

  const clearNotices = () => {
    if (profileError) {
      setProfileError(null);
    }
    if (profileSavedNotice) {
      setProfileSavedNotice(false);
    }
  };

  const handleSaveProfile = useCallback(() => {
    const validation = validateSettingsProfile(nameInput, genderInput);
    if (!validation.valid) {
      setProfileSavedNotice(false);
      setProfileError(validation.error);
      return;
    }

    setProfileError(null);
    updateProfile(validation.profile);
    setNameInput(validation.profile.name);
    setGenderInput(validation.profile.gender);
    setProfileSavedNotice(true);
  }, [genderInput, nameInput, updateProfile]);

  const handleOpenGoogleDialog = useCallback(() => {
    if (googleConnectLockRef.current) {
      return;
    }
    setGoogleNotice(null);
    setGoogleDialogOpen(true);
  }, []);

  const handleConfirmGoogleConnect = useCallback(async () => {
    if (googleConnectLockRef.current) {
      return;
    }
    googleConnectLockRef.current = true;
    setIsConnectingGoogle(true);
    setGoogleNotice(null);

    try {
      const result = googleStatus.signedIn
        ? await requestGoogleDriveScopeUpgrade()
        : await signInWithGoogleDriveScope();

      if (result.status === 'success' && result.hasDriveScope) {
        try {
          track('drive_backup_connected');
        } catch {
          // Best-effort telemetry; never pass email or profile fields.
        }
        await loadGoogleStatus();
        setGoogleDialogOpen(false);
        // SYNC-01 / T-07-09: never push from a fresh sign-in before checking for a remote backup.
        try {
          // Reset per connect (a different account may already have a backup); runDriveSync
          // sets the flag again once the sync succeeds.
          setDriveInitialSyncDone(false);
          const preview = await inspectRemoteDriveBackup();
          if (preview) {
            restore.openDrive(preview);
          } else {
            const result = await runDriveSync(db as unknown as SyncDatabase);
            if (result.status === 'needs_restore_preview') {
              restore.openDrive(result.preview);
            } else {
              setLastSyncAt(getDriveLastSyncAt());
            }
          }
        } catch {
          setDriveNotice(uiCopy('driveSyncError', profile.gender));
        }
        return;
      }

      await loadGoogleStatus();
      setGoogleDialogOpen(false);
      setGoogleNotice(uiCopy('onboardingGoogleError', profile.gender));
    } finally {
      googleConnectLockRef.current = false;
      setIsConnectingGoogle(false);
    }
  }, [googleStatus.signedIn, loadGoogleStatus, profile.gender, restore]);

  const handleSyncNow = useCallback(async () => {
    if (driveLockRef.current) {
      return;
    }
    driveLockRef.current = true;
    setDriveAction('sync');
    setDriveNotice(null);
    setJustSynced(false);
    try {
      const result = await runDriveSync(db as unknown as SyncDatabase);
      if (result.status === 'synced') {
        setLastSyncAt(result.syncedAt);
        setJustSynced(true);
      } else if (result.status === 'needs_restore_preview') {
        restore.openDrive(result.preview);
      } else {
        setDriveNotice(uiCopy('driveSyncError', profile.gender));
      }
    } catch {
      setDriveNotice(uiCopy('driveSyncError', profile.gender));
    } finally {
      driveLockRef.current = false;
      setDriveAction(null);
    }
  }, [profile.gender, restore]);

  const handleRestoreFromDrive = useCallback(async () => {
    if (driveLockRef.current) {
      return;
    }
    driveLockRef.current = true;
    setDriveAction('restore');
    setDriveNotice(null);
    setJustSynced(false);
    try {
      const preview = await inspectRemoteDriveBackup();
      if (preview) {
        restore.openDrive(preview);
      } else {
        setDriveNotice(uiCopy('driveRemoteEmpty', profile.gender));
      }
    } catch {
      setDriveNotice(uiCopy('driveSyncError', profile.gender));
    } finally {
      driveLockRef.current = false;
      setDriveAction(null);
    }
  }, [profile.gender, restore]);

  const handleExportZip = useCallback(async () => {
    if (zipLockRef.current) {
      return;
    }
    zipLockRef.current = true;
    setZipAction('export');
    setZipNotice(null);
    try {
      await exportZipBackup(db as unknown as SyncDatabase);
    } catch {
      setZipNotice('تعذر تصدير النسخة الاحتياطية دلوقتي — جرّب تاني بعد شوية');
    } finally {
      zipLockRef.current = false;
      setZipAction(null);
    }
  }, []);

  const handleImportZip = useCallback(async () => {
    if (zipLockRef.current) {
      return;
    }
    zipLockRef.current = true;
    setZipAction('import');
    setZipNotice(null);
    try {
      const parsed = await pickAndPreviewZipBackup();
      if (parsed) {
        restore.openZip(parsed);
      }
    } catch {
      setZipNotice(uiCopy('zipInvalidError', profile.gender));
    } finally {
      zipLockRef.current = false;
      setZipAction(null);
    }
  }, [profile.gender, restore]);

  const isGoogleConnected = googleStatus.signedIn && googleStatus.hasDriveScope;

  return (
    <SettingsPage
      title={ar.settingsAccountSection}
      overlays={
        <>
          {restore.dialog}
          <Dialog open={googleDialogOpen} onOpenChange={setGoogleDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="text-start">
                  {ar.settingsConnectGoogle}
                </DialogTitle>
                <DialogDescription className="text-start">
                  {uiCopy('onboarding3GoogleDialogBody', profile.gender)}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Pressable
                  onPress={() => setGoogleDialogOpen(false)}
                  disabled={isConnectingGoogle}
                  accessibilityRole="button"
                  accessibilityLabel="إغلاق النافذة"
                  accessibilityState={{ disabled: isConnectingGoogle }}
                  className="min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
                >
                  <Text className="text-sm font-bold text-foreground">
                    إغلاق النافذة
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleConfirmGoogleConnect}
                  disabled={isConnectingGoogle}
                  accessibilityRole="button"
                  accessibilityLabel="متابعة مع جوجل"
                  accessibilityState={{ disabled: isConnectingGoogle }}
                  className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3"
                >
                  {isConnectingGoogle ? (
                    <ActivityIndicator size="small" />
                  ) : null}
                  <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
                    متابعة مع جوجل
                  </Text>
                </Pressable>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </>
      }
    >
      <View className="gap-4 rounded-2xl border border-border bg-card p-4">
        <Text className="text-start text-sm text-muted-foreground">
          {uiCopy('settingsEditPrompt', profile.gender)}
        </Text>

        <View className="gap-2">
          <Text className="text-start text-sm font-bold text-foreground">
            {ar.settingsNameLabel}
          </Text>
          <TextInput
            value={nameInput}
            onChangeText={(value) => {
              setNameInput(value);
              clearNotices();
            }}
            placeholder={uiCopy('onboarding2NamePlaceholder', genderInput)}
            placeholderClassName="text-muted-foreground"
            autoCapitalize="words"
            returnKeyType="done"
            accessibilityLabel={ar.settingsNameLabel}
            maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
            className="min-h-[44px] rounded-xl border border-input bg-background p-4 text-start text-base text-foreground"
          />
        </View>

        <View className="gap-2">
          <Text className="text-start text-sm font-bold text-foreground">
            {ar.settingsGenderLabel}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={ar.settingsGenderLabel}
            className="flex-row gap-4"
          >
            {(
              [
                { value: 'male', label: ar.settingsGenderMale },
                { value: 'female', label: ar.settingsGenderFemale },
              ] as const
            ).map((option) => {
              const isSelected = genderInput === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    setGenderInput(option.value);
                    clearNotices();
                  }}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ checked: isSelected }}
                  className={`min-h-[44px] flex-1 items-center justify-center rounded-xl border p-4 ${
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

        {profileError ? (
          <Text className="text-start text-sm text-destructive">
            {profileError}
          </Text>
        ) : null}

        {profileSavedNotice ? (
          <Text className="text-start text-sm font-bold text-accent">
            تم حفظ التعديلات
          </Text>
        ) : null}

        <Pressable
          onPress={handleSaveProfile}
          accessibilityRole="button"
          accessibilityLabel={ar.settingsSaveChanges}
          className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-6 py-4"
        >
          <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-primary-foreground">
            {ar.settingsSaveChanges}
          </Text>
        </Pressable>
      </View>

      <View className="gap-3 rounded-2xl border border-border bg-card p-4">
        {isGoogleConnected ? (
          <>
            <View className="flex-row items-center gap-3">
              <Icon as={CheckCircle2} size={20} className="text-accent" />
              <View className="flex-1 gap-1">
                <Text className="text-start text-sm font-bold text-accent">
                  {ar.settingsGoogleConnected}
                </Text>
                {googleStatus.email ? (
                  <Text className="text-start text-sm text-muted-foreground">
                    {googleStatus.email}
                  </Text>
                ) : null}
              </View>
            </View>
            <Text className="text-start text-sm text-muted-foreground">
              {lastSyncAt === null
                ? 'لسه ما اتعملتش مزامنة'
                : `آخر مزامنة: ${formatArabicDate(new Date(lastSyncAt))}`}
            </Text>
            <Text className="text-start text-sm text-muted-foreground">
              {uiCopy('drivePrivacyNote', profile.gender)}
            </Text>
            {driveNotice ? (
              <Text
                accessibilityRole="alert"
                className="text-start text-sm text-destructive"
              >
                {driveNotice}
              </Text>
            ) : null}
            <Pressable
              onPress={() => void handleSyncNow()}
              disabled={driveAction !== null}
              accessibilityRole="button"
              accessibilityLabel="مزامنة دلوقتي"
              accessibilityState={{ disabled: driveAction !== null }}
              className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3"
            >
              {driveAction === 'sync' ? (
                <ActivityIndicator size="small" />
              ) : null}
              <Text className="text-sm font-bold text-primary-foreground">
                {driveAction === 'sync'
                  ? 'جاري المزامنة...'
                  : justSynced
                    ? 'تمت المزامنة ✓'
                    : 'مزامنة دلوقتي'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleRestoreFromDrive()}
              disabled={driveAction !== null}
              accessibilityRole="button"
              accessibilityLabel="استعادة من جوجل درايف"
              accessibilityState={{ disabled: driveAction !== null }}
              className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3"
            >
              {driveAction === 'restore' ? (
                <ActivityIndicator size="small" />
              ) : null}
              <Text className="text-sm font-bold text-foreground">
                استعادة من جوجل درايف
              </Text>
            </Pressable>
          </>
        ) : (
          <View className="gap-3">
            <Text className="text-start text-sm text-muted-foreground">
              {uiCopy('settingsGoogleConnectHint', profile.gender)}
            </Text>

            {googleNotice ? (
              <Text className="text-start text-sm text-destructive">
                {googleNotice}
              </Text>
            ) : null}

            <Pressable
              onPress={handleOpenGoogleDialog}
              disabled={isConnectingGoogle}
              accessibilityRole="button"
              accessibilityLabel={ar.settingsConnectGoogle}
              accessibilityState={{ disabled: isConnectingGoogle }}
              className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3"
            >
              {isConnectingGoogle ? <ActivityIndicator size="small" /> : null}
              <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-foreground">
                {ar.settingsConnectGoogle}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      <View className="gap-3 rounded-2xl border border-border bg-card p-4">
        {zipNotice ? (
          <Text
            accessibilityRole="alert"
            className="text-start text-sm text-destructive"
          >
            {zipNotice}
          </Text>
        ) : null}
        {(
          [
            ['export', 'تصدير نسخة احتياطية (.zip)', handleExportZip],
            ['import', 'استيراد نسخة احتياطية (.zip)', handleImportZip],
          ] as const
        ).map(([action, label, onPress]) => (
          <Pressable
            key={action}
            onPress={() => void onPress()}
            disabled={zipAction !== null}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ disabled: zipAction !== null }}
            className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-background px-4 py-3"
          >
            {zipAction === action ? <ActivityIndicator size="small" /> : null}
            <Text className="text-sm font-bold text-foreground">{label}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() => void toggleAnalytics(!analyticsOn)}
        accessibilityRole="switch"
        accessibilityLabel="مشاركة بيانات الاستخدام والأعطال"
        accessibilityState={{ checked: analyticsOn }}
        className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4 active:bg-muted"
      >
        <View className="h-9 w-9 items-center justify-center rounded-xl bg-muted">
          <Icon as={BarChart3} size={18} className="text-accent" />
        </View>
        <View className="flex-1 gap-0.5">
          <Text className="text-start text-sm font-bold text-foreground">
            مشاركة بيانات الاستخدام والأعطال
          </Text>
          <Text className="text-start text-xs text-muted-foreground">
            مجهولة، من غير أي محتوى شخصي
          </Text>
        </View>
        <ThemedSwitch
          value={analyticsOn}
          onValueChange={(v) => void toggleAnalytics(v)}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </Pressable>
    </SettingsPage>
  );
}
