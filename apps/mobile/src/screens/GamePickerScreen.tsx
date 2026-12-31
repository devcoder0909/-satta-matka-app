import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  CircleDot,
  Crown,
  Diamond,
  Dice1,
  Dice2,
  Dice3,
  Dice4,
  Dice5,
  Dice6,
  Flame,
  Gauge,
  Grid2x2,
  Hash,
  Layers,
  LayoutGrid,
  Orbit,
  Sparkles,
  Star,
  Target,
  Zap,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { MARKET_GAME_TYPES, type GameCategory, type MarketGameDefinition } from '@matka-king/shared';
import { useAuth, type MarketItem } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

const CATEGORIES: Array<{ id: 'all' | GameCategory; label: string }> = [
  { id: 'all', label: 'All (21)' },
  { id: 'core', label: 'Popular' },
  { id: 'panna', label: 'Panna' },
  { id: 'sangam', label: 'Sangam' },
  { id: 'bulk', label: 'Bulk' },
];

const GAME_PALETTES = [
  { bg: '#0842A0', border: '#1B5FC7', fg: '#A8C7FA', icon: Dice1 },
  { bg: '#0F3820', border: '#1E5B37', fg: '#6DD58C', icon: Dice2 },
  { bg: '#3A2C0F', border: '#614A19', fg: '#FDD663', icon: Dice3 },
  { bg: '#2C2147', border: '#4A3A73', fg: '#D0BCFF', icon: Dice4 },
  { bg: '#1A3A3A', border: '#295C5C', fg: '#80DEEA', icon: Dice5 },
  { bg: '#410E0B', border: '#69211C', fg: '#F2B8B5', icon: Dice6 },
  { bg: '#1D3648', border: '#2E5570', fg: '#93C5FD', icon: Hash },
  { bg: '#3B1E3E', border: '#633369', fg: '#F0ABFC', icon: Grid2x2 },
  { bg: '#2A3317', border: '#475726', fg: '#BEF264', icon: Layers },
  { bg: '#3D2314', border: '#663B22', fg: '#FDBA74', icon: Flame },
  { bg: '#10343B', border: '#1D5763', fg: '#67E8F9', icon: Sparkles },
  { bg: '#2E1E4A', border: '#4E347C', fg: '#C4B5FD', icon: Crown },
  { bg: '#3F1D2E', border: '#69304D', fg: '#F9A8D4', icon: Diamond },
  { bg: '#1B2D45', border: '#2E4C75', fg: '#93C5FD', icon: Orbit },
  { bg: '#352B15', border: '#594823', fg: '#FDE047', icon: Star },
  { bg: '#12362B', border: '#1F5C4A', fg: '#6EE7B7', icon: Target },
  { bg: '#3C1B1B', border: '#642D2D', fg: '#FCA5A5', icon: Zap },
  { bg: '#1E2D3B', border: '#334C63', fg: '#BAE6FD', icon: Gauge },
  { bg: '#2B2440', border: '#483D6B', fg: '#DDD6FE', icon: LayoutGrid },
  { bg: '#2F261A', border: '#50412C', fg: '#FED7AA', icon: CircleDot },
  { bg: '#173240', border: '#27556D', fg: '#7DD3FC', icon: Sparkles },
] as const;

function getGameVisual(game: MarketGameDefinition, index: number) {
  const palette = GAME_PALETTES[index % GAME_PALETTES.length];
  const n = game.name.toLowerCase();
  let Icon: React.ComponentType<{ color?: string; size?: number; strokeWidth?: number }> = palette.icon;
  if (n.includes('single digit')) Icon = Hash;
  else if (n.includes('jodi')) Icon = Grid2x2;
  else if (n.includes('single pana')) Icon = Dice3;
  else if (n.includes('double pana')) Icon = Dice5;
  else if (n.includes('triple pana')) Icon = Diamond;
  else if (n.includes('half sangam')) Icon = Flame;
  else if (n.includes('full sangam')) Icon = Crown;
  else if (n.includes('motor')) Icon = Gauge;
  else if (n.includes('dp') || n.includes('sp') || n.includes('tp')) Icon = Layers;
  else if (n.includes('group')) Icon = Orbit;
  else if (n.includes('red')) Icon = Star;
  else if (n.includes('bulk')) Icon = Zap;
  return { ...palette, Icon };
}

export function GamePickerScreen({ route, navigation }: { route: any; navigation: any }) {
  const market = route.params.market as MarketItem;
  const { colors } = useAppTheme();
  const { user, bootstrap } = useAuth();
  const [cat, setCat] = useState<'all' | GameCategory>('all');

  const games = useMemo(() => {
    const list = bootstrap?.games ?? MARKET_GAME_TYPES;
    if (cat === 'all') return list;
    return list.filter((g) => g.category === cat);
  }, [bootstrap, cat]);

  function renderGame({ item, index }: { item: MarketGameDefinition; index: number }) {
    const rateStr = bootstrap?.rates[item.rateKey] ?? '10 ka 95';
    const visual = getGameVisual(item, index);
    const GameIcon = visual.Icon;
    return (
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          navigation.navigate('PlayBid', { market, game: item });
        }}
        style={({ pressed }) => [
          styles.gameCard,
          {
            backgroundColor: pressed ? colors.cardElevated : colors.card,
            borderColor: item.isRedBorder ? visual.border : colors.borderSubtle,
            transform: [{ scale: pressed ? 0.96 : 1 }],
          },
        ]}
      >
        <View
          style={[
            styles.iconCircle,
            { backgroundColor: visual.bg, borderColor: visual.border, borderWidth: 1 },
          ]}
        >
          <GameIcon color={visual.fg} size={24} strokeWidth={2.1} />
        </View>
        <Text style={[styles.gameName, { color: colors.inkPrimary }]} numberOfLines={2}>
          {item.name}
        </Text>
        <View style={[styles.ratePill, { backgroundColor: visual.bg }]}>
          <Text style={[styles.rateTxt, { color: visual.fg }]}>{rateStr}</Text>
        </View>
      </Pressable>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.header, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.inkPrimary }]}>{market.market_name}</Text>
          <Text style={[styles.sub, { color: colors.inkMuted }]}>
            {market.open_time} – {market.close_time} IST
          </Text>
        </View>
        <View style={[styles.balPill, { backgroundColor: colors.primarySoft }]}>
          <Text style={[styles.balTxt, { color: colors.onPrimarySoft }]}>₹{user?.walletBalance ?? '0.00'}</Text>
        </View>
      </View>

      <View style={styles.catRow}>
        {CATEGORIES.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => setCat(c.id)}
            style={[
              styles.catChip,
              {
                backgroundColor: cat === c.id ? colors.primarySoft : colors.card,
                borderColor: cat === c.id ? colors.primaryBorder : colors.borderSubtle,
              },
            ]}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: cat === c.id ? colors.onPrimarySoft : colors.inkMuted }}>
              {c.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={games}
        keyExtractor={(g) => g.id}
        numColumns={2}
        renderItem={renderGame}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.gridContent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    height: 62,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 12 },
  balPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999 },
  balTxt: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  catRow: { flexDirection: 'row', gap: 6, paddingHorizontal: 16, paddingBottom: 12, flexWrap: 'wrap' },
  catChip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  gridContent: { padding: 16, paddingTop: 4, gap: 12, paddingBottom: 28 },
  gridRow: { gap: 12 },
  gameCard: {
    flex: 1,
    minHeight: 144,
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  iconCircle: { width: 56, height: 56, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  gameName: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  ratePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999 },
  rateTxt: { fontSize: 11, fontWeight: '700' },
});
