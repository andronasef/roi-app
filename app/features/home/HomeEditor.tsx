/* eslint-disable react-hooks/immutability -- reanimated shared values */
import { Minus, MoveDiagonal2, Plus } from 'lucide-react-native';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  I18nManager,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  FadeIn,
  FadeOut,
  Easing,
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '../../components/ui/icon';
import { Text } from '../../components/ui/text';
import L from '../../locales';
import { localDigits } from '../../lib/i18n/language';
import type { VerseAssignmentRow } from '../leyaana/assignments';
import type { HomePeek, HomePeeks } from './daily';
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
  rows,
  type Rect,
} from './grid';
import { HomeTileBody, TILE_CARD } from './HomeTile';
import { HOME_REGISTRY } from './registry';
import { S } from './strings';

const RTL = I18nManager.isRTL;
// Same feel as react-grid-layout (DeskMate): the touched tile follows the finger 1:1,
// everything else (neighbours, the drop outline, the final settle) glides with a short
// CSS-style `ease`. No springs, so nothing overshoots or bounces.
const EASE = {
  duration: 200,
  easing: Easing.bezier(0.25, 0.1, 0.25, 1),
  reduceMotion: ReduceMotion.System,
};

type Tile = HomeTileConfig & Rect;

/** Shared gesture state; only one tile is moved or resized at a time. */
type GestureState = {
  active: SharedValue<string>;
  resizing: SharedValue<boolean>;
  pos: SharedValue<{ x: number; y: number }>;
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  lift: SharedValue<number>;
  /** Live start / width / height (px) of the tile being resized. */
  ls: SharedValue<number>;
  lw: SharedValue<number>;
  lh: SharedValue<number>;
  lastKey: SharedValue<string>;
};

/** Tile body only re-renders when what it shows changes (not on every preview step). */
const Body = memo(
  HomeTileBody,
  (a, b) =>
    a.tile.id === b.tile.id &&
    a.tile.w === b.tile.w &&
    a.tile.h === b.tile.h &&
    a.verse === b.verse &&
    a.peek === b.peek &&
    a.profile === b.profile,
);

function NewBadge() {
  return (
    <View
      pointerEvents="none"
      className="rounded-full bg-accent px-2 py-0.5"
    >
      <Text className="text-xs font-bold text-accent-foreground">
        {L.homeNewBadge}
      </Text>
    </View>
  );
}

/** Dashed drop outline; glides between cells instead of jumping. */
function Ghost({ rect, step }: { rect: Rect; step: number }) {
  const ready = useSharedValue(false);
  useEffect(() => {
    ready.value = true;
  }, [ready]);
  const style = useAnimatedStyle(() => {
    const a = (v: number) => (ready.value ? withTiming(v, EASE) : v);
    return {
      start: a(rect.x * step),
      top: a(rect.y * step),
      width: a(rect.w * step - GRID_GAP),
      height: a(rect.h * step - GRID_GAP),
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      entering={FadeIn.duration(120)}
      exiting={FadeOut.duration(120)}
      className="rounded-2xl border-2 border-dashed border-accent bg-accent/10"
      style={[{ position: 'absolute' }, style]}
    />
  );
}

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
  peeks: HomePeeks;
  /** Tools the user has not seen yet; shown with a notice and «جديد» badges. */
  newTools: readonly HomeToolId[];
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
  peeks,
  newTools,
  profile,
  onDragActive,
  onError,
}: Props) {
  const [width, setWidth] = useState(() => Dimensions.get('window').width - 48); // see HomeScreen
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

  const g: GestureState = {
    active: useSharedValue(''),
    resizing: useSharedValue(false),
    pos: useSharedValue({ x: 0, y: 0 }),
    tx: useSharedValue(0),
    ty: useSharedValue(0),
    lift: useSharedValue(1),
    ls: useSharedValue(0),
    lw: useSharedValue(0),
    lh: useSharedValue(0),
    lastKey: useSharedValue(''),
  };

  const baseRef = useRef(base);
  useEffect(() => {
    baseRef.current = base;
  }, [base]);

  const setPrev = useCallback((next: typeof preview) => {
    previewRef.current = next;
    setPreview(next);
  }, []);
  const begin = useCallback(() => onDragActive(true), [onDragActive]);
  const previewAt = useCallback(
    (id: HomeToolId, rect: Rect) =>
      setPrev({ ghost: rect, layout: placeIn(baseRef.current, id, rect) }),
    [setPrev],
  );
  const drop = useCallback(() => {
    const p = previewRef.current;
    // Commit and clear in the same tick: React renders the final layout once.
    if (p) onChange(p.layout);
    setPrev(null);
    onDragActive(false);
  }, [onChange, onDragActive, setPrev]);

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
      {newTools.length ? (
        <View className="rounded-2xl border border-accent bg-accent/10 p-3">
          <Text className="text-start text-sm font-bold text-foreground">
            {`${L.homeNewToolsNotice} ${newTools
              .map((id) => HOME_REGISTRY[id].title)
              .join(S.listSep)}`}
          </Text>
        </View>
      ) : null}
      <Text className="text-start text-sm text-muted-foreground">
        {L.homeEditorHint}
      </Text>

      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: Math.max(1, rows(shown) + 1) * step - GRID_GAP }}
      >
        {width > 0 && preview ? (
          <Ghost rect={preview.ghost} step={step} />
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
                peek={peeks[tile.id]}
                isNew={newTools.includes(tile.id)}
                profile={profile}
                g={g}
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
        accessibilityLabel={L.homeEditorAdd}
        className="min-h-[56px] flex-row items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border"
      >
        <Text className="text-base font-bold text-accent">
          {L.homeEditorAdd}
        </Text>
        <Icon as={Plus} size={20} className="text-accent" />
      </Pressable>

      <Modal
        visible={sheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetOpen(false)}
      >
        <SafeAreaProvider>
          <Pressable
            className="flex-1 bg-black/40"
            accessibilityRole="button"
            accessibilityLabel={L.close}
            onPress={() => setSheetOpen(false)}
          />
          <SafeAreaView
            edges={['bottom']}
            className="gap-3 rounded-t-3xl border border-border bg-popover px-6 pb-4 pt-3"
          >
          <View className="h-1.5 w-10 self-center rounded-full bg-border" />
          <Text
            accessibilityRole="header"
            className="text-start text-lg font-bold text-foreground"
          >
            {L.homeEditorAddTitle}
          </Text>
          {hidden.length === 0 ? (
            <Text className="py-6 text-center text-base text-muted-foreground">
              {L.homeEditorNoHidden}
            </Text>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: Dimensions.get('window').height * 0.6 }}
              contentContainerClassName="gap-3"
            >
              {hidden.map((t) => {
              const meta = HOME_REGISTRY[t.id];
              const isNew = newTools.includes(t.id);
              return (
                <Pressable
                  key={t.id}
                  onPress={() => {
                    add(t.id);
                    setSheetOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`${L.homeEditorAdd} ${meta.title}${isNew ? `${S.listSep}${L.homeNewBadge}` : ''}`}
                  className="min-h-[56px] flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3"
                >
                  <View className="h-11 w-11 items-center justify-center rounded-xl bg-muted">
                    <Icon as={meta.icon} size={22} className="text-accent" />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <View className="flex-row items-center gap-2">
                      <Text className="text-start text-base font-bold text-foreground">
                        {meta.title}
                      </Text>
                      {isNew ? <NewBadge /> : null}
                    </View>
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
              })}
            </ScrollView>
          )}
          </SafeAreaView>
        </SafeAreaProvider>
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
  peek,
  isNew,
  profile,
  g,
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
  peek: HomePeek | undefined;
  isNew: boolean;
  profile: UserProfile;
  g: GestureState;
  onBegin: () => void;
  onPreview: (id: HomeToolId, rect: Rect) => void;
  onDrop: () => void;
  onHide: (id: HomeToolId) => void;
  onStep: (id: HomeToolId, rect: Rect) => void;
}) {
  const { id, x, y, w, h } = tile;
  const { active, resizing, pos, tx, ty, lift, ls, lw, lh, lastKey } = g;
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

  // Keep latest rect in a shared value so memoized gestures never recreate mid-drag
  // when preview re-renders the grid.
  const currentRect = useSharedValue<Rect>({ x, y, w, h });
  useEffect(() => {
    currentRect.value = { x, y, w, h };
  }, [x, y, w, h, currentRect]);

  const move = useMemo(
    () =>
      Gesture.Pan()
        .activateAfterLongPress(220)
        .onStart(() => {
          const cur = currentRect.value;
          orig.value = cur;
          pos.value = { x: cur.x, y: cur.y };
          tx.value = 0;
          ty.value = 0;
          lastKey.value = '';
          resizing.value = false;
          active.value = id;
          lift.value = withTiming(1.04, EASE);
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
          // then glide the remaining offset to zero: no jump when the layout commits.
          tx.value -= (gx! - pos.value.x) * step * dir;
          ty.value -= (gy! - pos.value.y) * step;
          pos.value = { x: gx!, y: gy! };
          tx.value = withTiming(0, EASE);
          ty.value = withTiming(0, EASE, () => {
            active.value = '';
          });
          lift.value = withTiming(1, EASE);
          runOnJS(onDrop)();
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- shared values are stable
    [id, step, cols, dir, onBegin, onPreview, onDrop],
  );

  // Corner handle on the start edge (under «−»): the card follows the finger pixel by
  // pixel while the outline snaps to cells; on release the card glides onto the outline.
  // Pulling toward the start widens it (its start edge moves), pulling down makes it taller.
  const resize = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(1)
        .onStart(() => {
          const cur = currentRect.value;
          orig.value = cur;
          ls.value = cur.x * step;
          lw.value = cur.w * step - GRID_GAP;
          lh.value = cur.h * step - GRID_GAP;
          lastKey.value = '';
          resizing.value = true;
          active.value = id;
          runOnJS(onBegin)();
        })
        .onUpdate((e) => {
          if (active.value !== id) return;
          const o = orig.value;
          const end = (o.x + o.w) * step - GRID_GAP;
          // Physical drag → logical: + is toward the end edge.
          const start = Math.max(
            0,
            Math.min(
              (o.x + o.w - min.w) * step,
              o.x * step + e.translationX * dir,
            ),
          );
          ls.value = start;
          lw.value = end - start;
          lh.value = Math.max(
            min.h * step - GRID_GAP,
            Math.min(
              MAX_H * step - GRID_GAP,
              o.h * step - GRID_GAP + e.translationY,
            ),
          );
          const nx = Math.round(start / step);
          const nh = Math.round((lh.value + GRID_GAP) / step);
          const key = `${nx},${nh}`;
          if (key !== lastKey.value) {
            lastKey.value = key;
            runOnJS(onPreview)(id, {
              x: nx,
              y: o.y,
              w: o.x + o.w - nx,
              h: nh,
            });
          }
        })
        .onFinalize(() => {
          if (active.value !== id) return;
          const o = orig.value;
          const [nx, nh] = lastKey.value
            ? lastKey.value.split(',').map(Number)
            : [o.x, o.h];
          ls.value = withTiming(nx! * step, EASE);
          lw.value = withTiming((o.x + o.w - nx!) * step - GRID_GAP, EASE);
          lh.value = withTiming(nh! * step - GRID_GAP, EASE, () => {
            active.value = '';
          });
          runOnJS(onDrop)();
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- shared values are stable
    [id, step, dir, min.h, min.w, onBegin, onPreview, onDrop],
  );

  const style = useAnimatedStyle(() => {
    const width = w * step - GRID_GAP;
    const height = h * step - GRID_GAP;
    if (active.value === id && resizing.value) {
      return {
        zIndex: 10,
        start: ls.value,
        top: orig.value.y * step,
        width: lw.value,
        height: lh.value,
        shadowOpacity: 0.2,
        transform: [
          { translateX: 0 },
          { translateY: 0 },
          { scale: 1 },
          { rotate: '0deg' },
        ],
      };
    }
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
    const anim = (v: number) => (ready.value ? withTiming(v, EASE) : v);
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
          accessibilityLabel={`${meta.title}${S.listSep}${localDigits(w)}×${localDigits(h)}${isNew ? `${S.listSep}${L.homeNewBadge}` : ''}`}
          accessibilityActions={[
            { name: 'up', label: L.homeEditorMoveUp },
            { name: 'down', label: L.homeEditorMoveDown },
            { name: 'start', label: L.homeEditorMoveStart },
            { name: 'end', label: L.homeEditorMoveEnd },
            { name: 'wider', label: L.homeEditorWider },
            { name: 'narrower', label: L.homeEditorNarrower },
            { name: 'taller', label: L.homeEditorTaller },
            { name: 'shorter', label: L.homeEditorShorter },
          ]}
          onAccessibilityAction={(e) => a11y[e.nativeEvent.actionName]?.()}
          className={TILE_CARD}
        >
          <Body tile={tile} verse={verse} peek={peek} profile={profile} />
        </View>

        {/* «جديد»: top corner on the end side, clear of hide and resize. */}
        {isNew ? (
          <View
            pointerEvents="none"
            className="absolute"
            style={{ top: -8, end: -6 }}
          >
            <NewBadge />
          </View>
        ) : null}

        {/* Hide: top corner on the start side (top-right in Arabic). */}
        <Pressable
          onPress={() => onHide(id)}
          accessibilityRole="button"
          accessibilityLabel={`${L.homeEditorHide}: ${meta.title}`}
          hitSlop={10}
          className="absolute h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-muted-foreground"
          style={{ top: -8, start: -8 }}
        >
          <Icon as={Minus} size={14} className="text-background" />
        </Pressable>

        {/* Resize handle: bottom corner under the hide button. */}
        <GestureDetector gesture={resize}>
          <View
            accessibilityLabel={L.homeEditorResize}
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
