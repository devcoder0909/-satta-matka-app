import React, { useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Crown } from 'lucide-react-native';
import { getBaseUrl } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

export function BrandLogo({
  size = 40,
  radius,
  bgColor,
  iconColor,
  iconSize,
}: {
  size?: number;
  radius?: number;
  bgColor?: string;
  iconColor?: string;
  iconSize?: number;
}) {
  const { colors } = useAppTheme();
  const { bootstrap } = useAuth();
  const [failed, setFailed] = useState(false);

  const logoUrl = useMemo(() => {
    const raw = bootstrap?.brand.logoUrl;
    if (!raw || failed) return null;
    const clean = raw.replace(/%2F/gi, '/');
    if (/^https?:\/\//i.test(clean)) return clean;
    return `${getBaseUrl()}${clean.startsWith('/') ? clean : `/${clean}`}`;
  }, [bootstrap?.brand.logoUrl, failed]);

  const borderRadius = radius ?? Math.round(size * 0.34);

  return (
    <View
      style={[
        styles.wrap,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: bgColor ?? colors.primarySoft,
        },
      ]}
    >
      {logoUrl ? (
        <Image
          source={{ uri: logoUrl }}
          onError={() => setFailed(true)}
          style={{ width: size, height: size, borderRadius }}
          resizeMode="cover"
        />
      ) : (
        <Crown color={iconColor ?? colors.onPrimarySoft} size={iconSize ?? Math.round(size * 0.52)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
