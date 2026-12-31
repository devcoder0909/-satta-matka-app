import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  ReceiptText,
  Store,
} from 'lucide-react-native';
import { mobileFetch } from '../api/client';
import { AppButton, AppSelectField, Card, StatusBadge } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

interface TxnRow {
  txn_id: number;
  req_code: string;
  type: 'DEPOSIT' | 'WITHDRAW';
  method: string;
  amount: string;
  utr_number: string | null;
  destination_masked: string | null;
  admin_note: string | null;
  status: string;
  created_at: string;
}

interface BidRow {
  bid_id: string;
  market_name: string;
  session: string;
  game_type: string;
  digit: string;
  amount: string;
  status: string;
  bid_date: string;
}

export function WalletScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, accessToken, refreshProfile } = useAuth();
  const [filter, setFilter] = useState<'ALL' | 'DEPOSIT' | 'WITHDRAW'>('ALL');
  const [txns, setTxns] = useState<TxnRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    const res = await mobileFetch<{ data: TxnRow[] }>(`/api/v1/player/transactions?type=${filter}`, {
      token: accessToken,
    });
    setTxns(res.data);
  }, [accessToken, filter]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      if (accessToken) {
        load().catch(() => {});
      }
    });
    return unsub;
  }, [navigation, accessToken, load]);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([load().catch(() => {}), refreshProfile().catch(() => {})]);
    setRefreshing(false);
  }

  if (!user) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas, justifyContent: 'center', padding: 24 }]}>
        <Card style={{ gap: 14, alignItems: 'center' }}>
          <Text style={[styles.title, { color: colors.inkPrimary }]}>Sign in to view Money</Text>
          <Text style={{ fontSize: 13, color: colors.inkMuted, textAlign: 'center' }}>
            Manage deposits, withdrawals, bank accounts, and conversational transaction history.
          </Text>
          <AppButton title="Log in / Sign up" onPress={() => navigation.navigate('Auth')} style={{ width: '100%' }} />
        </Card>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.topHeader, { backgroundColor: colors.canvas }]}>
        <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>Money</Text>
        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.accentBlue, fontVariant: ['tabular-nums'] }}>
          ₹{user.walletBalance}
        </Text>
      </View>

      <View style={[styles.filterRow, { paddingHorizontal: 16, paddingBottom: 8 }]}>
        {(['ALL', 'DEPOSIT', 'WITHDRAW'] as const).map((f) => (
          <Pressable
            key={f}
            onPress={() => setFilter(f)}
            style={[
              styles.filterPill,
              {
                backgroundColor: filter === f ? colors.primarySoft : colors.card,
                borderColor: filter === f ? colors.primaryBorder : colors.borderSubtle,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '700',
                color: filter === f ? colors.onPrimarySoft : colors.inkMuted,
              }}
            >
              {f === 'ALL' ? 'All Activity' : f === 'DEPOSIT' ? 'Added' : 'Withdrawn'}
            </Text>
          </Pressable>
        ))}
      </View>

      <FlatList
        data={txns}
        keyExtractor={(t) => String(t.txn_id)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentBlue} />}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        renderItem={({ item }) => {
          const isDeposit = item.type === 'DEPOSIT';
          const isSuccess = item.status === 'SUCCESS' || item.status === 'PAID';
          const isFailed = item.status === 'REJECTED' || item.status === 'FAILED';
          const StatusIcon = isSuccess ? CheckCircle2 : isFailed ? AlertCircle : Clock;
          const statusColor = isSuccess ? colors.success : isFailed ? colors.danger : colors.warning;

          return (
            <View style={{ alignItems: isDeposit ? 'flex-end' : 'flex-start' }}>
              <View
                style={[
                  styles.chatBubble,
                  isDeposit
                    ? {
                        backgroundColor: colors.bubbleSent,
                        borderBottomRightRadius: 4,
                      }
                    : {
                        backgroundColor: colors.card,
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderBottomLeftRadius: 4,
                      },
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: isDeposit ? colors.bubbleSentText : colors.inkBody }}>
                  {isDeposit ? 'You added' : `Withdrawal (${item.method})`}
                </Text>
                <Text style={[styles.bubbleAmount, { color: colors.inkPrimary }]}>₹{item.amount}</Text>

                <View style={styles.bubbleStatusRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                    <StatusIcon color={statusColor} size={15} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: statusColor }}>
                      {item.status} · {item.req_code}
                    </Text>
                  </View>
                  <ChevronRight color={isDeposit ? colors.bubbleSentText : colors.inkMuted} size={16} />
                </View>

                <Text style={{ fontSize: 11, color: isDeposit ? colors.bubbleSentText : colors.inkMuted }}>
                  {item.utr_number ? `UTR ${item.utr_number}` : item.destination_masked || item.created_at}
                </Text>
                {item.admin_note ? (
                  <Text style={{ fontSize: 11, color: isDeposit ? colors.bubbleSentText : colors.inkMuted }}>
                    Note: {item.admin_note}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <Card style={{ alignItems: 'center', gap: 8, marginTop: 18 }}>
            <Text style={{ fontWeight: '700', fontSize: 15, color: colors.inkPrimary }}>No payment activity yet</Text>
            <Text style={{ fontSize: 12, color: colors.inkMuted, textAlign: 'center' }}>
              Tap Add Money below to start a fast UPI transfer.
            </Text>
          </Card>
        }
      />

      {/* Sticky GPay Chat Action Footer */}
      <View style={[styles.stickyFooter, { backgroundColor: colors.card, borderTopColor: colors.borderSubtle }]}>
        <AppButton
          title="Add Money"
          variant="primary"
          icon={<ArrowDownLeft color={colors.onPrimary} size={18} />}
          onPress={() => navigation.navigate('Deposit')}
          style={{ flex: 1 }}
        />
        <AppButton
          title="Withdraw"
          variant="outline"
          icon={<ArrowUpRight color={colors.inkPrimary} size={18} />}
          onPress={() => navigation.navigate('Withdraw')}
          style={{ flex: 1 }}
        />
      </View>
    </SafeAreaView>
  );
}

export function BidsScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, accessToken, markets } = useAuth();
  const [status, setStatus] = useState<'ALL' | 'PENDING' | 'WON' | 'LOST'>('ALL');
  const [marketFilter, setMarketFilter] = useState('ALL');
  const [bids, setBids] = useState<BidRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    const res = await mobileFetch<{ data: BidRow[] }>(`/api/v1/player/bids?status=${status}`, { token: accessToken });
    setBids(res.data);
  }, [accessToken, status]);

  const filteredBids = useMemo(() => {
    if (marketFilter === 'ALL') return bids;
    return bids.filter((b) => b.market_name.toUpperCase() === marketFilter.toUpperCase());
  }, [bids, marketFilter]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      if (accessToken) {
        load().catch(() => {});
      }
    });
    return unsub;
  }, [navigation, accessToken, load]);

  async function onRefresh() {
    setRefreshing(true);
    await load().catch(() => {});
    setRefreshing(false);
  }

  if (!user) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas, justifyContent: 'center', padding: 24 }]}>
        <Card style={{ gap: 14, alignItems: 'center' }}>
          <ReceiptText color={colors.accentBlue} size={36} />
          <Text style={[styles.title, { color: colors.inkPrimary }]}>Sign in to view Activity</Text>
          <AppButton title="Log in / Sign up" onPress={() => navigation.navigate('Auth')} style={{ width: '100%' }} />
        </Card>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.topHeader, { backgroundColor: colors.canvas }]}>
        <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>Activity &amp; Bids</Text>
      </View>

      <View style={styles.bidsToolbar}>
        <AppSelectField
          compact
          title="Filter by Market"
          value={marketFilter}
          leadingIcon={<Store color={colors.accentBlue} size={15} />}
          options={[
            { value: 'ALL', label: 'All Markets', subtitle: 'Show entries across every market' },
            ...markets.map((m) => ({
              value: m.market_name,
              label: m.market_name,
              subtitle: `${m.open_time} – ${m.close_time} IST`,
            })),
          ]}
          onSelect={setMarketFilter}
        />

        <View style={styles.filterRow}>
          {(['ALL', 'PENDING', 'WON', 'LOST'] as const).map((st) => (
            <Pressable
              key={st}
              onPress={() => setStatus(st)}
              style={[
                styles.filterPill,
                {
                  backgroundColor: status === st ? colors.primarySoft : colors.card,
                  borderColor: status === st ? colors.primaryBorder : colors.borderSubtle,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: status === st ? colors.onPrimarySoft : colors.inkMuted }}>
                {st}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={filteredBids}
        keyExtractor={(b) => b.bid_id}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentBlue} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => (
          <Card style={{ gap: 8 }}>
            <View style={styles.rowBetween}>
              <Text style={{ fontWeight: '700', fontSize: 15, color: colors.inkPrimary }}>
                {item.market_name} · {item.session}
              </Text>
              <StatusBadge
                label={item.status}
                tone={item.status === 'Won' ? 'success' : item.status === 'Lost' ? 'danger' : 'warning'}
              />
            </View>
            <View style={styles.rowBetween}>
              <Text style={{ fontSize: 13, color: colors.inkMuted }}>
                {item.game_type} · Digit <Text style={{ fontWeight: '800', color: colors.accentBlue }}>{item.digit}</Text>
              </Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.inkPrimary, fontVariant: ['tabular-nums'] }}>
                ₹{item.amount}
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: colors.inkMuted }}>{item.bid_date}</Text>
          </Card>
        )}
        ListEmptyComponent={
          <Text style={{ textAlign: 'center', color: colors.inkMuted, marginTop: 28 }}>No bids found.</Text>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topHeader: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: { fontSize: 22, fontWeight: '700' },
  title: { fontSize: 18, fontWeight: '800' },
  listContent: { padding: 16, paddingBottom: 24 },
  bidsToolbar: { paddingHorizontal: 16, paddingBottom: 8, gap: 10 },
  filterRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  filterPill: { minHeight: 38, paddingHorizontal: 16, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chatBubble: {
    width: '84%',
    borderRadius: 20,
    padding: 16,
    gap: 6,
  },
  bubbleAmount: { fontSize: 28, fontWeight: '500', fontVariant: ['tabular-nums'] },
  bubbleStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  stickyFooter: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    gap: 10,
  },
});
