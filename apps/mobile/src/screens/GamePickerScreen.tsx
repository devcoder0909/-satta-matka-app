import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Crown, Dice1, Dice2, Layers, Sparkles } from 'lucide-react-native';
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

function GameVectorIcon({ category, color }: { category: GameCategory; color: string }) {
  if (category === 'sangam') return <Crown color={color} size={22} />;
  if (category === 'panna') return <Layers color={color} size={22} />;
  if (category === 'bulk') return <Sparkles color={color} size={22} />;
  return category === 'core' ? <Dice2 color={color} size={22} /> : <Dice1 color={color} size={22} />;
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

  function renderGame({ item }: { item: MarketGameDefinition }) {
    const rateStr = bootstrap?.rates[item.rateKey] ?? '10 ka 95';
    return (
      <Pressable
        onPress={() => navigation.navigate('PlayBid', { market, game: item })}
        style={({ pressed }) => [
          styles.gameCard,
          {
            backgroundColor: pressed ? colors.cardElevated : colors.card,
            borderColor: item.isRedBorder ? colors.primaryBorder : colors.borderSubtle,
          },
        ]}
      >
        <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
          <GameVectorIcon category={item.category} color={colors.onPrimarySoft} />
        </View>
        <Text style={[styles.gameName, { color: colors.inkPrimary }]}>{item.name}</Text>
        <View style={[styles.ratePill, { backgroundColor: colors.cardElevated }]}>
          <Text style={[styles.rateTxt, { color: colors.accentBlue }]}>{rateStr}</Text>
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
  iconCircle: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  gameName: { fontSize: 14, fontWeight: '700', textAlign: 'center' },
  ratePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 9999 },
  rateTxt: { fontSize: 11, fontWeight: '700' },
});
