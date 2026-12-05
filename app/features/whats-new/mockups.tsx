import {
  MessageCircle,
  Mic,
  Moon,
  MoreVertical,
  Play,
  Repeat,
  Repeat1,
  Send,
  Share2,
  Smartphone,
  Sun,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import { TILE_CARD } from '../home/HomeTile';
import { HOME_REGISTRY } from '../home/registry';

/**
 * Static, decorative pictures for «إيه الجديد» slides. Hidden from screen
 * readers: the slide title and body carry the meaning. Theme tokens only.
 */
function MockupFrame({ children }: { children: ReactNode }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      className="h-44 items-center justify-center overflow-hidden rounded-2xl border border-border bg-card p-4"
    >
      {children}
    </View>
  );
}

export function HomeToolsMockup() {
  return (
    <MockupFrame>
      <View className="h-28 w-full flex-row gap-2">
        {(['dailyBlessing', 'dailyName', 'prayToday'] as const).map((id) => (
          <View key={id} className={`${TILE_CARD} items-center justify-center gap-2 bg-background p-2`}>
            <View className="h-10 w-10 items-center justify-center rounded-xl bg-muted">
              <Icon as={HOME_REGISTRY[id].icon} size={22} className="text-accent" />
            </View>
            <Text numberOfLines={2} className="text-center text-xs font-bold text-foreground">
              {HOME_REGISTRY[id].title}
            </Text>
          </View>
        ))}
      </View>
    </MockupFrame>
  );
}

export function VersePlayMockup() {
  return (
    <MockupFrame>
      <View className="w-full gap-3 rounded-2xl border border-border bg-background p-3">
        <View className="flex-row items-center gap-2">
          <View className="flex-1 flex-row items-center gap-2">
            <Text className="text-start text-sm font-bold text-foreground">مزمور ٢٣: ١</Text>
            <Icon as={Mic} size={16} className="text-accent" />
          </View>
          <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary">
            <Icon as={Play} size={18} className="text-primary-foreground" />
          </View>
          <Icon as={MoreVertical} size={18} className="text-muted-foreground" />
        </View>
        <Text numberOfLines={2} className="text-start text-sm text-foreground">
          الرب راعيّ فلا يعوزني شيء. في مراعٍ خضر يربضني.
        </Text>
      </View>
    </MockupFrame>
  );
}

const PLAY_MODES = [
  { icon: Repeat, caption: 'تشغيل عادي', on: false },
  { icon: Repeat1, caption: 'تكرار الآية', on: true },
  { icon: Repeat, caption: 'تكرار الكل', on: false },
];

export function PlayModesMockup() {
  return (
    <MockupFrame>
      <View className="w-full flex-row items-center justify-center gap-3">
        {PLAY_MODES.map((m) => (
          <View
            key={m.caption}
            className={`flex-1 items-center gap-2 rounded-xl px-2 py-3 ${
              m.on ? 'border border-accent bg-background' : ''
            }`}
          >
            <Icon as={m.icon} size={22} className={m.on ? 'text-accent' : 'text-muted-foreground'} />
            <Text
              numberOfLines={1}
              className={`text-center text-xs ${m.on ? 'font-bold text-accent' : 'text-muted-foreground'}`}
            >
              {m.caption}
            </Text>
          </View>
        ))}
      </View>
    </MockupFrame>
  );
}

const HIDE_CHIPS = [
  { label: 'إخفاء ٢٥٪', on: false },
  { label: 'إخفاء ٥٠٪', on: true },
  { label: 'إخفاء الكل', on: false },
];
// null = a hidden word, drawn as a bar.
const HIDE_WORDS = ['الرب', null, 'فلا', null, 'شيء', null];

export function GradualHideMockup() {
  return (
    <MockupFrame>
      <View className="w-full gap-4">
        <View className="flex-row justify-center gap-2">
          {HIDE_CHIPS.map((c) => (
            <View
              key={c.label}
              className={`rounded-full px-3 py-1.5 ${c.on ? 'bg-accent' : 'border border-border bg-background'}`}
            >
              <Text className={`text-xs font-bold ${c.on ? 'text-accent-foreground' : 'text-muted-foreground'}`}>
                {c.label}
              </Text>
            </View>
          ))}
        </View>
        <View className="flex-row flex-wrap items-center justify-center gap-2">
          {HIDE_WORDS.map((w, i) =>
            w === null ? (
              <View key={i} className="h-5 w-12 rounded-md bg-muted" />
            ) : (
              <Text key={i} className="text-base text-foreground">
                {w}
              </Text>
            ),
          )}
        </View>
      </View>
    </MockupFrame>
  );
}

const ROW_WIDTHS = ['w-24', 'w-32', 'w-20', 'w-28', 'w-24'];

export function DailyFiveMockup() {
  return (
    <MockupFrame>
      <View className="w-full gap-1.5">
        {ROW_WIDTHS.map((w, i) => (
          <View key={i} className="h-5 flex-row items-center gap-2">
            <View className="h-4 w-4 rounded-full border-2 border-accent" />
            <View className={`h-3 rounded-full bg-muted ${w}`} />
          </View>
        ))}
      </View>
    </MockupFrame>
  );
}

const SHARE_OPTIONS = [
  { icon: MessageCircle, label: 'ستوري واتساب', primary: true },
  { icon: Share2, label: 'السوشيال ميديا', primary: false },
  { icon: Send, label: 'رسالة لأصحابك', primary: false },
];

export function ShareMockup() {
  return (
    <MockupFrame>
      <View className="w-full gap-2">
        {SHARE_OPTIONS.map((o) => (
          <View
            key={o.label}
            className={`h-9 flex-row items-center justify-center gap-2 rounded-xl ${
              o.primary ? 'bg-primary' : 'border border-border bg-background'
            }`}
          >
            <Icon
              as={o.icon}
              size={16}
              className={o.primary ? 'text-primary-foreground' : 'text-foreground'}
            />
            <Text
              className={`text-xs font-bold ${o.primary ? 'text-primary-foreground' : 'text-foreground'}`}
            >
              {o.label}
            </Text>
          </View>
        ))}
      </View>
    </MockupFrame>
  );
}

const THEME_MODES = [
  { icon: Sun, label: 'فاتح' },
  { icon: Moon, label: 'غامق' },
  { icon: Smartphone, label: 'حسب الجهاز' },
];
const SWATCHES = ['bg-primary', 'bg-accent', 'bg-secondary', 'bg-muted'];

export function ThemesMockup() {
  return (
    <MockupFrame>
      <View className="w-full items-center gap-4">
        <View className="flex-row gap-4">
          {THEME_MODES.map((m) => (
            <View key={m.label} className="items-center gap-1">
              <Icon as={m.icon} size={22} className="text-accent" />
              <Text className="text-xs text-muted-foreground">{m.label}</Text>
            </View>
          ))}
        </View>
        <View className="flex-row gap-3">
          {SWATCHES.map((c) => (
            <View key={c} className={`h-8 w-8 rounded-full border border-border ${c}`} />
          ))}
        </View>
      </View>
    </MockupFrame>
  );
}
