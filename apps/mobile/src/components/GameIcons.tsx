import React from 'react';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import type { MarketGameDefinition } from '@matka-king/shared';

interface ThemeDef {
  c1: string;
  c2: string;
  border: string;
  accent: string;
}

const THEMES: ThemeDef[] = [
  { c1: '#1A73E8', c2: '#062E6F', border: '#669DF6', accent: '#E8F0FE' }, // Royal Blue
  { c1: '#1E8E3E', c2: '#0A3818', border: '#5BB974', accent: '#E6F4EA' }, // Emerald
  { c1: '#F9AB00', c2: '#7A4800', border: '#FDD663', accent: '#FEF7E0' }, // Gold
  { c1: '#9334E6', c2: '#3B1063', border: '#C58AF9', accent: '#F3E8FD' }, // Royal Violet
  { c1: '#E52592', c2: '#5E0A3B', border: '#FF8BCB', accent: '#FCE8F3' }, // Ruby Pink
  { c1: '#12B5CB', c2: '#05444D', border: '#78D9EC', accent: '#E4F7FB' }, // Cyan
  { c1: '#EA4335', c2: '#5C110B', border: '#F28B82', accent: '#FCE8E6' }, // Coral Red
  { c1: '#FA7B17', c2: '#6B2F00', border: '#FCAD70', accent: '#FEF0E1' }, // Amber Orange
  { c1: '#4285F4', c2: '#174EA6', border: '#8AB4F8', accent: '#E8F0FE' }, // Sky Cobalt
  { c1: '#0F9D58', c2: '#0B4D2B', border: '#6DD58C', accent: '#E6F4EA' }, // Jade
];

export function GameBadgeIcon({
  game,
  index,
  size = 62,
}: {
  game: MarketGameDefinition;
  index: number;
  size?: number;
}) {
  const n = game.name.toLowerCase();
  const t = THEMES[index % THEMES.length];
  const gradId = `g_${index}`;
  const shineId = `s_${index}`;

  const renderArtwork = () => {
    if (n.includes('full sangam')) {
      // Royal Gold Crown
      return (
        <G>
          <Path
            d="M16 42 L13 24 L24 31 L32 18 L40 31 L51 24 L48 42 Z"
            fill={t.accent}
            stroke={t.border}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <Rect x="16" y="44" width="32" height="5" rx="2.5" fill="#FDD663" />
          <Circle cx="32" cy="18" r="2.8" fill="#FDD663" />
          <Circle cx="13" cy="24" r="2.2" fill="#FDD663" />
          <Circle cx="51" cy="24" r="2.2" fill="#FDD663" />
        </G>
      );
    }

    if (n.includes('half sangam')) {
      // Glowing Split Coin / Flame
      return (
        <G>
          <Path
            d="M32 13 C38 22 46 27 46 37 C46 45.5 39.8 51 32 51 C24.2 51 18 45.5 18 37 C18 31 22 27 25 23 C25 28 28 30 28 30 C27 23 30 17 32 13 Z"
            fill={t.accent}
          />
          <Path
            d="M32 29 C35 33 38 36 38 40 C38 43.8 35.4 46.5 32 46.5 C28.6 46.5 26 43.8 26 40 C26 36 29 33 32 29 Z"
            fill={t.c1}
          />
        </G>
      );
    }

    if (n.includes('single digit')) {
      // Bold Numbered Tile "7"
      return (
        <G>
          <Rect x="16" y="15" width="32" height="34" rx="9" fill={t.accent} opacity="0.96" />
          <Rect x="20" y="19" width="24" height="26" rx="6" fill="none" stroke={t.c1} strokeWidth="1.5" opacity="0.25" />
          <SvgText x="32" y="40" fill={t.c2} fontSize="22" fontWeight="900" textAnchor="middle">
            7
          </SvgText>
        </G>
      );
    }

    if (n.includes('jodi')) {
      // Dual Overlapping Tiles "07"
      return (
        <G>
          <Rect x="12" y="20" width="24" height="28" rx="7" fill={t.border} opacity="0.92" />
          <Rect x="28" y="16" width="24" height="28" rx="7" fill={t.accent} />
          <SvgText x="24" y="40" fill={t.c2} fontSize="14" fontWeight="900" textAnchor="middle">
            4
          </SvgText>
          <SvgText x="40" y="36" fill={t.c2} fontSize="15" fontWeight="900" textAnchor="middle">
            9
          </SvgText>
        </G>
      );
    }

    if (n.includes('triple pana')) {
      // Triple Stacked Diamonds
      return (
        <G>
          <Path d="M32 13 L43 24 L32 35 L21 24 Z" fill="#FDD663" />
          <Path d="M22 27 L32 37 L22 47 L12 37 Z" fill={t.accent} opacity="0.95" />
          <Path d="M42 27 L52 37 L42 47 L32 37 Z" fill={t.accent} opacity="0.95" />
        </G>
      );
    }

    if (n.includes('double pana')) {
      // Dual Precision Dice
      return (
        <G>
          <Rect x="13" y="21" width="22" height="22" rx="6" fill={t.border} />
          <Rect x="29" y="17" width="22" height="22" rx="6" fill={t.accent} />
          <Circle cx="36" cy="24" r="2.1" fill={t.c2} />
          <Circle cx="44" cy="32" r="2.1" fill={t.c2} />
          <Circle cx="24" cy="32" r="2.1" fill={t.c2} />
        </G>
      );
    }

    if (n.includes('single pana')) {
      // Single Crisp 3-Pip Die
      return (
        <G>
          <Rect x="16" y="16" width="32" height="32" rx="9" fill={t.accent} />
          <Circle cx="24" cy="24" r="2.6" fill={t.c2} />
          <Circle cx="32" cy="32" r="2.6" fill={t.c2} />
          <Circle cx="40" cy="40" r="2.6" fill={t.c2} />
        </G>
      );
    }

    if (n.includes('motor')) {
      // Turbo Speed / Gauge Ring
      return (
        <G>
          <Path
            d="M15 41 A18 18 0 1 1 49 41"
            fill="none"
            stroke={t.accent}
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <Path d="M32 34 L43 22" stroke="#FDD663" strokeWidth="3.5" strokeLinecap="round" />
          <Circle cx="32" cy="34" r="4.5" fill={t.accent} />
        </G>
      );
    }

    if (n.includes('red') || n.includes('bracket')) {
      // Lucky Star Shield
      return (
        <G>
          <Path
            d="M32 13 L37.6 24.4 L50 26.2 L41 35 L43.2 47.4 L32 41.5 L20.8 47.4 L23 35 L14 26.2 L26.4 24.4 Z"
            fill={t.accent}
          />
          <Circle cx="32" cy="32" r="4" fill={t.c1} />
        </G>
      );
    }

    if (n.includes('bulk')) {
      // High-Voltage Lightning Bolt
      return (
        <G>
          <Path
            d="M36 12 L18 35 H31 L28 52 L46 29 H33 Z"
            fill="#FDD663"
            stroke={t.accent}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </G>
      );
    }

    if (n.includes('group')) {
      // Connected Orbit Trio
      return (
        <G>
          <Circle cx="32" cy="32" r="15" fill="none" stroke={t.border} strokeWidth="2.5" strokeDasharray="5 4" />
          <Circle cx="32" cy="17" r="5" fill={t.accent} />
          <Circle cx="20" cy="40" r="5" fill={t.accent} />
          <Circle cx="44" cy="40" r="5" fill="#FDD663" />
        </G>
      );
    }

    // Default: Stacked Metallic Game Cards (SP/DP/TP & Pana variants)
    return (
      <G>
        <Rect x="15" y="25" width="34" height="22" rx="6" fill={t.border} opacity="0.65" />
        <Rect x="15" y="19" width="34" height="22" rx="6" fill={t.accent} opacity="0.88" />
        <Rect x="21" y="25" width="22" height="4" rx="2" fill={t.c1} opacity="0.45" />
        <Rect x="21" y="32" width="14" height="4" rx="2" fill={t.c2} opacity="0.35" />
      </G>
    );
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor={t.c1} />
          <Stop offset="100%" stopColor={t.c2} />
        </LinearGradient>
        <LinearGradient id={shineId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      {/* Rich Gradient Squircle */}
      <Rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="19"
        fill={`url(#${gradId})`}
        stroke={t.border}
        strokeWidth="1.5"
        strokeOpacity="0.7"
      />
      {/* Glossy Top Specular Sheen */}
      <Path
        d="M19 4 H45 Q59 4 59 18 V24 Q32 34 5 24 V18 Q5 4 19 4 Z"
        fill={`url(#${shineId})`}
      />
      {renderArtwork()}
    </Svg>
  );
}
