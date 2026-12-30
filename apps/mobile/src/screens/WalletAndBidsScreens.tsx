import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowDownLeft, ArrowUpRight, ReceiptText } from 'lucide-react-native';
import { mobileFetch } from '../api/client';
import { AppButton, Card, StatusBadge } from '../components/UiPrimitives';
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

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([load().catch(() => {}), refreshProfile().catch(() => {})]);
    setRefreshing(false);
  }

  if (!user) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas, justifyContent: 'center', padding: 24 }]}>
        <Card style={{ gap: 14, alignItems: 'center' }}>
          <Text style={[styles.title, { color: colors.inkPrimary }]}>Sign in to view Wallet</Text>
          <Text style={{ fontSize: 13, color: colors.inkMuted, textAlign: 'center' }}>
            Manage deposits, withdrawals, bank accounts, and transaction history.
          </Text>
          <AppButton title="Log in / Sign up" onPress={() => navigation.navigate('Auth')} style={{ width: '100%' }} />
        </Card>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.topHeader, { backgroundColor: colors.canvas }]}>
        <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>Money &amp; History</Text>
      </View>

      <FlatList
        data={txns}
        keyExtractor={(t) => String(t.txn_id)}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentBlue} />}
        ListHeaderComponent={
          <View style={{ gap: 16, marginBottom: 12 }}>
            <View style={[styles.moneyCard, { backgroundColor: '#192338', borderColor: '#263554' }]}>
              <View>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.inkBody }}>Available balance</Text>
                <Text style={[styles.balHero, { color: colors.inkPrimary }]}>₹{user.walletBalance}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <AppButton
                  title="Add Money"
                  variant="primary"
                  icon={<ArrowDownLeft color={colors.onPrimary} size={18} />}
                  onPress={() => navigation.navigate('Deposit')}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Withdraw"
                  variant="tonal"
                  icon={<ArrowUpRight color={colors.onPrimarySoft} size={18} />}
                  onPress={() => navigation.navigate('Withdraw')}
                  style={{ flex: 1 }}
                />
              </View>
            </View>

            <View style={styles.rowBetween}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: colors.inkPrimary }}>Transaction history</Text>
            </View>

            <View style={styles.filterRow}>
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
                    {f === 'ALL' ? 'All History' : f === 'DEPOSIT' ? 'Deposits' : 'Withdrawals'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        }
        renderItem={({ item, index }) => {
          const isDeposit = item.type === 'DEPOSIT';
          const isFirst = index === 0;
          const isLast = index === txns.length - 1;
          const tone =
            item.status === 'SUCCESS' || item.status === 'PAID'
              ? 'success'
              : item.status === 'REJECTED' || item.status === 'FAILED'
              ? 'danger'
              : 'warning';
          return (
            <View
              style={[
                styles.groupedTxnRow,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.borderSubtle,
                  borderTopLeftRadius: isFirst ? 22 : 0,
                  borderTopRightRadius: isFirst ? 22 : 0,
                  borderBottomLeftRadius: isLast ? 22 : 0,
                  borderBottomRightRadius: isLast ? 22 : 0,
                  borderTopWidth: isFirst ? 1 : 0,
                  borderBottomWidth: 1,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <View
                    style={[
                      styles.txnCircle,
                      { backgroundColor: isDeposit ? colors.successSoft : colors.primarySoft },
                    ]}
                  >
                    {isDeposit ? (
                      <ArrowDownLeft color={colors.success} size={18} />
                    ) : (
                      <ArrowUpRight color={colors.onPrimarySoft} size={18} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: '700', fontSize: 14, color: colors.inkPrimary }}>
                      {isDeposit ? 'Wallet Deposit' : 'Withdrawal'}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.inkMuted }} numberOfLines={1}>
                      {item.req_code} · {item.utr_number ? `UTR ${item.utr_number}` : item.destination_masked || item.method}
                    </Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: '800',
                      color: isDeposit ? colors.success : colors.inkPrimary,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {isDeposit ? '+' : '-'}₹{item.amount}
                  </Text>
                  <StatusBadge label={item.status} tone={tone} />
                </View>
              </View>
              {item.admin_note ? <Text style={{ fontSize: 11, color: colors.inkMuted }}>Note: {item.admin_note}</Text> : null}
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={{ textAlign: 'center', color: colors.inkMuted, marginTop: 28 }}>No transactions yet.</Text>
        }
      />
    </SafeAreaView>
  );
}

export function BidsScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, accessToken } = useAuth();
  const [status, setStatus] = useState<'ALL' | 'PENDING' | 'WON' | 'LOST'>('ALL');
  const [bids, setBids] = useState<BidRow[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!accessToken) return;
    const res = await mobileFetch<{ data: BidRow[] }>(`/api/v1/player/bids?status=${status}`, { token: accessToken });
    setBids(res.data);
  }, [accessToken, status]);

  useEffect(() => {
    load().catch(() => {});
  }, [load]);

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

      <View style={[styles.filterRow, { paddingHorizontal: 16, paddingBottom: 8 }]}>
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

      <FlatList
        data={bids}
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
  topHeader: { height: 56, paddingHorizontal: 16, justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  title: { fontSize: 18, fontWeight: '800' },
  listContent: { padding: 16, paddingBottom: 28 },
  moneyCard: { borderRadius: 28, borderWidth: 1, padding: 20, gap: 16 },
  balHero: { fontSize: 36, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 2 },
  filterRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  filterPill: { minHeight: 38, paddingHorizontal: 16, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  groupedTxnRow: { borderLeftWidth: 1, borderRightWidth: 1, paddingHorizontal: 16, paddingVertical: 14, gap: 6 },
  txnCircle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
