import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Building2,
  ChevronRight,
  Copy,
  Crown,
  Dice2,
  Filter,
  LineChart,
  Moon,
  Play,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  Trophy,
  X,
} from 'lucide-react-native';
import { BRAND_TOKENS } from '@matka-king/shared';
import { getBaseUrl } from '../api/client';
import { AppSelectField, Card, MarketCardSkeleton, StatusBadge } from '../components/UiPrimitives';
import { useAuth, type MarketItem } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

const AVATAR_TONES = [
  { bg: '#0842A0', fg: '#D3E3FD' },
  { bg: '#0F3820', fg: '#6DD58C' },
  { bg: '#3A2C0F', fg: '#FDD663' },
  { bg: '#2C2147', fg: '#D0BCFF' },
  { bg: '#1D3648', fg: '#A8C7FA' },
  { bg: '#410E0B', fg: '#F2B8B5' },
  { bg: '#1A3A3A', fg: '#80DEEA' },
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

export function HomeScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, bootstrap, markets, refreshMarkets, refreshProfile } = useAuth();
  const brandTitle = (bootstrap?.brand.brandName || BRAND_TOKENS.brandName).toUpperCase();
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [filterCat, setFilterCat] = useState<'all' | 'open' | 'day' | 'night'>('all');
  const [showAllOpenGrid, setShowAllOpenGrid] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const logoUrl = useMemo(() => {
    const raw = bootstrap?.brand.logoUrl;
    if (!raw || logoFailed) return null;
    if (/^https?:\/\//i.test(raw)) return raw;
    return `${getBaseUrl()}${raw.startsWith('/') ? raw : `/${raw}`}`;
  }, [bootstrap?.brand.logoUrl, logoFailed]);

  const runningMarkets = useMemo(
    () => markets.filter((m) => m.status === 'running' && (m.availability.openAllowed || m.availability.closeAllowed)),
    [markets]
  );

  const query = search.trim().toLowerCase();
  const isSearching = query.length > 0;

  const matchingGames = useMemo(() => {
    if (!isSearching) return [];
    return SEARCHABLE_GAMES.filter(
      (g) => g.title.toLowerCase().includes(query) || g.sub.toLowerCase().includes(query)
    );
  }, [isSearching, query]);

  const filtered = useMemo(() => {
    return markets.filter((m) => {
      if (isSearching) {
        return (
          m.market_name.toLowerCase().includes(query) ||
          m.result.toLowerCase().includes(query) ||
          m.category.toLowerCase().includes(query) ||
          m.open_time.toLowerCase().includes(query) ||
          m.close_time.toLowerCase().includes(query)
        );
      }
      if (filterCat === 'open') {
        if (!(m.status === 'running' && (m.availability.openAllowed || m.availability.closeAllowed))) return false;
      } else if (filterCat !== 'all' && m.category !== filterCat) {
        return false;
      }
      return true;
    });
  }, [markets, filterCat, isSearching, query]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setLoadError(false);
    try {
      await Promise.all([refreshMarkets(), refreshProfile().catch(() => {})]);
    } catch {
      if (markets.length === 0) setLoadError(true);
    } finally {
      setRefreshing(false);
    }
  }, [markets.length, refreshMarkets, refreshProfile]);

  function openMarket(item: MarketItem) {
    if (!user) {
      navigation.navigate('Auth');
      return;
    }
    navigation.navigate('GamePicker', { market: item });
  }

  function handleQuickPlayFirst() {
    const first = runningMarkets[0] ?? markets[0];
    if (!first) return;
    openMarket(first);
  }

  function handleCopyAccountId() {
    Haptics.selectionAsync().catch(() => {});
    if (!user) {
      navigation.navigate('Auth');
      return;
    }
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
    Alert.alert('Account ID', `+91 ${user.mobile}${user.referralCode ? ` · Referral ${user.referralCode}` : ''}`);
  }

  function renderHeader() {
    if (isSearching) {
      return (
        <View style={styles.searchResultsHeader}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>
              Results ({filtered.length + matchingGames.length})
            </Text>
            <Pressable
              onPress={() => setSearch('')}
              hitSlop={10}
              style={[styles.clearSearchPill, { backgroundColor: colors.cardElevated }]}
            >
              <X color={colors.accentBlue} size={13} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.accentBlue }}>Clear</Text>
            </Pressable>
          </View>

          {matchingGames.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.inkMuted }}>MATCHING GAMES</Text>
              <View style={styles.matchingGamesRow}>
                {matchingGames.map((g) => (
                  <Pressable
                    key={g.key}
                    onPress={handleQuickPlayFirst}
                    style={({ pressed }) => [
                      styles.gameSearchChip,
                      {
                        backgroundColor: colors.primarySoft,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Dice2 color={colors.onPrimarySoft} size={15} />
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.onPrimarySoft }}>{g.title}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
      );
    }

    const visibleGrid = showAllOpenGrid ? runningMarkets : runningMarkets.slice(0, 7);

    return (
      <View style={styles.listHeaderWrap}>
        {bootstrap?.availability.paused && (
          <View style={[styles.noticeBanner, { backgroundColor: colors.warningSoft }]}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.warning }}>
              {bootstrap.availability.message}
            </Text>
          </View>
        )}

        {/* GPay Material 3 Hero Wallet / Onboarding Card */}
        {user ? (
          <View style={[styles.gpayBanner, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}>
            <View style={styles.walletTopRow}>
              <View style={styles.brandChip}>
                {logoUrl ? (
                  <Image
                    source={{ uri: logoUrl }}
                    onError={() => setLogoFailed(true)}
                    style={styles.brandLogoImg}
                  />
                ) : (
                  <View style={styles.fourDots}>
                    <View style={[styles.dotBrand, { backgroundColor: colors.gpayBlue }]} />
                    <View style={[styles.dotBrand, { backgroundColor: colors.gpayRed }]} />
                    <View style={[styles.dotBrand, { backgroundColor: colors.gpayYellow }]} />
                    <View style={[styles.dotBrand, { backgroundColor: colors.gpayGreen }]} />
                  </View>
                )}
                <Text style={[styles.brandChipTxt, { color: colors.inkBody }]}>{brandTitle}</Text>
                <BadgeCheck color={colors.accentBlue} size={15} />
              </View>
              <StatusBadge label={`+91 ${user.mobile}`} tone="neutral" />
            </View>

            <View>
              <Text style={[styles.balLabel, { color: colors.inkMuted }]}>Wallet balance</Text>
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
          </View>
        ) : (
          <View style={[styles.gpayBanner, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}>
            <View style={styles.guestRow}>
              <View style={{ flex: 1, gap: 6 }}>
                <View style={styles.brandChip}>
                  <View style={styles.fourDots}>
                    <View style={[styles.dotBrand, { backgroundColor: colors.gpayBlue }]} />
                    <View style={[styles.dotBrand, { backgroundColor: colors.gpayRed }]} />
                    <View style={[styles.dotBrand, { backgroundColor: colors.gpayYellow }]} />
                    <View style={[styles.dotBrand, { backgroundColor: colors.gpayGreen }]} />
                  </View>
                  <Text style={[styles.brandChipTxt, { color: colors.inkBody }]}>{brandTitle}</Text>
                </View>
                <Text style={[styles.spotlightTitle, { color: colors.inkPrimary }]}>
                  Fast play.{'\n'}Instant wallet.
                </Text>
                <Text style={[styles.spotlightSub, { color: colors.inkBody }]}>
                  Sign in with phone &amp; 4-digit MPIN
                </Text>
                <Pressable
                  onPress={() => navigation.navigate('Auth')}
                  style={[styles.spotlightCta, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.spotlightCtaTxt, { color: colors.onPrimary }]}>Sign in / Sign up</Text>
                </Pressable>
              </View>
              <View style={[styles.guestEmblem, { backgroundColor: colors.primarySoft, overflow: 'hidden' }]}>
                {logoUrl ? (
                  <Image
                    source={{ uri: logoUrl }}
                    onError={() => setLogoFailed(true)}
                    style={styles.guestLogoImg}
                  />
                ) : (
                  <Crown color={colors.onPrimarySoft} size={30} />
                )}
              </View>
            </View>
          </View>
        )}

        {/* Premium GPay 4x2 Quick Action Grid (Multi-tonal M3 Squircles) */}
        <View style={styles.quickGrid8}>
          {[
            { label: 'Add\nmoney', icon: ArrowDownLeft, bg: '#0F3820', border: '#1E5B37', fg: '#6DD58C', onPress: () => navigation.navigate(user ? 'Deposit' : 'Auth') },
            { label: 'Withdraw\nfunds', icon: ArrowUpRight, bg: '#0842A0', border: '#1B5FC7', fg: '#D3E3FD', onPress: () => navigation.navigate(user ? 'Withdraw' : 'Auth') },
            { label: 'Play\nmarket', icon: Dice2, bg: '#2C2147', border: '#4A3A73', fg: '#D0BCFF', onPress: handleQuickPlayFirst },
            { label: 'Panel\ncharts', icon: LineChart, bg: '#1D3648', border: '#2E5570', fg: '#A8C7FA', onPress: () => navigation.navigate('ChartsTab') },
            { label: 'My\nactivity', icon: ReceiptText, bg: '#1A3A3A', border: '#295C5C', fg: '#80DEEA', onPress: () => navigation.navigate('BidsTab') },
            { label: 'Bank &\nUPI', icon: Building2, bg: '#282A2C', border: '#444746', fg: '#E3E3E3', onPress: () => navigation.navigate(user ? 'BankDetails' : 'Auth') },
            { label: 'Game\nrates', icon: Trophy, bg: '#3A2C0F', border: '#614A19', fg: '#FDD663', onPress: () => navigation.navigate('WinRates') },
            { label: 'MPIN &\nsecurity', icon: ShieldCheck, bg: '#410E0B', border: '#69211C', fg: '#F2B8B5', onPress: () => navigation.navigate(user ? 'ChangeMpin' : 'Auth') },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Pressable
                key={item.label}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  item.onPress();
                }}
                style={({ pressed }) => [
                  styles.quickCell,
                  { transform: [{ scale: pressed ? 0.93 : 1 }], opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <View style={[styles.quickCircle, { backgroundColor: item.bg, borderColor: item.border }]}>
                  <Icon color={item.fg} size={23} strokeWidth={2.1} />
                </View>
                <Text style={[styles.quickLabel, { color: colors.inkPrimary }]} numberOfLines={2}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* GPay Centered Dashed UPI / Account ID Pill */}
        <Pressable
          onPress={handleCopyAccountId}
          style={[styles.upiChip, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <Text style={[styles.upiChipTxt, { color: colors.inkBody }]}>
            {user
              ? copiedId
                ? `Account ID copied · +91 ${user.mobile}`
                : `Wallet ID: +91 ${user.mobile}${user.referralCode ? ` · ${user.referralCode}` : ''}`
              : 'Sign in to activate Wallet & UPI ID'}
          </Text>
          <Copy color={colors.accentBlue} size={15} />
        </Pressable>

        {/* GPay People-Style 7+More Circular Open Markets Grid */}
        {runningMarkets.length > 0 && (
          <View style={styles.sectionWrap}>
            <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>Open Markets</Text>
            <View style={styles.avatarGrid}>
              {visibleGrid.map((m, idx) => {
                const tone = AVATAR_TONES[idx % AVATAR_TONES.length];
                const words = m.market_name.trim().split(/\s+/);
                const initials =
                  words.length >= 2
                    ? `${words[0][0]}${words[1][0]}`.toUpperCase()
                    : m.market_name.slice(0, 2).toUpperCase();
                return (
                  <Pressable key={m.market_id} onPress={() => openMarket(m)} style={styles.avatarGridItem}>
                    <View style={[styles.marketAvatar, { backgroundColor: tone.bg }]}>
                      <Text style={[styles.marketAvatarChar, { color: tone.fg }]}>{initials}</Text>
                      <View style={[styles.liveDot, { backgroundColor: colors.gpayGreen, borderColor: colors.canvas }]} />
                    </View>
                    <Text style={[styles.avatarLbl, { color: colors.inkBody }]} numberOfLines={1}>
                      {words[0]}
                    </Text>
                  </Pressable>
                );
              })}

              {runningMarkets.length > 7 && (
                <Pressable onPress={() => setShowAllOpenGrid((v) => !v)} style={styles.avatarGridItem}>
                  <View style={[styles.marketAvatar, { backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.border }]}>
                    <ChevronRight
                      color={colors.accentBlue}
                      size={22}
                      style={{ transform: [{ rotate: showAllOpenGrid ? '270deg' : '90deg' }] }}
                    />
                  </View>
                  <Text style={[styles.avatarLbl, { color: colors.inkBody }]} numberOfLines={1}>
                    {showAllOpenGrid ? 'Less' : 'More'}
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        )}

        {/* GPay Highlights / Accents Row (4 Multi-Tonal Google Accents) */}
        <View style={styles.sectionWrap}>
          <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>Explore &amp; Rewards</Text>
          <View style={styles.highlightsRow}>
            {[
              { title: 'Win Rates', bg: '#3A2C0F', border: '#614A19', accent: '#FDD663', icon: Trophy, onPress: () => navigation.navigate('WinRates') },
              { title: 'Live Results', bg: '#0842A0', border: '#1B5FC7', accent: '#D3E3FD', icon: LineChart, onPress: () => navigation.navigate('ChartsTab') },
              { title: 'Alerts', bg: '#0F3820', border: '#1E5B37', accent: '#6DD58C', icon: Bell, onPress: () => navigation.navigate('Notifications') },
              { title: 'Top Pick', bg: '#410E0B', border: '#69211C', accent: '#F2B8B5', icon: Crown, onPress: handleQuickPlayFirst },
            ].map((h) => {
              const Icon = h.icon;
              return (
                <Pressable
                  key={h.title}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    h.onPress();
                  }}
                  style={({ pressed }) => [
                    styles.highlightItem,
                    { transform: [{ scale: pressed ? 0.93 : 1 }], opacity: pressed ? 0.85 : 1 },
                  ]}
                >
                  <View style={[styles.highlightIcon, { backgroundColor: h.bg, borderColor: h.border }]}>
                    <Icon color={h.accent} size={22} strokeWidth={2.1} />
                  </View>
                  <Text style={[styles.highlightLbl, { color: colors.inkBody }]} numberOfLines={1}>
                    {h.title}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* All Markets Filter Toolbar with GPay Dropdown */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>All Markets</Text>
          <View style={{ minWidth: 148, maxWidth: '58%' }}>
            <AppSelectField
              compact
              title="Filter Markets"
              value={filterCat}
              leadingIcon={<Filter color={colors.accentBlue} size={14} />}
              options={[
                { value: 'all', label: `All (${markets.length})`, subtitle: 'Every Day & Night market' },
                { value: 'open', label: `Open Now (${runningMarkets.length})`, subtitle: 'Currently accepting bids' },
                { value: 'day', label: 'Day Markets', subtitle: 'Morning & afternoon sessions' },
                { value: 'night', label: 'Night Markets', subtitle: 'Evening & night sessions' },
              ]}
              onSelect={(v) => setFilterCat(v as 'all' | 'open' | 'day' | 'night')}
            />
          </View>
        </View>
      </View>
    );
  }

  function renderFooter() {
    return (
      <View style={styles.footerTools}>
        <Text style={[styles.sectionTitle, { color: colors.inkPrimary }]}>Manage your money</Text>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {[
            {
              title: 'See transaction history',
              sub: 'Conversational deposit & withdrawal feed',
              icon: ReceiptText,
              onPress: () => navigation.navigate('WalletTab'),
            },
            {
              title: 'Check game win rates',
              sub: 'Official multipliers from 10 ka 95 up to Full Sangam',
              icon: Trophy,
              onPress: () => navigation.navigate('WinRates'),
            },
            {
              title: 'Check bank & UPI destinations',
              sub: 'Manage encrypted payout accounts',
              icon: Building2,
              onPress: () => navigation.navigate(user ? 'BankDetails' : 'Auth'),
            },
          ].map((row, idx) => {
            const Icon = row.icon;
            return (
              <Pressable
                key={row.title}
                onPress={row.onPress}
                style={({ pressed }) => [
                  styles.footerRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
                  pressed && { backgroundColor: colors.cardElevated },
                ]}
              >
                <View style={[styles.dayBadgeIcon, { backgroundColor: colors.primarySoft }]}>
                  <Icon color={colors.onPrimarySoft} size={18} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.inkPrimary }}>{row.title}</Text>
                  <Text style={{ fontSize: 12, color: colors.inkMuted }}>{row.sub}</Text>
                </View>
                <ChevronRight color={colors.inkMuted} size={18} />
              </Pressable>
            );
          })}
        </Card>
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
                <Sun color={colors.warning} size={17} />
              ) : (
                <Moon color={colors.accentBlue} size={17} />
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
          <StatusBadge label={running ? 'OPEN' : 'CLOSED'} tone={running ? 'success' : 'neutral'} />
        </View>

        <View style={[styles.resultStrip, { backgroundColor: colors.cardElevated }]}>
          <Text style={[styles.resultCaption, { color: colors.inkMuted }]}>LIVE RESULT</Text>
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
            <Play
              color={running ? colors.onPrimary : colors.inkMuted}
              size={15}
              fill={running ? colors.onPrimary : 'transparent'}
            />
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
        <View
          style={[
            styles.searchCapsule,
            {
              backgroundColor: colors.card,
              borderColor: searchFocused ? colors.accentBlue : colors.borderSubtle,
              borderWidth: searchFocused ? 1.5 : 1,
            },
          ]}
        >
          <Search color={searchFocused ? colors.accentBlue : colors.inkMuted} size={18} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Search markets and games"
            placeholderTextColor={colors.inkMuted}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            style={[styles.searchInput, { color: colors.inkPrimary }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={12} accessibilityLabel="Clear search">
              <X color={colors.inkMuted} size={17} />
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
          <Text style={{ color: colors.onPrimarySoft, fontWeight: '800', fontSize: 13 }}>
            {user ? user.fullName.trim().slice(0, 1).toUpperCase() || 'M' : 'MK'}
          </Text>
        </Pressable>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(m) => String(m.market_id)}
        renderItem={renderMarket}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={isSearching ? undefined : renderFooter}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        ListEmptyComponent={
          loadError ? (
            <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
              <Text style={{ fontWeight: '700', fontSize: 15, color: colors.inkPrimary }}>
                Couldn&apos;t load markets
              </Text>
              <Text style={{ fontSize: 12, color: colors.inkMuted, textAlign: 'center' }}>
                Check your internet connection and tap retry.
              </Text>
              <Pressable
                onPress={onRefresh}
                style={({ pressed }) => [
                  styles.retryBtn,
                  { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <RefreshCw color={colors.onPrimary} size={15} />
                <Text style={{ color: colors.onPrimary, fontWeight: '700', fontSize: 13 }}>Retry</Text>
              </Pressable>
            </Card>
          ) : markets.length === 0 ? (
            <View style={{ gap: 12 }}>
              <MarketCardSkeleton />
              <MarketCardSkeleton />
              <MarketCardSkeleton />
            </View>
          ) : matchingGames.length > 0 ? undefined : (
            <Card style={{ alignItems: 'center', gap: 6 }}>
              <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>No matching markets</Text>
              <Text style={{ fontSize: 12, color: colors.inkMuted }}>Try clearing search or changing the filter.</Text>
            </Card>
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            progressBackgroundColor={colors.card}
            colors={[colors.gpayBlue, colors.gpayGreen, colors.gpayYellow, colors.gpayRed]}
            tintColor={colors.accentBlue}
          />
        }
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
  circleBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  avatarTrigger: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingHorizontal: 16, paddingBottom: 32, paddingTop: 4 },
  listHeaderWrap: { gap: 20, marginBottom: 14 },
  searchResultsHeader: { gap: 12, marginBottom: 14 },
  clearSearchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 9999,
  },
  matchingGamesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  gameSearchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 9999,
  },
  noticeBanner: { padding: 14, borderRadius: 16 },
  gpayBanner: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 16,
  },
  walletTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  guestRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  guestEmblem: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  brandChip: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandLogoImg: { width: 22, height: 22, borderRadius: 6 },
  guestLogoImg: { width: 64, height: 64, borderRadius: 32 },
  fourDots: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  dotBrand: { width: 6, height: 6, borderRadius: 3 },
  brandChipTxt: { fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  balLabel: { fontSize: 13, fontWeight: '500' },
  balValue: { fontSize: 36, fontWeight: '700', fontVariant: ['tabular-nums'], marginTop: 2 },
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
  spotlightTitle: { fontSize: 22, fontWeight: '700', lineHeight: 28 },
  spotlightSub: { fontSize: 13 },
  spotlightCta: {
    marginTop: 8,
    alignSelf: 'flex-start',
    paddingHorizontal: 20,
    minHeight: 48,
    borderRadius: 9999,
    justifyContent: 'center',
  },
  spotlightCtaTxt: { fontSize: 14, fontWeight: '700' },
  quickGrid8: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 16,
  },
  quickCell: { width: '25%', alignItems: 'center', gap: 7 },
  quickCircle: {
    width: 56,
    height: 56,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 11, fontWeight: '600', textAlign: 'center', lineHeight: 14, paddingHorizontal: 2 },
  retryBtn: {
    marginTop: 4,
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  upiChip: {
    alignSelf: 'center',
    minHeight: 40,
    borderRadius: 9999,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  upiChipTxt: { fontSize: 12, fontWeight: '600' },
  sectionWrap: { gap: 12 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  avatarGridItem: { width: '25%', alignItems: 'center', gap: 6 },
  marketAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  marketAvatarChar: { fontSize: 17, fontWeight: '800' },
  liveDot: { position: 'absolute', right: 1, bottom: 1, width: 13, height: 13, borderRadius: 6.5, borderWidth: 2 },
  avatarLbl: { fontSize: 12, fontWeight: '600', textAlign: 'center', paddingHorizontal: 4 },
  highlightsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  highlightItem: { flex: 1, alignItems: 'center', gap: 8 },
  highlightIcon: {
    width: 56,
    height: 56,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightLbl: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  sectionTitle: { fontSize: 20, fontWeight: '700' },
  marketCard: { gap: 14 },
  marketTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  marketTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  dayBadgeIcon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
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
  footerTools: { marginTop: 22, gap: 12 },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
});
