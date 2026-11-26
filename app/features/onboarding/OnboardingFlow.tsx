import { personalize, toArabicDigits } from '@roi/shared';
import {
  BookOpen,
  HeartHandshake,
  NotebookPen,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Dimensions,
  I18nManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from '@/components/SafeAreaView';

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
import {
  setDriveInitialSyncDone,
  setOnboardingCompleted,
} from '../../services/storage';
import { track } from '../../services/telemetry';
import { db } from '../db/client';
import type { SyncDatabase } from '../db/events';
import { signInWithGoogleDriveScope } from '../google/auth';
import { useProfile } from '../profile/context';
import type { Gender } from '../profile/repository';
import { uiCopy } from '../profile/ui-copy';
import { Scripture } from '../scripture/scripture';
import { inspectRemoteDriveBackup, runDriveSync } from '../sync/drive-sync';
import { useRestorePreview } from '../sync/useRestorePreview';
import { validateOnboardingIdentity } from './starter-verses';

export interface OnboardingFlowProps {
  onComplete: () => void;
}

interface ToolPreviewRow {
  readonly id: 'leyaana' | 'memorize' | 'intercession' | 'gratitude';
  readonly title: string;
  readonly summary: string;
  readonly icon: LucideIcon;
}

const TOOL_PREVIEWS: readonly ToolPreviewRow[] = [
  {
    id: 'leyaana',
    title: 'ليا أنا',
    summary: 'آيات باسمك مخصوصة ليك',
    icon: Sparkles,
  },
  {
    id: 'memorize',
    title: 'حفظ الآيات',
    summary: 'راجع آياتك المحفوظة في وقتها من غير ما تنسى',
    icon: BookOpen,
  },
  {
    id: 'intercession',
    title: 'تشفع',
    summary: 'افتكر الناس اللي بتصلي لأجلهم كل يوم',
    icon: HeartHandshake,
  },
  {
    id: 'gratitude',
    title: 'دفتر الشكر',
    summary: 'افتكر تشكر ربنا كل يوم على كل حاجة في حياتك',
    icon: NotebookPen,
  },
] as const;

const ONBOARDING_EXAMPLE_VERSE = {
  ref: 'تك ٣٩: ٢',
  text: 'وَكَانَ الرَّبُّ مَعَ {الاسم} فَكَانَ رَجُلًا نَاجِحًا، وَكَانَ فِي بَيْتِ سَيِّدِهِ الْمِصْرِيِّ.',
  textFemale:
    'وَكَانَ الرَّبُّ مَعَ {الاسم} فَكَانَتْ امْرَأَةً نَاجِحَةً، وَكَانَتْ فِي بَيْتِ سَيِّدِهَا الْمِصْرِيِّ.',
};

const SGN = I18nManager.isRTL ? -1 : 1;
const SLIDE_DURATION = 260;

type OnboardingStep = 1 | 2 | 3;

function GoogleLogoIcon({ size = 18 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </Svg>
  );
}

function StepPagePanel({
  index,
  width,
  progress,
  active,
  children,
}: {
  index: number;
  width: number;
  progress: { get: () => number };
  active: boolean;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (index - progress.get()) * width * SGN }],
  }));

  return (
    <Animated.View
      style={[
        { position: 'absolute', top: 0, bottom: 0, start: 0, width },
        style,
      ]}
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName="flex-grow justify-between gap-6 px-6 pb-8 pt-2"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </Animated.View>
  );
}

/**
 * 3-screen RTL Onboarding flow (HOME-01, HOME-02, PERS-01, D-01..D-03):
 * 1. What Ro'i is + 4 core tools
 * 2. Required name + gender (ولد / بنت) persisted to SQLite settings
 * 3. Compact feature examples (including a short personalized verse) + skippable Google Sign-In
 */
export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const { profile, updateProfile } = useProfile();

  const [step, setStep] = useState<OnboardingStep>(1);
  const [pageWidth, setPageWidth] = useState(
    () => Dimensions.get('window').width,
  );
  const progress = useSharedValue(0);

  const [nameInput, setNameInput] = useState<string>(() => profile.name);
  const [selectedGender, setSelectedGender] = useState<Gender | null>(() =>
    profile.name.trim().length > 0 ? profile.gender : null,
  );
  const [identityError, setIdentityError] = useState<string | null>(null);

  const [googleDialogOpen, setGoogleDialogOpen] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [googleNotice, setGoogleNotice] = useState<string | null>(null);

  const googleSignInLockRef = useRef(false);

  const effectiveGender: Gender = selectedGender ?? profile.gender;

  useEffect(() => {
    progress.set(
      withTiming(step - 1, {
        duration: SLIDE_DURATION,
        easing: Easing.out(Easing.cubic),
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [step, progress]);

  useEffect(() => {
    if (Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step > 1) {
        setStep((step - 1) as OnboardingStep);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [step]);

  const completeOnboarding = useCallback(() => {
    setOnboardingCompleted(true);
    try {
      track('onboarding_completed');
    } catch {
      // Telemetry is best-effort and must never block onboarding completion.
    }
    onComplete();
  }, [onComplete]);

  const handleSaveIdentity = useCallback(() => {
    const validation = validateOnboardingIdentity(nameInput, selectedGender);
    if (!validation.valid) {
      setIdentityError(validation.error);
      return;
    }

    setIdentityError(null);
    updateProfile(validation.profile);
    setStep(3);
  }, [nameInput, selectedGender, updateProfile]);

  // Dismissing or finishing the restore preview ends onboarding (D-03).
  const restore = useRestorePreview(profile.gender, completeOnboarding);

  const handleOpenGoogleDialog = useCallback(() => {
    setGoogleNotice(null);
    setGoogleDialogOpen(true);
  }, []);

  const handleConfirmGoogleSignIn = useCallback(async () => {
    if (googleSignInLockRef.current) {
      return;
    }
    googleSignInLockRef.current = true;
    setIsSigningIn(true);
    setGoogleNotice(null);
    try {
      const result = await signInWithGoogleDriveScope();
      if (result.status === 'success') {
        try {
          track('drive_backup_connected');
        } catch {
          // Best-effort telemetry.
        }
        setGoogleDialogOpen(false);
        // SYNC-01 / T-07-09: preview an existing Drive backup before anything is pushed.
        try {
          // Reset per connect (a different account may already have a backup); runDriveSync
          // sets the flag again once the sync succeeds.
          setDriveInitialSyncDone(false);
          const preview = await inspectRemoteDriveBackup();
          if (preview) {
            restore.openDrive(preview);
            return;
          }
          const result = await runDriveSync(db as unknown as SyncDatabase);
          if (result.status === 'needs_restore_preview') {
            restore.openDrive(result.preview);
            return;
          }
        } catch {
          // Offline: onboarding continues; Settings can retry the sync.
        }
        completeOnboarding();
        return;
      }

      if (result.status === 'cancelled') {
        setGoogleDialogOpen(false);
        return;
      }

      setGoogleDialogOpen(false);
      setGoogleNotice(uiCopy('onboardingGoogleError', profile.gender));
    } catch {
      setGoogleDialogOpen(false);
      setGoogleNotice(uiCopy('onboardingGoogleError', profile.gender));
    } finally {
      setIsSigningIn(false);
      googleSignInLockRef.current = false;
    }
  }, [completeOnboarding, profile.gender, restore]);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View
          accessibilityLabel={`الخطوة ${toArabicDigits(step)} من ٣`}
          className="flex-row items-center justify-center gap-1 pt-4"
        >
          {([1, 2, 3] as const).map((stepNumber) => {
            const isActive = step === stepNumber;
            const canGoBack = stepNumber < step;
            const pill = (
              <View
                className={`h-8 min-w-[32px] items-center justify-center rounded-full px-2 ${
                  isActive ? 'bg-accent' : 'bg-muted'
                }`}
              >
                <Text
                  className={`text-sm font-bold ${
                    isActive ? 'text-accent-foreground' : 'text-muted-foreground'
                  }`}
                >
                  {toArabicDigits(stepNumber)}
                </Text>
              </View>
            );

            if (canGoBack) {
              return (
                <Pressable
                  key={stepNumber}
                  onPress={() => setStep(stepNumber)}
                  accessibilityRole="button"
                  accessibilityLabel={`ارجع للخطوة ${toArabicDigits(stepNumber)}`}
                  className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-70"
                >
                  {pill}
                </Pressable>
              );
            }

            return (
              <View
                key={stepNumber}
                className="min-h-[44px] min-w-[44px] items-center justify-center"
              >
                {pill}
              </View>
            );
          })}
        </View>

        <View
          className="flex-1 overflow-hidden bg-background"
          onLayout={(e) => setPageWidth(e.nativeEvent.layout.width)}
        >
          {pageWidth > 0 ? (
            <>
              <StepPagePanel
                index={0}
                width={pageWidth}
                progress={progress}
                active={step === 1}
              >
                <View className="gap-6">
                  <View className="items-center gap-2 pt-2">
                    <Text
                      accessibilityRole="header"
                      maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                      className="text-center text-3xl font-bold text-foreground"
                    >
                      روعي
                    </Text>
                    <Text className="text-center text-base text-muted-foreground">
                      {uiCopy('onboarding1Tagline', 'male')}
                    </Text>
                  </View>

                  <View className="gap-4">
                    {TOOL_PREVIEWS.map((tool) => (
                      <View
                        key={tool.id}
                        className="flex-row items-center gap-4 rounded-2xl border border-border bg-card p-4"
                      >
                        <View className="min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-muted">
                          <Icon
                            as={tool.icon}
                            size={22}
                            className="text-accent"
                          />
                        </View>
                        <View className="flex-1 gap-1">
                          <Text className="text-start text-base font-bold text-foreground">
                            {tool.title}
                          </Text>
                          <Text className="text-start text-sm text-muted-foreground">
                            {tool.summary}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>

                <Pressable
                  onPress={() => setStep(2)}
                  accessibilityRole="button"
                  accessibilityLabel="ابدأ الرحلة"
                  className="min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-6 py-4"
                >
                  <Text className="text-sm font-bold text-primary-foreground">
                    ابدأ الرحلة
                  </Text>
                </Pressable>
              </StepPagePanel>

              <StepPagePanel
                index={1}
                width={pageWidth}
                progress={progress}
                active={step === 2}
              >
                <View className="gap-6">
                  <View className="gap-2">
                    <Text
                      accessibilityRole="header"
                      maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                      className="text-start text-xl font-bold text-foreground"
                    >
                      {uiCopy('onboarding2Heading', effectiveGender)}
                    </Text>
                    <Text className="text-start text-base text-muted-foreground">
                      {uiCopy('onboarding2Subtext', effectiveGender)}
                    </Text>
                  </View>

                  <View className="gap-2">
                    <Text className="text-start text-sm font-bold text-foreground">
                      الاسم
                    </Text>
                    <TextInput
                      value={nameInput}
                      onChangeText={(value) => {
                        setNameInput(value);
                        if (identityError) {
                          setIdentityError(null);
                        }
                      }}
                      placeholder={uiCopy(
                        'onboarding2NamePlaceholder',
                        effectiveGender,
                      )}
                      placeholderClassName="text-muted-foreground"
                      autoCapitalize="words"
                      returnKeyType="done"
                      accessibilityLabel="الاسم"
                      maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                      className="min-h-[44px] rounded-xl border border-input bg-card p-4 text-start text-base text-foreground"
                    />
                  </View>

                  <View className="gap-2">
                    <Text className="text-start text-sm font-bold text-foreground">
                      النوع
                    </Text>
                    <View
                      accessibilityRole="radiogroup"
                      accessibilityLabel="النوع"
                      className="flex-row gap-4"
                    >
                      {(
                        [
                          { value: 'male', label: 'ولد' },
                          { value: 'female', label: 'بنت' },
                        ] as const
                      ).map((option) => {
                        const isSelected = selectedGender === option.value;
                        return (
                          <Pressable
                            key={option.value}
                            onPress={() => {
                              setSelectedGender(option.value);
                              if (identityError) {
                                setIdentityError(null);
                              }
                            }}
                            accessibilityRole="radio"
                            accessibilityLabel={option.label}
                            accessibilityState={{ checked: isSelected }}
                            className={`min-h-[44px] flex-1 items-center justify-center rounded-xl border p-4 ${
                              isSelected
                                ? 'border-primary bg-primary'
                                : 'border-border bg-card'
                            }`}
                          >
                            <Text
                              className={`text-base font-bold ${
                                isSelected
                                  ? 'text-primary-foreground'
                                  : 'text-foreground'
                              }`}
                            >
                              {option.label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  {identityError ? (
                    <Text className="text-start text-sm text-destructive">
                      {identityError}
                    </Text>
                  ) : null}
                </View>

                <Pressable
                  onPress={handleSaveIdentity}
                  accessibilityRole="button"
                  accessibilityLabel={uiCopy('onboarding2Cta', effectiveGender)}
                  className="min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-6 py-4"
                >
                  <Text className="text-sm font-bold text-primary-foreground">
                    {uiCopy('onboarding2Cta', effectiveGender)}
                  </Text>
                </Pressable>
              </StepPagePanel>

              <StepPagePanel
                index={2}
                width={pageWidth}
                progress={progress}
                active={step === 3}
              >
                <View className="gap-3">
                  <View className="gap-1">
                    <Text
                      accessibilityRole="header"
                      maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER}
                      className="text-start text-xl font-bold text-foreground"
                    >
                      {`${uiCopy('onboarding3HeadingPrefix', profile.gender)}${profile.name}`}
                    </Text>
                    <Text className="text-start text-sm text-muted-foreground">
                      {uiCopy('onboarding3Helper', profile.gender)}
                    </Text>
                  </View>

                  {/* Example 1: Personalized Genesis 39:2 verse */}
                  <View className="gap-2 rounded-2xl border border-border bg-card p-3.5">
                    <View className="flex-row items-center gap-1.5">
                      <Icon
                        as={Sparkles}
                        size={15}
                        className="text-accent"
                      />
                      <Text className="text-xs font-bold text-accent">
                        ليا أنا
                      </Text>
                    </View>
                    <Scripture className="text-start text-lg text-foreground">
                      {personalize(ONBOARDING_EXAMPLE_VERSE, profile)}
                    </Scripture>
                    <Text className="text-start text-xs text-muted-foreground">
                      {ONBOARDING_EXAMPLE_VERSE.ref}
                    </Text>
                  </View>

                  {/* Pinterest-style 2-column grid for the remaining tools */}
                  <View className="flex-row items-stretch gap-2.5">
                    {/* Taller column: حفظ الآيات */}
                    <View className="flex-1 justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
                      <View className="flex-row items-center gap-2">
                        <View className="h-8 w-8 items-center justify-center rounded-xl bg-muted">
                          <Icon
                            as={BookOpen}
                            size={16}
                            className="text-accent"
                          />
                        </View>
                        <Text className="flex-1 text-start text-sm font-bold text-foreground">
                          حفظ الآيات
                        </Text>
                      </View>

                      <View className="gap-1.5">
                        <Text className="text-start text-xs font-bold text-foreground">
                          «تَوَكَّلْ عَلَى الرَّبِّ بِكُلِّ قَلْبِكَ»
                        </Text>
                        <Text className="text-start text-xs text-muted-foreground">
                          • مراجعة اليوم
                        </Text>
                        <Text className="text-start text-xs text-muted-foreground">
                          • تمت مراجعتها ٤ مرات خلال الأسبوع
                        </Text>
                      </View>
                    </View>

                    {/* Stacked column: تشفع + دفتر الشكر */}
                    <View className="flex-1 gap-2.5">
                      <View className="flex-1 justify-between gap-2 rounded-2xl border border-border bg-card p-3.5">
                        <View className="flex-row items-center gap-2">
                          <View className="h-8 w-8 items-center justify-center rounded-xl bg-muted">
                            <Icon
                              as={HeartHandshake}
                              size={16}
                              className="text-accent"
                            />
                          </View>
                          <Text className="flex-1 text-start text-sm font-bold text-foreground">
                            تشفع
                          </Text>
                        </View>
                        <Text className="text-start text-xs text-muted-foreground">
                          «صلاة لأجل شفاء وسلام لماما»
                        </Text>
                      </View>

                      <View className="flex-1 justify-between gap-2 rounded-2xl border border-border bg-card p-3.5">
                        <View className="flex-row items-center gap-2">
                          <View className="h-8 w-8 items-center justify-center rounded-xl bg-muted">
                            <Icon
                              as={NotebookPen}
                              size={16}
                              className="text-accent"
                            />
                          </View>
                          <Text className="flex-1 text-start text-sm font-bold text-foreground">
                            دفتر الشكر
                          </Text>
                        </View>
                        <Text className="text-start text-xs text-muted-foreground">
                          «أشكرك يا رب على سلامة البيت واليوم الهادي»
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <View className="gap-2">
                  {googleNotice ? (
                    <Text className="text-start text-sm text-destructive">
                      {googleNotice}
                    </Text>
                  ) : null}

                  <Pressable
                    onPress={handleOpenGoogleDialog}
                    accessibilityRole="button"
                    accessibilityLabel="استمر باستخدام جوجل"
                    className="min-h-[44px] w-full flex-row items-center justify-center gap-2.5 rounded-xl bg-primary px-6 py-3.5"
                  >
                    <GoogleLogoIcon size={18} />
                    <Text className="text-sm font-bold text-primary-foreground">
                      استمر باستخدام جوجل
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={completeOnboarding}
                    accessibilityRole="button"
                    accessibilityLabel="استمر بدون تسجيل"
                    className="min-h-[44px] items-center justify-center self-center px-4 py-1.5"
                  >
                    <Text className="text-sm text-muted-foreground underline">
                      استمر بدون تسجيل
                    </Text>
                  </Pressable>
                </View>
              </StepPagePanel>
            </>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      {restore.dialog}
      <Dialog open={googleDialogOpen} onOpenChange={setGoogleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="text-start">ربط حساب جوجل</DialogTitle>
            <DialogDescription className="text-start">
              {uiCopy('onboarding3GoogleDialogBody', profile.gender)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Pressable
              onPress={() => setGoogleDialogOpen(false)}
              disabled={isSigningIn}
              accessibilityRole="button"
              accessibilityLabel="إغلاق النافذة"
              className="min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
            >
              <Text className="text-sm font-bold text-foreground">
                إغلاق النافذة
              </Text>
            </Pressable>
            <Pressable
              onPress={handleConfirmGoogleSignIn}
              disabled={isSigningIn}
              accessibilityRole="button"
              accessibilityLabel="متابعة مع جوجل"
              accessibilityState={{ disabled: isSigningIn }}
              className="min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3"
            >
              {isSigningIn ? (
                <ActivityIndicator size="small" />
              ) : (
                <GoogleLogoIcon size={16} />
              )}
              <Text className="text-sm font-bold text-primary-foreground">
                متابعة مع جوجل
              </Text>
            </Pressable>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SafeAreaView>
  );
}
