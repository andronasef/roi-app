/* eslint-disable react-hooks/immutability -- reanimated shared values */
import { Minus, MoveDiagonal2, Plus } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { I18nManager, Modal, Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import ar from '../../locales/ar.json';
import type { VerseAssignmentRow } from '../leyaana/assignments';
import {
  hasGrid,
  LAST_VISIBLE_TOOL_ERROR,
  minTileSize,
  type HomeTileConfig,
  type HomeToolId,
  type UserProfile,
} from '../profile/repository';
import {
  firstFreeSpot,
  fit,
  gridMetrics,
  GRID_GAP,
  MAX_H,
  place,
  rectStyle,
  rows,
  type Rect,
} from './grid';
import { HomeTileBody, TILE_CARD } from './HomeTile';
import { HOME_REGISTRY } from './registry';

const RTL = I18nManager.isRTL;
const SPRING = {
  damping: 20,
  stiffness: 240,
  reduceMotion: ReduceMotion.System,
};

type Tile = HomeTileConfig & Rect;

/** Fit the visible tiles to `cols` columns; hidden tiles are untouched. */
export function fitTiles(
  tiles: readonly HomeTileConfig[],
  cols: number,
): HomeTileConfig[] {
  const fitted = new Map(
    fit(
      tiles.filter((t): t is Tile => t.visible && hasGrid(t)),
      cols,
      minTileSize,
    ).map((t) => [t.id, t]),
  );
  return tiles.map((t) => fitted.get(t.id) ?? t);
}

/** Place `id` at `rect` among the visible tiles; hidden tiles are untouched. */
function placeIn(
  tiles: readonly HomeTileConfig[],
  id: HomeToolId,
  rect: Rect,
): HomeTileConfig[] {
  const moved = new Map(
    place(tiles.filter((t) => t.visible) as Tile[], id, rect).map((t) => [
      t.id,
      t,
    ]),
  );
  return tiles.map((t) => moved.get(t.id) ?? t);
}

interface Props {
  /** Draft layout (implemented tools, visible and hidden); saved by the parent on «حفظ». */
  tiles: readonly HomeTileConfig[];
  onChange: (next: HomeTileConfig[]) => void;
  verses: Partial<Record<HomeToolId, VerseAssignmentRow | null>>;
  profile: UserProfile;
  /** True while a tile is moved or resized (parent locks scrolling). */
  onDragActive: (active: boolean) => void;
  onError: (message: string | null) => void;
}

/**
 * 4-column grid editor (like a desktop widget board): long-press a tile to move it anywhere
 * (a dashed outline shows where it lands, overlapped tiles are pushed down), drag the corner
 * handle to resize, «−» hides. Changes stay in the draft until the parent saves.
 */
export function HomeEditor({
  tiles,
  onChange,
  verses,
  profile,
  onDragActive,
  onError,
}: Props) {
  const [width, setWidth] = useState(0);
  const { cols, step } = gridMetrics(width);
  // The draft as it fits this screen (a tablet layout shrinks to fit a phone).
  const base = fitTiles(tiles, cols);
  const [preview, setPreview] = useState<{
    ghost: Rect;
    layout: HomeTileConfig[];
  } | null>(null);
  // Mirror for gesture callbacks (never a stale closure).
  const previewRef = useRef(preview);
  const [sheetOpen, setSheetOpen] = useState(false);

  const shown = (preview?.layout ?? base).filter(
    (t): t is Tile => t.visible && hasGrid(t),
  );
  const hidden = tiles.filter((t) => !t.visible);

  const active = useSharedValue('');
  const pos = useSharedValue({ x: 0, y: 0 });
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const lift = useSharedValue(1);
  const lastKey = useSharedValue('');

  const setPrev = (next: typeof preview) => {
    previewRef.current = next;
    setPreview(next);
  };
  const begin = () => onDragActive(true);
  const previewAt = (id: HomeToolId, rect: Rect) =>
    setPrev({ ghost: rect, layout: placeIn(base, id, rect) });
  const drop = () => {
    const p = previewRef.current;
    // Commit and clear in the same tick: React renders the final layout once.
    if (p) onChange(p.layout);
    setPrev(null);
    onDragActive(false);
  };

  const hide = (id: HomeToolId) => {
    if (base.filter((t) => t.visible).length <= 1) {
      onError(LAST_VISIBLE_TOOL_ERROR);
      return;
    }
    onError(null);
    onChange(base.map((t) => (t.id === id ? { ...t, visible: false } : t)));
  };
  const add = (id: HomeToolId) => {
    const t = base.find((x) => x.id === id)!;
    const min = minTileSize(id);
    const w = Math.max(min.w, Math.min(cols, t.w ?? 2));
    const h = Math.max(min.h, Math.min(MAX_H, t.h ?? 1));
    const spot = firstFreeSpot(shown, w, h, cols);
    onChange(
      base.map((x) =>
        x.id === id ? { ...x, visible: true, ...spot, w, h } : x,
      ),
    );
  };

  return (
    <View className="gap-4">
      <Text className="text-start text-sm text-muted-foreground">
        {ar.homeEditorHint}
      </Text>

      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: Math.max(1, rows(shown) + 1) * step - GRID_GAP }}
      >
        {width > 0 && preview ? (
          <View
            pointerEvents="none"
            className="rounded-2xl border-2 border-dashed border-accent bg-accent/10"
            style={rectStyle(preview.ghost, step)}
          />
        ) : null}
        {width > 0
          ? shown.map((tile, index) => (
              <EditableTile
                key={tile.id}
                tile={tile}
                index={index}
                step={step}
                cols={cols}
                verse={verses[tile.id] ?? null}
                profile={profile}
                active={active}
                pos={pos}
                tx={tx}
                ty={ty}
                lift={lift}
                lastKey={lastKey}
                onBegin={begin}
                onPreview={previewAt}
                onDrop={drop}
                onHide={hide}
                onStep={(id, rect) => onChange(placeIn(base, id, rect))}
              />
            ))
          : null}
      </View>

      <Pressable
        onPress={() => setSheetOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={ar.homeEditorAdd}
        className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border"
      >
        <Icon as={Plus} size={20} className="text-accent" />
        <Text className="text-base font-bold text-accent">
          {ar.homeEditorAdd}
        </Text>
      </Pressable>

      <Modal
        visible={sheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetOpen(false)}
      >
        <Pressable
          className="flex-1 bg-black/40"
          accessibilityRole="button"
          accessibilityLabel={ar.close}
          onPress={() => setSheetOpen(false)}
        />
        <SafeAreaView
          edges={['bottom']}
          className="gap-3 rounded-t-3xl border border-border bg-background px-6 pb-4 pt-3"
        >
          <View className="h-1.5 w-10 self-center rounded-full bg-border" />
          <Text
            accessibilityRole="header"
            className="text-start text-lg font-bold text-foreground"
          >
            {ar.homeEditorAddTitle}
          </Text>
          {hidden.length === 0 ? (
            <Text className="py-6 text-center text-base text-muted-foreground">
              {ar.homeEditorNoHidden}
            </Text>
          ) : (
            hidden.map((t) => {
              const meta = HOME_REGISTRY[t.id];
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    add(t.id);
                    setSheetOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${ar.homeEditorAdd} ${meta.title}`}
                  className="min-h-[56px] flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3"
                >
                  <View className="h-11 w-11 items-center justify-center rounded-xl bg-muted">
                    <Icon as={meta.icon} size={22} className="text-accent" />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-start text-base font-bold text-foreground">
                      {meta.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="text-start text-sm text-muted-foreground"
                    >
                      {meta.subtitle}
                    </Text>
                  </View>
                  <Icon as={Plus} size={20} className="text-accent" />
                </Pressable>
              );
            })
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function EditableTile({
  tile,
  index,
  step,
  cols,
  verse,
  profile,
  active,
  pos,
  tx,
  ty,
  lift,
  lastKey,
  onBegin,
  onPreview,
  onDrop,
  onHide,
  onStep,
}: {
  tile: Tile;
  index: number;
  step: number;
  cols: number;
  verse: VerseAssignmentRow | null;
  profile: UserProfile;
  active: SharedValue<string>;
  pos: SharedValue<{ x: number; y: number }>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  lift: SharedValue<number>;
  lastKey: SharedValue<string>;
  onBegin: () => void;
  onPreview: (id: HomeToolId, rect: Rect) => void;
  onDrop: () => void;
  onHide: (id: HomeToolId) => void;
  onStep: (id: HomeToolId, rect: Rect) => void;
}) {
  const { id, x, y, w, h } = tile;
  const meta = HOME_REGISTRY[id];
  const min = minTileSize(id);
  // Gestures and transforms are physical (+x = right); grid columns run from the start
  // edge, which is the right edge in RTL.
  const dir = RTL ? -1 : 1;
  // Rect at gesture start: props change mid-gesture as the preview re-renders.
  const orig = useSharedValue<Rect>({ x, y, w, h });

  // Gentle wiggle; neighbours alternate so they don't move in lockstep.
  const rot = useSharedValue(0);
  const ready = useSharedValue(false);
  useEffect(() => {
    ready.value = true;
    const d = index % 2 === 0 ? 1 : -1;
    const t = { duration: 140, easing: Easing.inOut(Easing.quad) };
    rot.value = withRepeat(
      withSequence(withTiming(0.8 * d, t), withTiming(-0.8 * d, t)),
      -1,
      true,
      undefined,
      ReduceMotion.System,
    );
    return () => cancelAnimation(rot);
  }, [index, rot, ready]);

  const move = Gesture.Pan()
    .activateAfterLongPress(220)
    .onStart(() => {
      orig.value = { x, y, w, h };
      pos.value = { x, y };
      tx.value = 0;
      ty.value = 0;
      lastKey.value = '';
      active.value = id;
      lift.value = withSpring(1.05, SPRING);
      runOnJS(onBegin)();
    })
    .onUpdate((e) => {
      if (active.value !== id) return;
      tx.value = e.translationX;
      ty.value = e.translationY;
      const o = orig.value;
      const nx = Math.max(
        0,
        Math.min(cols - o.w, o.x + Math.round(e.translationX / step) * dir),
      );
      const ny = Math.max(0, o.y + Math.round(e.translationY / step));
      const key = `${nx},${ny}`;
      if (key !== lastKey.value) {
        lastKey.value = key;
        runOnJS(onPreview)(id, { x: nx, y: ny, w: o.w, h: o.h });
      }
    })
    .onFinalize(() => {
      if (active.value !== id) return;
      const [gx, gy] = lastKey.value
        ? lastKey.value.split(',').map(Number)
        : [pos.value.x, pos.value.y];
      // Re-anchor on the landing cell and keep the tile where the finger left it,
      // then spring the remaining offset to zero: no jump when the layout commits.
      tx.value -= (gx! - pos.value.x) * step * dir;
      ty.value -= (gy! - pos.value.y) * step;
      pos.value = { x: gx!, y: gy! };
      tx.value = withSpring(0, SPRING);
      ty.value = withSpring(0, SPRING, () => {
        active.value = '';
      });
      lift.value = withSpring(1, SPRING);
      runOnJS(onDrop)();
    });

  // Corner handle: x anchors at the start edge, so pulling the handle toward the start
  // grows the width (and moves x); pulling down grows the height.
  const resize = Gesture.Pan()
    .minDistance(1)
    .onStart(() => {
      orig.value = { x, y, w, h };
      lastKey.value = '';
      runOnJS(onBegin)();
    })
    .onUpdate((e) => {
      const o = orig.value;
      const dx = Math.round(e.translationX / step) * dir;
      let nx = Math.max(0, o.x + dx);
      let nw = o.x + o.w - nx;
      if (nw < min.w) {
        nw = min.w;
        nx = o.x + o.w - min.w;
      }
      const nh = Math.max(
        min.h,
        Math.min(MAX_H, o.h + Math.round(e.translationY / step)),
      );
      const key = `${nx},${nw},${nh}`;
      if (key !== lastKey.value) {
        lastKey.value = key;
        runOnJS(onPreview)(id, { x: nx, y: o.y, w: nw, h: nh });
      }
    })
    .onFinalize(() => {
      runOnJS(onDrop)();
    });

  const style = useAnimatedStyle(() => {
    const width = w * step - GRID_GAP;
    const height = h * step - GRID_GAP;
    if (active.value === id) {
      return {
        zIndex: 10,
        start: pos.value.x * step,
        top: pos.value.y * step,
        width,
        height,
        shadowOpacity: 0.2,
        transform: [
          { translateX: tx.value },
          { translateY: ty.value },
          { scale: lift.value },
          { rotate: '0deg' },
        ],
      };
    }
    const anim = (v: number) => (ready.value ? withSpring(v, SPRING) : v);
    return {
      zIndex: 0,
      start: anim(x * step),
      top: anim(y * step),
      width: anim(width),
      height: anim(height),
      shadowOpacity: 0,
      transform: [
        { translateX: 0 },
        { translateY: 0 },
        { scale: 1 },
        { rotate: `${rot.value}deg` },
      ],
    };
  });

  const nudge = (r: Partial<Rect>) => {
    const n = { x, y, w, h, ...r };
    n.w = Math.max(min.w, Math.min(cols, n.w));
    n.h = Math.max(min.h, Math.min(MAX_H, n.h));
    n.x = Math.max(0, Math.min(cols - n.w, n.x));
    n.y = Math.max(0, n.y);
    onStep(id, n);
  };
  const a11y: Record<string, () => void> = {
    up: () => nudge({ y: y - 1 }),
    down: () => nudge({ y: y + 1 }),
    start: () => nudge({ x: x - 1 }),
    end: () => nudge({ x: x + 1 }),
    wider: () => nudge({ w: w + 1 }),
    narrower: () => nudge({ w: w - 1 }),
    taller: () => nudge({ h: h + 1 }),
    shorter: () => nudge({ h: h - 1 }),
  };

  return (
    <GestureDetector gesture={move}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            shadowColor: '#000',
            shadowRadius: 14,
            shadowOffset: { width: 0, height: 8 },
          },
          style,
        ]}
      >
        <View
          pointerEvents="none"
          accessible
          accessibilityLabel={`${meta.title}، ${w}×${h}`}
          accessibilityActions={[
            { name: 'up', label: ar.homeEditorMoveUp },
            { name: 'down', label: ar.homeEditorMoveDown },
            { name: 'start', label: ar.homeEditorMoveStart },
            { name: 'end', label: ar.homeEditorMoveEnd },
            { name: 'wider', label: ar.homeEditorWider },
            { name: 'narrower', label: ar.homeEditorNarrower },
            { name: 'taller', label: ar.homeEditorTaller },
            { name: 'shorter', label: ar.homeEditorShorter },
          ]}
          onAccessibilityAction={(e) => a11y[e.nativeEvent.actionName]?.()}
          className={TILE_CARD}
        >
          <HomeTileBody tile={tile} verse={verse} profile={profile} />
        </View>

        {/* Hide: top corner on the start side (top-right in Arabic). */}
        <Pressable
          onPress={() => onHide(id)}
          accessibilityRole="button"
          accessibilityLabel={`${ar.homeEditorHide}: ${meta.title}`}
          hitSlop={10}
          className="absolute h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-muted-foreground"
          style={{ top: -8, start: -8 }}
        >
          <Icon as={Minus} size={14} className="text-background" />
        </Pressable>

        {/* Resize handle: bottom corner under the hide button. */}
        <GestureDetector gesture={resize}>
          <View
            accessibilityLabel={ar.homeEditorResize}
            hitSlop={8}
            className="absolute h-8 w-8 items-center justify-center rounded-full border border-border bg-background"
            style={{ bottom: -6, start: -6 }}
          >
            <Icon as={MoveDiagonal2} size={15} className="text-accent" />
          </View>
        </GestureDetector>
      </Animated.View>
    </GestureDetector>
  );
}
