import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors } from '@/theme';

/** Map viewBox size; all route coordinates below are in this space. */
export const MAP_VIEWBOX = { width: 360, height: 520 } as const;

/** Key route coordinates (viewBox space) so screens can pin markers exactly on the route. */
export const ROUTE_POINTS = {
  navigate: { destination: { x: 190, y: 92 }, origin: { x: 100, y: 330 } },
  directions: { destination: { x: 264, y: 170 }, origin: { x: 52, y: 372 } },
} as const;

export type Project = (x: number, y: number) => { left: number; top: number };

type Props = {
  /** 'navigate' = solid straight route (screen 7). 'directions' = dashed route (screen 8). */
  variant: 'navigate' | 'directions';
  style?: StyleProp<ViewStyle>;
  /** Overlay content. Pass a function to receive `project(x, y)` for pixel-perfect marker placement. */
  children?: React.ReactNode | ((project: Project) => React.ReactNode);
};

/**
 * A stylised street map (light blocks, white roads, a couple of green parks)
 * drawn as SVG so it looks crisp at any size. Route + markers are layered on top.
 */
export function MapCanvas({ variant, style, children }: Props) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((prev) => (prev.w === width && prev.h === height ? prev : { w: width, h: height }));
  }, []);

  // Mirrors preserveAspectRatio="xMidYMid slice" so overlays line up with the SVG.
  const project = useMemo<Project>(() => {
    const scale = Math.max(size.w / MAP_VIEWBOX.width, size.h / MAP_VIEWBOX.height) || 1;
    const offX = (size.w - MAP_VIEWBOX.width * scale) / 2;
    const offY = (size.h - MAP_VIEWBOX.height * scale) / 2;
    return (x, y) => ({ left: x * scale + offX, top: y * scale + offY });
  }, [size]);

  const overlay = typeof children === 'function' ? (size.w > 0 ? children(project) : null) : children;

  return (
    <View style={[styles.wrap, style]} onLayout={onLayout}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`} preserveAspectRatio="xMidYMid slice">
        <Rect width={360} height={520} fill={colors.mapBase} />

        {/* City blocks */}
        <G fill={colors.mapBlock}>
          <Rect x={-20} y={-10} width={88} height={92} rx={6} />
          <Rect x={82} y={-10} width={120} height={70} rx={6} />
          <Rect x={216} y={-10} width={90} height={92} rx={6} />
          <Rect x={320} y={-10} width={70} height={130} rx={6} />
          <Rect x={-20} y={96} width={88} height={100} rx={6} />
          <Rect x={82} y={74} width={56} height={122} rx={6} />
          <Rect x={152} y={74} width={50} height={122} rx={6} />
          <Rect x={216} y={96} width={90} height={100} rx={6} />
          <Rect x={-20} y={210} width={64} height={80} rx={6} />
          <Rect x={58} y={210} width={80} height={130} rx={6} />
          <Rect x={152} y={210} width={50} height={80} rx={6} />
          <Rect x={216} y={210} width={40} height={130} rx={6} />
          <Rect x={270} y={210} width={120} height={80} rx={6} />
          <Rect x={-20} y={304} width={64} height={120} rx={6} />
          <Rect x={152} y={304} width={50} height={120} rx={6} />
          <Rect x={270} y={304} width={120} height={120} rx={6} />
          <Rect x={-20} y={438} width={158} height={100} rx={6} />
          <Rect x={152} y={438} width={104} height={100} rx={6} />
          <Rect x={270} y={438} width={120} height={100} rx={6} />
        </G>

        {/* Parks */}
        <Rect x={82} y={352} width={56} height={72} rx={8} fill={colors.mapPark} />
        <Rect x={320} y={130} width={70} height={66} rx={8} fill={colors.mapPark} />
        <Rect x={216} y={352} width={40} height={72} rx={8} fill={colors.mapPark} />

        {/* Small building details */}
        <G fill="#DFE3EA">
          <Rect x={92} y={84} width={14} height={20} rx={2} />
          <Rect x={112} y={84} width={14} height={30} rx={2} />
          <Rect x={162} y={110} width={30} height={22} rx={2} />
          <Rect x={228} y={110} width={24} height={40} rx={2} />
          <Rect x={262} y={110} width={30} height={22} rx={2} />
          <Rect x={72} y={226} width={26} height={40} rx={2} />
          <Rect x={104} y={226} width={24} height={60} rx={2} />
          <Rect x={284} y={226} width={40} height={40} rx={2} />
          <Rect x={284} y={320} width={26} height={60} rx={2} />
          <Rect x={318} y={320} width={40} height={30} rx={2} />
          <Rect x={166} y={452} width={70} height={30} rx={2} />
          <Rect x={10} y={452} width={40} height={60} rx={2} />
        </G>

        {/* Roads (white gaps) drawn as strokes for crispness */}
        <G stroke={colors.mapRoad} strokeWidth={10} strokeLinecap="round">
          <Path d="M0 88H360" />
          <Path d="M0 203H360" />
          <Path d="M0 297H360" />
          <Path d="M0 431H360" />
          <Path d="M75 0V520" />
          <Path d="M145 0V520" />
          <Path d="M209 0V520" />
          <Path d="M263 0V520" />
          <Path d="M313 0V210" />
        </G>
        <G stroke="#F6F7F9" strokeWidth={1} strokeDasharray="6 6">
          <Path d="M0 88H360M0 203H360M0 297H360M0 431H360" />
          <Path d="M75 0V520M145 0V520M209 0V520M263 0V520" />
        </G>

        {/* Route */}
        {variant === 'navigate' ? (
          <G>
            <Path d="M190 92 L100 330" stroke="#93B8E8" strokeWidth={9} strokeLinecap="round" opacity={0.5} />
            <Path d="M190 92 L100 330" stroke={colors.primary} strokeWidth={5} strokeLinecap="round" />
            {/* Origin: pulsing user dot */}
            <Circle cx={100} cy={330} r={22} fill={colors.primary} opacity={0.12} />
            <Circle cx={100} cy={330} r={12} fill="#fff" />
            <Circle cx={100} cy={330} r={7} fill={colors.primary} />
          </G>
        ) : (
          <G>
            {/* Origin dot sits just above the bottom sheet; route ends at the destination pin. */}
            <Path
              d="M52 372 C 56 350, 70 342, 92 330 C 118 316, 138 318, 160 296 C 186 270, 196 246, 224 222 C 246 204, 262 192, 264 170"
              stroke={colors.primary}
              strokeWidth={4.5}
              strokeLinecap="round"
              strokeDasharray="9 8"
              fill="none"
            />
            <Circle cx={52} cy={372} r={12} fill={colors.primary} />
            <Circle cx={52} cy={372} r={4.5} fill="#fff" />
          </G>
        )}
      </Svg>
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: colors.mapBase,
    overflow: 'hidden',
  },
});
