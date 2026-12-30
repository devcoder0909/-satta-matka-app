import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ArrowLeft,
  ChevronRight,
  Dice2,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react-native';
import { Card, StatusBadge } from '../components/UiPrimitives';
import { useAuth, type MarketItem } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

const QUICK_SUGGESTIONS = [
  'Open',
  'Day',
  'Night',
  'Kalyan',
  'Single Digit',
  'Jodi',
  'Single Pana',
  'Double Pana',
  'Half Sangam',
  'Full Sangam',
] as const;

const SEARCHABLE_GAMES = [
  { key: 'single_digit', title: 'Single Digit', sub: '0–9 Open or Close' },
  { key: 'jodi_digit', title: 'Jodi Digit', sub: '00–99 Pair' },
  { key: 'single_pana', title: 'Single Pana', sub: '3 unique digits' },
  { key: 'double_pana', title: 'Double Pana', sub: '2 same digits' },
  { key: 'triple_pana', title: 'Triple Pana', sub: '3 same digits' },
  { key: 'half_sangam', title: 'Half Sangam', sub: 'Ank + Pana' },
  { key: 'full_sangam', title: 'Full Sangam', sub: 'Open + Close Pana' },
] as const;

const AVATAR_TONES = [
  { bg: '#0842A0', fg: '#D3E3FD' },
  { bg: '#0F3820', fg: '#6DD58C' },
  { bg: '#3A2C0F', fg: '#FDD663' },
  { bg: '#2C2147', fg: '#D0BCFF' },
  { bg: '#1D3648', fg: '#A8C7FA' },
  { bg: '#410E0B', fg: '#F2B8B5' },
] as const;

export function SearchScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, markets } = useAuth();
  const [queryText, setQueryText] = useState('');

  const query = queryText.trim().toLowerCase();
  const isSearching = query.length > 0;

  const matchingGames = useMemo(() => {
    if (!isSearching) return [];
    return SEARCHABLE_GAMES.filter(
      (g) => g.title.toLowerCase().includes(query) || g.sub.toLowerCase().includes(query)
    );
  }, [isSearching, query]);

  const orderedMarkets = useMemo(() => {
    const base = [...markets].sort((a, b) => {
      const aOpen = a.status === 'running' && (a.availability.openAllowed || a.availability.closeAllowed) ? 0 : 1;
      const bOpen = b.status === 'running' && (b.availability.openAllowed || b.availability.closeAllowed) ? 0 : 1;
      return aOpen - bOpen;
    });
    if (!isSearching) return base;
    return base.filter((m) => {
      if (query === 'open') {
        return m.status === 'running' && (m.availability.openAllowed || m.availability.closeAllowed);
      }
      return (
        m.market_name.toLowerCase().includes(query) ||
        m.result.toLowerCase().includes(query) ||
        m.category.toLowerCase().includes(query) ||
        m.open_time.toLowerCase().includes(query) ||
        m.close_time.toLowerCase().includes(query)
      );
    });
  }, [markets, isSearching, query]);

  function openMarket(item: MarketItem) {
    Haptics.selectionAsync().catch(() => {});
    if (!user) {
      navigation.navigate('Auth');
      return;
    }
    navigation.navigate('GamePicker', { market: item });
  }

  function openFirstOpenMarket() {
    const first =
      markets.find((m) => m.status === 'running' && (m.availability.openAllowed || m.availability.closeAllowed)) ??
      markets[0];
    if (first) openMarket(first);
  }

  function renderHeader() {
    return (
      <View style={styles.headerSections}>
        {/* Related / Quick Suggestions */}
        <View style={{ gap: 10 }}>
          <View style={styles.sectionLabelRow}>
            <Sparkles color={colors.accentBlue} size={14} />
            <Text style={[styles.sectionEyebrow, { color: colors.inkMuted }]}>
              {isSearching ? 'RELATED SEARCHES' : 'POPULAR SEARCHES'}
            </Text>
          </View>
          <View style={styles.chipsWrap}>
            {QUICK_SUGGESTIONS.map((chip) => {
              const active = query === chip.toLowerCase();
              return (
                <Pressable
                  key={chip}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setQueryText(active ? '' : chip);
                  }}
                  style={({ pressed }) => [
                    styles.suggestionChip,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.card,
                      borderColor: active ? colors.accentBlue : colors.borderSubtle,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: active ? colors.onPrimarySoft : colors.inkBody,
                    }}
                  >
                    {chip}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Matching Games (when searching) */}
        {matchingGames.length > 0 && (
          <View style={{ gap: 10 }}>
            <Text style={[styles.sectionEyebrow, { color: colors.inkMuted }]}>MATCHING GAMES</Text>
            <View style={styles.gamesWrap}>
              {matchingGames.map((g) => (
                <Pressable
                  key={g.key}
                  onPress={openFirstOpenMarket}
                  style={({ pressed }) => [
                    styles.gameCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.borderSubtle,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <View style={[styles.gameIconBox, { backgroundColor: colors.primarySoft }]}>
                    <Dice2 color={colors.onPrimarySoft} size={18} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: colors.inkPrimary }}>{g.title}</Text>
                    <Text style={{ fontSize: 12, color: colors.inkMuted }}>{g.sub}</Text>
                  </View>
                  <ChevronRight color={colors.inkMuted} size={18} />
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {/* Top Results Title */}
        <View style={styles.topResultsTitleRow}>
          <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
            {isSearching ? 'Top Results' : 'Top Markets'}
          </Text>
          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.inkMuted }}>
            {orderedMarkets.length} found
          </Text>
        </View>
      </View>
    );
  }

  function renderMarketRow({ item, index }: { item: MarketItem; index: number }) {
    const running = item.status === 'running' && (item.availability.openAllowed || item.availability.closeAllowed);
    const tone = AVATAR_TONES[index % AVATAR_TONES.length];
    const words = item.market_name.trim().split(/\s+/);
    const initials =
      words.length >= 2
        ? `${words[0][0]}${words[1][0]}`.toUpperCase()
        : item.market_name.slice(0, 2).toUpperCase();

    return (
      <Pressable
        onPress={() => openMarket(item)}
        style={({ pressed }) => [
          styles.resultRow,
          {
            backgroundColor: colors.card,
            borderColor: colors.borderSubtle,
            opacity: pressed ? 0.86 : 1,
          },
        ]}
      >
        <View style={[styles.avatar, { backgroundColor: tone.bg }]}>
          <Text style={[styles.avatarTxt, { color: tone.fg }]}>{initials}</Text>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={styles.nameRow}>
            <Text style={[styles.marketName, { color: colors.inkPrimary }]} numberOfLines={1}>
              {item.market_name}
            </Text>
            {item.category === 'day' ? (
              <Sun color={colors.warning} size={13} />
            ) : (
              <Moon color={colors.accentBlue} size={13} />
            )}
          </View>
          <Text style={[styles.metaTxt, { color: colors.inkMuted }]} numberOfLines={1}>
            {item.result} · {item.open_time} – {item.close_time}
          </Text>
        </View>
        <StatusBadge label={running ? 'OPEN' : 'CLOSED'} tone={running ? 'success' : 'neutral'} />
      </Pressable>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      {/* Full-Page Google Pay Search Bar */}
      <View style={[styles.topBar, { backgroundColor: colors.canvas, borderBottomColor: colors.borderSubtle }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
          accessibilityLabel="Back"
        >
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>

        <View style={[styles.searchCapsule, { backgroundColor: colors.card, borderColor: colors.accentBlue }]}>
          <Search color={colors.accentBlue} size={18} />
          <TextInput
            autoFocus
            value={queryText}
            onChangeText={setQueryText}
            placeholder="Search markets, results, or games"
            placeholderTextColor={colors.inkMuted}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            style={[styles.searchInput, { color: colors.inkPrimary }]}
          />
          {queryText.length > 0 && (
            <Pressable onPress={() => setQueryText('')} hitSlop={12} accessibilityLabel="Clear search">
              <X color={colors.inkMuted} size={18} />
            </Pressable>
          )}
        </View>
      </View>

      <FlatList
        data={orderedMarkets}
        keyExtractor={(m) => String(m.market_id)}
        renderItem={renderMarketRow}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          matchingGames.length > 0 ? undefined : (
            <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 28 }}>
              <Text style={{ fontWeight: '700', fontSize: 15, color: colors.inkPrimary }}>
                No matching markets or games
              </Text>
              <Text style={{ fontSize: 12, color: colors.inkMuted }}>
                Try tapping one of the popular searches above.
              </Text>
            </Card>
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    paddingHorizontal: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  searchCapsule: {
    flex: 1,
    height: 46,
    borderRadius: 9999,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 15, height: '100%' },
  listContent: { padding: 16, paddingBottom: 28 },
  headerSections: { gap: 18, marginBottom: 14 },
  sectionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionEyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suggestionChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 9999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  gamesWrap: { gap: 8 },
  gameCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  gameIconBox: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  topResultsTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarTxt: { fontSize: 15, fontWeight: '800' },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  marketName: { fontSize: 15, fontWeight: '700', flexShrink: 1 },
  metaTxt: { fontSize: 12, fontVariant: ['tabular-nums'] },
});
