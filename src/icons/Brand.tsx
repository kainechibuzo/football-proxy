import React from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { colors } from '@/theme';

/**
 * Findr logo mark: a map pin with a car inside, matching the reference.
 */
export function FindrLogoMark({
  size = 96,
  color = colors.primary,
  fill = '#fff',
}: {
  size?: number;
  color?: string;
  /** Fill inside the strokes — match it to the background the logo sits on. */
  fill?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 96 96" fill="none">
      {/* Pin outline */}
      <Path
        d="M40 8C24.5 8 12 20.3 12 35.5C12 55 40 84 40 84C40 84 68 55 68 35.5C68 20.3 55.5 8 40 8Z"
        stroke={color}
        strokeWidth={5}
        strokeLinejoin="round"
        fill={fill}
      />
      {/* Inner dot */}
      <Circle cx={40} cy={35} r={9} stroke={color} strokeWidth={5} fill={fill} />
      {/* Car */}
      <Path
        d="M44 60h32l6 10v14H40V70l4-10Z"
        fill={fill}
        stroke={color}
        strokeWidth={5}
        strokeLinejoin="round"
      />
      <Path d="M48 62l4-7h18l6 7" stroke={color} strokeWidth={5} strokeLinejoin="round" fill={fill} />
      <Circle cx={50} cy={84} r={5} fill={fill} stroke={color} strokeWidth={5} />
      <Circle cx={73} cy={84} r={5} fill={fill} stroke={color} strokeWidth={5} />
      <Rect x={47} y={71} width={7} height={4} rx={2} fill={color} />
      <Rect x={69} y={71} width={7} height={4} rx={2} fill={color} />
    </Svg>
  );
}

/**
 * Compact white car-in-circle badge (Spot Details header + Map marker).
 */
export function CarBadge({ size = 56, bg = colors.primary, fg = '#fff' }: { size?: number; bg?: string; fg?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56" fill="none">
      <Circle cx={28} cy={28} r={28} fill={bg} />
      <Path
        d="M17 31l3-8.5A3 3 0 0 1 22.8 20.5h10.4a3 3 0 0 1 2.8 2l3 8.5"
        stroke={fg}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Rect x={14.5} y={30} width={27} height={9} rx={2.5} stroke={fg} strokeWidth={2.4} />
      <Circle cx={20.5} cy={34.5} r={1.6} fill={fg} />
      <Circle cx={35.5} cy={34.5} r={1.6} fill={fg} />
      <Path d="M18 39v3M38 39v3" stroke={fg} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}

/**
 * The orange "Mark My Spot" pin + car glyph (white, on orange).
 */
export function MarkSpotGlyph({ size = 64 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
      {/* Pin */}
      <Path
        d="M43 4C35.3 4 29 10.3 29 18c0 9.7 14 24 14 24s14-14.3 14-24c0-7.7-6.3-14-14-14Z"
        fill="#fff"
      />
      <Circle cx={43} cy={18} r={5} fill={colors.accent} />
      {/* Car */}
      <Path d="M8 44l4-10a3 3 0 0 1 2.8-2h20.4a3 3 0 0 1 2.8 2l4 10" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={5} y={43} width={40} height={12} rx={3} fill="#fff" />
      <Circle cx={13} cy={49} r={2.2} fill={colors.accent} />
      <Circle cx={37} cy={49} r={2.2} fill={colors.accent} />
      <Rect x={9} y={55} width={6} height={4} rx={1.5} fill="#fff" />
      <Rect x={35} y={55} width={6} height={4} rx={1.5} fill="#fff" />
    </Svg>
  );
}

/** Google "G" */
export function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.3-.4-3.5z"
      />
      <Path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <Path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <Path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z"
      />
    </Svg>
  );
}

/**
 * Blue sedan illustration for the welcome screen, with a soft shadow.
 */
export function CarIllustration({ width = 200 }: { width?: number }) {
  const height = width * 0.5;
  return (
    <Svg width={width} height={height} viewBox="0 0 200 100" fill="none">
      <Defs>
        <LinearGradient id="body" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#3B82F6" />
          <Stop offset="1" stopColor="#1D4ED8" />
        </LinearGradient>
        <LinearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#E0F2FE" />
          <Stop offset="1" stopColor="#93C5FD" />
        </LinearGradient>
      </Defs>
      {/* shadow */}
      <Ellipse cx={100} cy={90} rx={90} ry={7} fill="#0F172A" opacity={0.12} />
      {/* body */}
      <Path
        d="M14 70c0-8 4-12 12-14l16-4 18-20c3-3 7-5 12-5h52c5 0 9 2 12 5l14 16 22 4c8 2 12 6 12 14v6c0 4-3 7-7 7H21c-4 0-7-3-7-7v-2Z"
        fill="url(#body)"
      />
      {/* windows */}
      <Path d="M62 50l14-17c1.5-1.8 3.5-3 6-3h14v20H62Z" fill="url(#glass)" />
      <Path d="M102 30h20c3 0 5 1 7 3l14 17h-41V30Z" fill="url(#glass)" />
      {/* pillar shine */}
      <Path d="M20 66h160" stroke="#60A5FA" strokeWidth={1.5} opacity={0.6} />
      {/* headlights */}
      <Rect x={168} y={60} width={14} height={7} rx={3} fill="#FDE68A" />
      <Rect x={18} y={60} width={12} height={7} rx={3} fill="#FCA5A5" />
      {/* wheels */}
      <G>
        <Circle cx={54} cy={80} r={13} fill="#111827" />
        <Circle cx={54} cy={80} r={6} fill="#D1D5DB" />
        <Circle cx={148} cy={80} r={13} fill="#111827" />
        <Circle cx={148} cy={80} r={6} fill="#D1D5DB" />
      </G>
      {/* door lines */}
      <Path d="M96 50v20M134 50v20" stroke="#1E40AF" strokeWidth={1.5} opacity={0.7} />
      <Rect x={104} y={58} width={10} height={3} rx={1.5} fill="#BFDBFE" />
      <Rect x={140} y={58} width={10} height={3} rx={1.5} fill="#BFDBFE" />
    </Svg>
  );
}

/** Faint city skyline behind the car on the welcome screen. */
export function Skyline({ width = 320, color = '#DCE8F7' }: { width?: number; color?: string }) {
  const height = width * 0.35;
  return (
    <Svg width={width} height={height} viewBox="0 0 320 112" fill="none">
      <Path
        d="M0 112V70h14V52h10v18h12V38h8V26h6v12h8v32h10V60h16V44h8V30h8v14h8v16h12V22h6V10h6v12h6v38h10V50h14v10h8V36h10V20h6v16h10v24h12V46h12V34h8v12h10v24h8V58h12v12h10V52h8v20h12V44h10v28h8V60h10v52H0Z"
        fill={color}
      />
    </Svg>
  );
}

/** Large blue pin with white dot, used above the car on the welcome screen. */
export function PinGlyph({ size = 28, color = colors.primary }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size * 1.3} viewBox="0 0 28 36" fill="none">
      <Path d="M14 1C6.8 1 1 6.8 1 14c0 9.5 13 21 13 21s13-11.5 13-21C27 6.8 21.2 1 14 1Z" fill={color} />
      <Circle cx={14} cy={14} r={4.5} fill="#fff" />
    </Svg>
  );
}
