import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Building2,
  Crown,
  LineChart,
  Moon,
  Play,
  ReceiptText,
  Search,
  Sun,
  Trophy,
  X,
} from 'lucide-react-native';
import { BRAND_TOKENS } from '@matka-king/shared';
import { Card, StatusBadge } from '../components/UiPrimitives';
import { useAuth, type MarketItem } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

export function HomeScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, bootstrap, markets, refreshMarkets, refreshProfile } = useAuth();
  const brandTitle = (bootstrap?.brand.brandName || BRAND_TOKENS.brandName).toUpperCase();
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | 'day' | 'night'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const liveShortcuts = useMemo(
    () => markets.filter((m) => m.status === 'running' && (m.availability.openAllowed || m.availability.closeAllowed)).slice(0, 8),
    [markets]
  );

  const filtered = useMemo(() => {
    return markets.filter((m) => {
      if (filterCat !== 'all' && m.category !== filterCat) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return m.market_name.toLowerCase().includes(q) || m.result.toLowerCase().includes(q);
      }
      return true;
    });
  }, [markets, filterCat, search]);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([refreshMarkets().catch(() => {}), refreshProfile().catch(() => {})]);
    setRefreshing(false);
  }

  function openMarket(item: MarketItem) {
    if (!user) {
      navigation.navigate('Auth');
      return;
    }
    navigation.navigate('GamePicker', { market: item });
  }

  function renderHeader() {
    return (
      <View style={styles.listHeaderWrap}>
        {bootstrap?.availability.paused && (
          <View style={[styles.noticeBanner, { backgroundColor: colors.warningSoft }]}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.warning }}>
              {bootstrap.availability.message}
            </Text>
          </View>
        )}

        {/* Google Pay Hero Balance or Guest Welcome Card */}
        {user ? (
          <Card style={styles.walletHeroCard}>
            <View style={styles.walletTopRow}>
              <View style={styles.brandChip}>
                <Crown color={colors.accentBlue} size={14} />
                <Text style={[styles.brandChipTxt, { color: colors.accentBlue }]}>{brandTitle}</Text>
              </View>
              <StatusBadge label={`+91 ${user.mobile}`} tone="neutral" />
            </View>

            <View>
              <Text style={[styles.balLabel, { color: colors.inkMuted }]}>WALLET BALANCE</Text>
              <Text style={[styles.balValue, { color: colors.inkPrimary }]}>₹{user.walletBalance}</Text>
            </View>

            <View style={styles.balActions}>
              <Pressable
                onPress={() => navigation.navigate('Deposit')}
                style={({ pressed }) => [
                  styles.heroPillBtn,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <ArrowDownLeft color={colors.onPrimary} size={17} />
                <Text style={[styles.heroPillTxt, { color: colors.onPrimary }]}>Add Money</Text>
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('Withdraw')}
                style={({ pressed }) => [
                  styles.heroPillBtn,
                  { backgroundColor: colors.primarySoft, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <ArrowUpRight color={colors.onPrimarySoft} size={17} />
                <Text style={[styles.heroPillTxt, { color: colors.onPrimarySoft }]}>Withdraw</Text>
              </Pressable>
            </View>
          </Card>
        ) : (
          <View style={[styles.spotlightHero, { backgroundColor: '#182235', borderColor: colors.primaryBorder }]}>
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.brandChip}>
                <Crown color={colors.accentBlue} size={14} />
                <Text style={[styles.brandChipTxt, { color: colors.accentBlue }]}>{brandTitle}</Text>
              </View>
              <Text style={[styles.spotlightTitle, { color: colors.inkPrimary }]}>
                Fast results.{'\n'}Instant wallet.
              </Text>
              <Text style={[styles.spotlightSub, { color: colors.inkBody }]}>
                Verify in seconds with Phone &amp; 4-digit MPIN.
              </Text>
              <Pressable
                onPress={() => navigation.navigate('Auth')}
                style={[styles.spotlightCta, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.spotlightCtaTxt, { color: colors.onPrimary }]}>Sign in / Create Account</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* GPay 4-Column Circular Quick Action Strip */}
        <View style={styles.quickStrip}>
          {[
            { label: 'Passbook', icon: ReceiptText, onPress: () => navigation.navigate('WalletTab') },
            { label: 'My Bids', icon: Trophy, onPress: () => navigation.navigate('BidsTab') },
            { label: 'Charts', icon: LineChart, onPress: () => navigation.navigate('ChartsTab') },
            {
              label: user ? 'Bank / UPI' : 'Win Rates',
              icon: user ? Building2 : Crown,
              onPress: () => navigation.navigate(user ? 'BankDetails' : 'WinRates'),
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Pressable
                key={item.label}
                onPress={item.onPress}
                style={({ pressed }) => [styles.quickCol, { opacity: pressed ? 0.78 : 1 }]}
              >
                <View style={[styles.quickCircle, { backgroundColor: colors.primarySoft }]}>
                  <Icon color={colors.onPrimarySoft} size={22} />
                </View>
                <Text style={[styles.quickLabel, { color: colors.inkBody }]} numberOfLines={1}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* GPay "Live Now" Circular Market Shortcuts */}
        {liveShortcuts.length > 0 && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.eyebrowTitle, { color: colors.inkMuted }]}>QUICK PLAY · OPEN NOW</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.avatarRow}>
              {liveShortcuts.map((m) => (
                <Pressable key={m.market_id} onPress={() => openMarket(m)} style={styles.avatarItem}>
                  <View style={[styles.marketAvatar, { backgroundColor: colors.cardElevated, borderColor: colors.border }]}>
                    <Text style={[styles.marketAvatarChar, { color: colors.accentBlue }]}>
                      {m.market_name.slice(0, 2).toUpperCase()}
                    </Text>
                    <View style={[styles.liveDot, { backgroundColor: colors.success, borderColor: colors.canvas }]} />
                  </View>
                  <Text style={[styles.avatarLbl, { color: colors.inkBody }]} numberOfLines={1}>
                    {m.market_name.split(' ')[0]}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Markets Filter Header */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>Markets</Text>
          <View style={styles.catPills}>
            {(['all', 'day', 'night'] as const).map((cat) => (
              <Pressable
                key={cat}
                onPress={() => setFilterCat(cat)}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: filterCat === cat ? colors.primarySoft : colors.card,
                    borderColor: filterCat === cat ? colors.primaryBorder : colors.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: filterCat === cat ? colors.onPrimarySoft : colors.inkMuted,
                    textTransform: 'capitalize',
                  }}
                >
                  {cat}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    );
  }

  function renderMarket({ item }: { item: MarketItem }) {
    const running = item.status === 'running' && (item.availability.openAllowed || item.availability.closeAllowed);
    return (
      <Card style={styles.marketCard}>
        <View style={styles.marketTop}>
          <View style={styles.marketTitleRow}>
            <View style={[styles.dayBadgeIcon, { backgroundColor: colors.cardElevated }]}>
              {item.category === 'day' ? (
                <Sun color={colors.warning} size={16} />
              ) : (
                <Moon color={colors.accentBlue} size={16} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.marketName, { color: colors.inkPrimary }]} numberOfLines={1}>
                {item.market_name}
              </Text>
              <Text style={[styles.timeText, { color: colors.inkMuted }]}>
                {item.open_time} – {item.close_time} IST
              </Text>
            </View>
          </View>
          <StatusBadge label={running ? 'LIVE' : 'CLOSED'} tone={running ? 'success' : 'neutral'} />
        </View>

        <View style={[styles.resultStrip, { backgroundColor: colors.cardElevated }]}>
          <Text style={[styles.resultCaption, { color: colors.inkMuted }]}>RESULT</Text>
          <Text style={[styles.resultDigits, { color: colors.accentBlue }]}>{item.result}</Text>
        </View>

        <View style={styles.marketActions}>
          <Pressable
            onPress={() => navigation.navigate('ChartDetail', { marketName: item.market_name })}
            style={({ pressed }) => [
              styles.chartBtn,
              { backgroundColor: colors.cardElevated, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <LineChart color={colors.accentBlue} size={16} />
            <Text style={[styles.chartBtnTxt, { color: colors.inkPrimary }]}>Chart</Text>
          </Pressable>
          <Pressable
            disabled={!running}
            onPress={() => openMarket(item)}
            style={({ pressed }) => [
              styles.playBtn,
              {
                backgroundColor: running ? colors.primary : colors.cardElevated,
                opacity: !running ? 0.45 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Play color={running ? colors.onPrimary : colors.inkMuted} size={15} fill={running ? colors.onPrimary : 'transparent'} />
            <Text style={[styles.playBtnTxt, { color: running ? colors.onPrimary : colors.inkMuted }]}>
              {running ? 'Play' : 'Closed'}
            </Text>
          </Pressable>
        </View>
      </Card>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      {/* GPay Pill Search Header */}
      <View style={[styles.topBar, { backgroundColor: colors.canvas }]}>
        <View style={[styles.searchCapsule, { backgroundColor: colors.cardElevated }]}>
          <Search color={colors.inkMuted} size={18} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search markets or results"
            placeholderTextColor={colors.inkMuted}
            style={[styles.searchInput, { color: colors.inkPrimary }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel="Clear search">
              <X color={colors.inkMuted} size={16} />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => navigation.navigate('Notifications')}
          accessibilityLabel="Notifications"
          style={[styles.circleBtn, { backgroundColor: colors.card }]}
        >
          <Bell color={colors.inkPrimary} size={19} />
        </Pressable>

        <Pressable
          onPress={() => navigation.navigate(user ? 'ProfileTab' : 'Auth')}
          accessibilityLabel={user ? 'Open profile' : 'Sign in'}
          style={[styles.avatarTrigger, { backgroundColor: colors.primarySoft }]}
        >
          <Text style={{ color: colors.onPrimarySoft, fontWeight: '800', fontSize: 14 }}>
            {user ? user.fullName.trim().slice(0, 1).toUpperCase() || 'M' : 'IN'}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(m) => String(m.market_id)}
        renderItem={renderMarket}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentBlue} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchCapsule: {
    flex: 1,
    height: 48,
    borderRadius: 9999,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 14, height: '100%' },
  circleBtn: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarTrigger: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 16, paddingBottom: 32, paddingTop: 4 },
  listHeaderWrap: { gap: 18, marginBottom: 14 },
  noticeBanner: { padding: 14, borderRadius: 18 },
  walletHeroCard: { gap: 16 },
  walletTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brandChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandChipTxt: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  balLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  balValue: { fontSize: 34, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2 },
  balActions: { flexDirection: 'row', gap: 10 },
  heroPillBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  heroPillTxt: { fontSize: 14, fontWeight: '700' },
  spotlightHero: {
    borderRadius: 26,
    borderWidth: 1,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  spotlightTitle: { fontSize: 24, fontWeight: '800', lineHeight: 30 },
  spotlightSub: { fontSize: 13, fontWeight: '400' },
  spotlightCta: {
    marginTop: 10,
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
    minHeight: 46,
    borderRadius: 9999,
    justifyContent: 'center',
  },
  spotlightCtaTxt: { fontSize: 13, fontWeight: '800' },
  quickStrip: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  quickCol: { alignItems: 'center', gap: 8, width: 76 },
  quickCircle: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  sectionWrap: { gap: 10 },
  eyebrowTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  avatarRow: { gap: 14, paddingRight: 8 },
  avatarItem: { alignItems: 'center', gap: 6, width: 64 },
  marketAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  marketAvatarChar: { fontSize: 16, fontWeight: '800' },
  liveDot: { position: 'absolute', right: 2, bottom: 2, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  avatarLbl: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 20, fontWeight: '800' },
  catPills: { flexDirection: 'row', gap: 6 },
  catPill: { minHeight: 36, paddingHorizontal: 14, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  marketCard: { gap: 14 },
  marketTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  marketTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  dayBadgeIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  marketName: { fontSize: 16, fontWeight: '700' },
  timeText: { fontSize: 12, marginTop: 2, fontVariant: ['tabular-nums'] },
  resultStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  resultCaption: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  resultDigits: { fontSize: 18, fontWeight: '800', letterSpacing: 1.5, fontVariant: ['tabular-nums'] },
  marketActions: { flexDirection: 'row', gap: 10 },
  chartBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chartBtnTxt: { fontSize: 14, fontWeight: '700' },
  playBtn: {
    flex: 1.3,
    minHeight: 48,
    borderRadius: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  playBtnTxt: { fontSize: 14, fontWeight: '800' },
});
