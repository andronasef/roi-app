import { LayoutGrid } from 'lucide-react-native';
import { useState } from 'react';
import { Image, type ImageSourcePropType, Platform, Pressable, View } from 'react-native';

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
import { byGender, pick } from '../../lib/i18n/language';
import { HOME_REGISTRY } from '../home/registry';
import { useProfile } from '../profile/context';
import { pinWidget, type WidgetName } from '../widgets/pin';
import { SettingsGroup, SettingsPage, SettingsRow } from './SettingsLayout';

type WidgetTool = 'leyaana' | 'memorize' | 'intercession' | 'gratitude' | 'readingPlan';

/** The 5 home-screen widgets (names match app.json), in Settings order. */
const WIDGETS: Record<WidgetTool, { name: WidgetName; preview: ImageSourcePropType }> = {
  leyaana: {
    name: 'LeyaanaWidget',
    preview: require('../../assets/widgets/leyaana-preview.png'),
  },
  memorize: {
    name: 'MemorizeWidget',
    preview: require('../../assets/widgets/memorize-preview.png'),
  },
  intercession: {
    name: 'IntercessionWidget',
    preview: require('../../assets/widgets/intercession-preview.png'),
  },
  gratitude: {
    name: 'GratitudeWidget',
    preview: require('../../assets/widgets/gratitude-preview.png'),
  },
  readingPlan: {
    name: 'ReadingPlanWidget',
    preview: require('../../assets/widgets/reading-plan-preview.png'),
  },
};

const TOOLS = Object.keys(WIDGETS) as WidgetTool[];

const S = pick({
  ar: {
    pageTitle: 'ويدجتات الصفحة الرئيسية',
    intro: (g: 'male' | 'female') =>
      byGender(
        g,
        'دوس على ويدجت عشان تضيفه للصفحة الرئيسية في موبايلك.',
        'دوسي على ويدجت عشان تضيفيه للصفحة الرئيسية في موبايلك.',
      ),
    add: (g: 'male' | 'female') => byGender(g, 'ضيف', 'ضيفي'),
    rowLabel: (g: 'male' | 'female') =>
      byGender(g, 'ضيف ويدجت الأداة دي', 'ضيفي ويدجت الأداة دي'),
    descriptions: {
      leyaana: 'آية اليوم والأسبوع والشهر واسم الله والبركة من ليا أنا',
      memorize: 'آيات للمراجعة من حفظ الآيات',
      intercession: 'صلوات تشفع اليومية',
      gratitude: 'سطر شكر النهاردة',
      readingPlan: 'قراية النهارده وتقدمك في خطة القراية',
    } satisfies Record<WidgetTool, string>,
    howToTitle: (g: 'male' | 'female') =>
      byGender(g, 'إزاي تضيف الويدجت', 'إزاي تضيفي الويدجت'),
    howTo: (g: 'male' | 'female') =>
      Platform.OS === 'ios'
        ? byGender(
            g,
            'اضغط ضغطة طويلة على مكان فاضي في الشاشة الرئيسية لحد ما الأيقونات تهتز، وبعدين دوس «تعديل» ثم «إضافة ويدجت» (أو علامة +). دوّر على «روعي»، اختار الويدجت والحجم، واضغط «إضافة ويدجت».',
            'اضغطي ضغطة طويلة على مكان فاضي في الشاشة الرئيسية لحد ما الأيقونات تهتز، وبعدين دوسي «تعديل» ثم «إضافة ويدجت» (أو علامة +). دوّري على «روعي»، اختاري الويدجت والحجم، واضغطي «إضافة ويدجت».',
          )
        : byGender(
            g,
            'اضغط ضغطة طويلة على مكان فاضي في الشاشة الرئيسية، واختار «الويدجتات»، ودوّر على «روعي»، وبعدين اسحب الويدجت للمكان اللي يعجبك.',
            'اضغطي ضغطة طويلة على مكان فاضي في الشاشة الرئيسية، واختاري «الويدجتات»، ودوّري على «روعي»، وبعدين اسحبي الويدجت للمكان اللي يعجبك.',
          ),
    ok: 'تمام',
  },
  en: {
    pageTitle: 'Home screen widgets',
    intro: () => 'Tap a widget to add it to your Home screen.',
    add: () => 'Add',
    rowLabel: () => "Add this tool's widget",
    descriptions: {
      leyaana: 'Verse of the day, week and month, plus a Name of God and a blessing, from For Me',
      memorize: 'Verses to review from Memorize',
      intercession: "Today's Intercession prayers",
      gratitude: "Tonight's line of thanks",
      readingPlan: "Today's reading and your progress in the Reading Plan",
    } satisfies Record<WidgetTool, string>,
    howToTitle: () => 'How to add the widget',
    howTo: () =>
      Platform.OS === 'ios'
        ? "Touch and hold an empty spot on your Home Screen until the icons jiggle, then tap Edit > Add Widget (or the + button). Search for \"Ro'i\", pick the widget and its size, then tap Add Widget."
        : "Touch and hold an empty spot on your home screen, tap Widgets, find \"Ro'i\", then drag the widget where you like.",
    ok: 'OK',
  },
});

/** The steps to add a widget by hand (iPhone always, Android when the launcher can't pin). */
export function WidgetHowToDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { profile } = useProfile();
  const g = profile.gender ?? 'male';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-start">{S.howToTitle(g)}</DialogTitle>
          <DialogDescription className="text-start">{S.howTo(g)}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Pressable
            onPress={() => onOpenChange(false)}
            accessibilityRole="button"
            className="min-h-[44px] items-center justify-center rounded-xl bg-primary px-4 py-3"
          >
            <Text className="text-sm font-bold text-primary-foreground">{S.ok}</Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Pin the tool's widget (Android launcher prompt), or open the how-to when it can't. */
function useAddWidget() {
  const [howToOpen, setHowToOpen] = useState(false);
  const add = async (tool: WidgetTool) => {
    if (!(await pinWidget(WIDGETS[tool].name))) setHowToOpen(true);
  };
  return { add, howTo: <WidgetHowToDialog open={howToOpen} onOpenChange={setHowToOpen} /> };
}

/** Last row of each tool's settings page: add that tool's widget. */
export function AddWidgetRow({ tool }: { tool: WidgetTool }) {
  const { profile } = useProfile();
  const { add, howTo } = useAddWidget();
  return (
    <>
      <SettingsRow
        icon={LayoutGrid}
        label={S.rowLabel(profile.gender ?? 'male')}
        onPress={() => void add(tool)}
      />
      {howTo}
    </>
  );
}

/** Settings › ضيف ويدجتات للصفحة الرئيسية: all 5 widgets with preview, title and description. */
export function WidgetsScreen() {
  const { profile } = useProfile();
  const g = profile.gender ?? 'male';
  const { add, howTo } = useAddWidget();
  return (
    <SettingsPage title={S.pageTitle} overlays={howTo}>
      <Text className="text-start text-base text-muted-foreground">{S.intro(g)}</Text>
      <SettingsGroup>
        {TOOLS.map((tool) => {
          const { title, icon } = HOME_REGISTRY[tool];
          return (
            <Pressable
              key={tool}
              onPress={() => void add(tool)}
              accessibilityRole="button"
              accessibilityLabel={`${S.add(g)}: ${title}`}
              className="gap-3 p-4 active:bg-muted"
            >
              <Image
                source={WIDGETS[tool].preview}
                resizeMode="contain"
                accessible={false}
                className="h-32 w-full"
              />
              <View className="flex-row items-center gap-3">
                <View className="h-8 w-8 items-center justify-center rounded-lg bg-muted">
                  <Icon as={icon} size={18} className="text-accent" />
                </View>
                <View className="flex-1 gap-0.5">
                  <Text className="text-start text-base font-bold text-foreground">{title}</Text>
                  <Text className="text-start text-sm text-muted-foreground">
                    {S.descriptions[tool]}
                  </Text>
                </View>
                <View className="rounded-full bg-primary px-4 py-2">
                  <Text className="text-sm font-bold text-primary-foreground">{S.add(g)}</Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </SettingsGroup>
    </SettingsPage>
  );
}
