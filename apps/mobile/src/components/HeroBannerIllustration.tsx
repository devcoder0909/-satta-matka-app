import React from 'react';
import { StyleSheet, View } from 'react-native';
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

/**
 * Vector-sharp Google Pay-inspired dark hero background illustration.
 * Layered soft dark cloud silhouettes + floating gold rupee coins +
 * emerald bag + glowing mobile confirmation card + sparkles.
 */
export function HeroBannerIllustration() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 380 210"
        preserveAspectRatio="xMaxYMax slice"
      >
        <Defs>
          <LinearGradient id="cloudGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#2A2B2E" stopOpacity="0.92" />
            <Stop offset="100%" stopColor="#1B1C1E" stopOpacity="0.98" />
          </LinearGradient>
          <LinearGradient id="hillGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#1F2D24" stopOpacity="0.9" />
            <Stop offset="100%" stopColor="#131D17" stopOpacity="0.95" />
          </LinearGradient>
          <LinearGradient id="coinGold" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FDD663" />
            <Stop offset="100%" stopColor="#E3A008" />
          </LinearGradient>
          <LinearGradient id="phoneGlow" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#4285F4" stopOpacity="0.28" />
            <Stop offset="100%" stopColor="#1E1F20" stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {/* Soft Google Pay dark cloud horizon silhouettes */}
        <Path
          d="M-20,120 Q35,55 95,88 Q155,22 230,68 Q295,18 355,60 Q395,48 415,92 L415,225 L-20,225 Z"
          fill="url(#cloudGrad)"
        />
        <Path
          d="M-10,168 Q80,125 190,152 Q295,120 400,156 L400,225 L-10,225 Z"
          fill="url(#hillGrad)"
        />

        {/* Subtle blue radial glow behind smartphone */}
        <Circle cx="305" cy="128" r="68" fill="url(#phoneGlow)" />

        {/* Stylized Smartphone Confirmation Card */}
        <G transform="translate(274, 72) rotate(-5)">
          <Rect x="0" y="0" width="64" height="110" rx="12" fill="#282A2C" stroke="#444746" strokeWidth="1.5" />
          <Rect x="5" y="9" width="54" height="84" rx="7" fill="#131314" />
          <Rect x="22" y="3.5" width="20" height="3" rx="1.5" fill="#444746" />
          {/* Header gold bar */}
          <Rect x="9" y="14" width="46" height="14" rx="4" fill="#FDD663" opacity="0.92" />
          {/* Success tick pill inside phone */}
          <Rect x="11" y="36" width="42" height="30" rx="6" fill="#1E1F20" stroke="#34A853" strokeWidth="1" />
          <Circle cx="32" cy="48" r="7" fill="#34A853" />
          <Path d="M29,48 L31.2,50.5 L35.5,45.8" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Rect x="20" y="59" width="24" height="3" rx="1.5" fill="#8E918F" />
          {/* Bottom shimmer lines */}
          <Rect x="11" y="73" width="32" height="4" rx="2" fill="#282A2C" />
          <Rect x="11" y="81" width="22" height="4" rx="2" fill="#282A2C" />
        </G>

        {/* Emerald Money Bag */}
        <G transform="translate(216, 134)">
          <Path
            d="M12,14 Q22,10 32,14 L30,19 L14,19 Z"
            fill="#146C2E"
          />
          <Path
            d="M13,19 Q2,34 6,48 Q12,56 22,56 Q32,56 38,48 Q42,34 31,19 Z"
            fill="#1E8E3E"
          />
          <Rect x="13" y="17" width="18" height="3.5" rx="1.7" fill="#FDD663" />
          <SvgText x="22" y="42" fill="#D3F8DF" fontSize="16" fontWeight="bold" textAnchor="middle">
            ₹
          </SvgText>
        </G>

        {/* Floating Gold Rupee Coins */}
        <G transform="translate(206, 98)">
          <Circle cx="0" cy="0" r="14" fill="url(#coinGold)" />
          <Circle cx="0" cy="0" r="10.5" fill="none" stroke="#B06000" strokeWidth="1" opacity="0.55" />
          <SvgText x="0" y="5" fill="#3B2500" fontSize="14" fontWeight="bold" textAnchor="middle">
            ₹
          </SvgText>
        </G>

        <G transform="translate(245, 52)">
          <Circle cx="0" cy="0" r="11" fill="url(#coinGold)" />
          <SvgText x="0" y="4" fill="#3B2500" fontSize="11" fontWeight="bold" textAnchor="middle">
            ₹
          </SvgText>
        </G>

        <G transform="translate(254, 118) rotate(-25)">
          <Rect x="-11" y="-4" width="22" height="8" rx="4" fill="#FBBC05" opacity="0.9" />
        </G>

        {/* Sparkle Stars */}
        <Path
          d="M226,38 L228.5,44 L234.5,46.5 L228.5,49 L226,55 L223.5,49 L217.5,46.5 L223.5,44 Z"
          fill="#FDD663"
        />
        <Path
          d="M348,48 L349.8,52.2 L354,54 L349.8,55.8 L348,60 L346.2,55.8 L342,54 L346.2,52.2 Z"
          fill="#A8C7FA"
          opacity="0.9"
        />
        <Circle cx="268" cy="36" r="2.2" fill="#6DD58C" opacity="0.85" />
        <Circle cx="188" cy="134" r="2" fill="#A8C7FA" opacity="0.7" />
      </Svg>
    </View>
  );
}
