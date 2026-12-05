import { useEffect, useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { Text } from '../../components/ui/text';
import {
  deriveScheme,
  formatHsl,
  hslColor,
  parseHsl,
  type Hsl,
} from '../../constants/appearance';
import { useAppearance } from '../../hooks/use-appearance';
import ar from '../../locales/ar.json';

const TRACK_H = 28;
const THUMB = 32;
const SEED_L = 50;

interface Props {
  open: boolean;
  /** Starting colour as an HSL triple ("h s% l%"). */
  initial: string;
  onClose: () => void;
  onPick: (triple: string) => void;
}

/**
 * Seed picker: hue and saturation only (lightness is held at 50; the theme
 * derives its own tones). Every track shows its own live gradient.
 */
export function ColorPickerDialog({ open, initial, onClose, onPick }: Props) {
  const seedOf = (t: string): Hsl => ({ ...parseHsl(t), l: SEED_L });
  const [c, setC] = useState<Hsl>(() => seedOf(initial));
  const { isDark } = useAppearance();

  // Re-seed from the stored colour each time the dialog opens.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reseed on open
    if (open) setC({ ...parseHsl(initial), l: SEED_L });
  }, [open, initial]);

  const color = hslColor(formatHsl(c));
  // What the app will actually use for buttons with this seed, in the current mode.
  const scheme = deriveScheme(formatHsl(c), isDark);
  const applied = hslColor(scheme['--primary']!);
  const appliedText = hslColor(scheme['--primary-foreground']!);
  const hueStops = [0, 60, 120, 180, 240, 300, 360].map((h) =>
    hslColor(formatHsl({ ...c, h })),
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-start">
            {ar.customColorTitle}
          </DialogTitle>
        </DialogHeader>

        <View className="items-center gap-3 py-2">
          <View
            className="h-20 w-20 rounded-full border-4 border-card"
            style={{ backgroundColor: color }}
          />
          <View
            className="rounded-xl px-5 py-2.5"
            style={{ backgroundColor: applied }}
          >
            <Text
              className="text-sm font-bold"
              style={{ color: appliedText }}
            >
              {ar.customColorSample}
            </Text>
          </View>
        </View>

        <GradientSlider
          label={ar.customColorHue}
          value={c.h / 360}
          stops={hueStops}
          thumb={color}
          onChange={(v) => setC((p) => ({ ...p, h: v * 360 }))}
        />
        <GradientSlider
          label={ar.customColorSaturation}
          value={c.s / 100}
          stops={[
            hslColor(formatHsl({ ...c, s: 0 })),
            hslColor(formatHsl({ ...c, s: 100 })),
          ]}
          thumb={color}
          onChange={(v) => setC((p) => ({ ...p, s: v * 100 }))}
        />

        <DialogFooter>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            className="min-h-[44px] items-center justify-center rounded-xl border border-border bg-card px-4 py-3"
          >
            <Text numberOfLines={1} ellipsizeMode="clip" className="text-sm font-bold text-foreground">
              {ar.cancel}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => {
              onPick(formatHsl(c));
              onClose();
            }}
            accessibilityRole="button"
            className="min-h-[44px] items-center justify-center rounded-xl px-4 py-3"
            style={{ backgroundColor: applied }}
          >
            <Text
              className="text-sm font-bold"
              style={{ color: appliedText }}
            >
              {ar.customColorApply}
            </Text>
          </Pressable>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

let gradientSeq = 0;

function GradientSlider({
  label,
  value,
  stops,
  thumb,
  onChange,
}: {
  label: string;
  value: number;
  stops: string[];
  thumb: string;
  onChange: (v: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const [id] = useState(() => `g${gradientSeq++}`);
  const v = Math.max(0, Math.min(1, value));

  const set = (x: number) =>
    width > 0 && onChange(Math.max(0, Math.min(1, x / width)));
  const pan = Gesture.Pan()
    .minDistance(0)
    .runOnJS(true)
    .onBegin((e) => set(e.x))
    .onUpdate((e) => set(e.x));

  return (
    <View className="gap-1.5">
      <Text className="text-start text-sm text-muted-foreground">{label}</Text>
      <GestureDetector gesture={pan}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
          onAccessibilityAction={(e) =>
            onChange(
              Math.max(
                0,
                Math.min(
                  1,
                  v + (e.nativeEvent.actionName === 'increment' ? 0.05 : -0.05),
                ),
              ),
            )
          }
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onLayout={(e: LayoutChangeEvent) =>
            setWidth(e.nativeEvent.layout.width)
          }
          // Physical LTR so gradient, thumb and touch x all share one axis in the RTL app.
          style={{
            height: THUMB + 8,
            justifyContent: 'center',
            direction: 'ltr',
          }}
        >
          <Svg height={TRACK_H} width="100%">
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                {stops.map((s, i) => (
                  <Stop key={i} offset={i / (stops.length - 1)} stopColor={s} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect
              width="100%"
              height={TRACK_H}
              rx={TRACK_H / 2}
              fill={`url(#${id})`}
            />
          </Svg>
          <View
            pointerEvents="none"
            className="absolute rounded-full border-4 border-white"
            style={{
              width: THUMB,
              height: THUMB,
              left: Math.max(0, v * width - THUMB / 2),
              backgroundColor: thumb,
              shadowColor: '#000',
              shadowOpacity: 0.25,
              shadowRadius: 4,
              shadowOffset: { width: 0, height: 1 },
              elevation: 3,
            }}
          />
        </View>
      </GestureDetector>
    </View>
  );
}
