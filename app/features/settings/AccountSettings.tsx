import { useFocusEffect } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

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
import { track } from '../../services/telemetry';
import {
  getGoogleAccountStatus,
  requestGoogleDriveScopeUpgrade,
  signInWithGoogleDriveScope,
  type GoogleAccountStatus,
} from '../google/auth';
import { useProfile } from '../profile/context';
import type { Gender } from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import { SettingsPage } from './SettingsLayout';
import { validateSettingsProfile } from './support';

/** حسابك: name + gender (refreshes the whole app copy) and Google drive.appdata connect. */
export function AccountSettings() {
  const { profile, updateProfile, refreshProfile } = useProfile();

  const [nameInput, setNameInput] = useState<string>(profile.name);
  const [genderInput, setGenderInput] = useState<Gender>(profile.gender);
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

  const loadGoogleStatus = useCallback(async () => {
    const status = await getGoogleAccountStatus();
    setGoogleStatus(status);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshProfile();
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
        return;
      }

      await loadGoogleStatus();
      setGoogleDialogOpen(false);
      setGoogleNotice(uiCopy('onboardingGoogleError', profile.gender));
    } finally {
      googleConnectLockRef.current = false;
      setIsConnectingGoogle(false);
    }
  }, [googleStatus.signedIn, loadGoogleStatus, profile.gender]);

  const isGoogleConnected = googleStatus.signedIn && googleStatus.hasDriveScope;

  return (
    <SettingsPage
      title={ar.settingsAccountSection}
      overlays={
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
                {isConnectingGoogle ? <ActivityIndicator size="small" /> : null}
                <Text className="text-sm font-bold text-primary-foreground">
                  متابعة مع جوجل
                </Text>
              </Pressable>
            </DialogFooter>
          </DialogContent>
        </Dialog>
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
          <Text className="text-sm font-bold text-primary-foreground">
            {ar.settingsSaveChanges}
          </Text>
        </Pressable>
      </View>

      <View className="gap-3 rounded-2xl border border-border bg-card p-4">
        {isGoogleConnected ? (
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
              <Text className="text-sm font-bold text-foreground">
                {ar.settingsConnectGoogle}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </SettingsPage>
  );
}
