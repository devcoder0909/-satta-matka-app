import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Bell, ChevronRight, LineChart, Trophy } from 'lucide-react-native';
import { DEFAULT_GAME_RATES } from '@matka-king/shared';
import { mobileFetch } from '../api/client';
import { AppButton, AppSelectField, Card, ChartTableSkeleton, StatusBadge } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

interface ChartWeek {
  weekStart: string;
  weekEnd: string;
  days: Array<{ open: string; jodi: string; close: string; red: boolean }>;
}

export function ChartsScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { markets } = useAuth();

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.topHeader, { backgroundColor: colors.canvas }]}>
        <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>Panel &amp; Jodi Charts</Text>
      </View>

      <FlatList
        data={markets}
        keyExtractor={(m) => String(m.market_id)}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }) => (
          <Pressable onPress={() => navigation.navigate('ChartDetail', { marketName: item.market_name })}>
            <Card style={styles.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                  <LineChart color={colors.onPrimarySoft} size={20} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={{ fontWeight: '700', fontSize: 15, color: colors.inkPrimary }} numberOfLines={1}>
                    {item.market_name}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.inkMuted }} numberOfLines={1}>
                    {item.open_time} – {item.close_time} IST
                  </Text>
                </View>
              </View>
              <ChevronRight color={colors.inkMuted} size={20} />
            </Card>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

export function ChartDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  const initialMarket = route.params.marketName as string;
  const { colors } = useAppTheme();
  const { markets } = useAuth();
  const [selectedMarket, setSelectedMarket] = useState(initialMarket);
  const [mode, setMode] = useState<'PANEL' | 'JODI'>('PANEL');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [weeks, setWeeks] = useState<ChartWeek[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    mobileFetch<{ weeks: ChartWeek[]; pages: number }>(
      `/api/v1/public/charts/${encodeURIComponent(selectedMarket)}?page=${page}&limit=16`
    )
      .then((res) => {
        setWeeks(res.weeks);
        setPages(res.pages);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedMarket, page]);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.headerBar, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <Text style={[styles.headerBarTitle, { color: colors.inkPrimary, flex: 1 }]} numberOfLines={1}>
          {selectedMarket}
        </Text>
        <View style={{ flexDirection: 'row', gap: 6, flexShrink: 0 }}>
          {(['PANEL', 'JODI'] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => setMode(m)}
              style={[
                styles.modeBtn,
                {
                  backgroundColor: mode === m ? colors.primarySoft : colors.card,
                  borderColor: mode === m ? colors.primaryBorder : colors.borderSubtle,
                },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: mode === m ? colors.onPrimarySoft : colors.inkBody }}>
                {m}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {markets.length > 1 && (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <AppSelectField
            compact
            title="Switch Market Chart"
            value={selectedMarket}
            leadingIcon={<LineChart color={colors.accentBlue} size={15} />}
            options={markets.map((m) => ({
              value: m.market_name,
              label: m.market_name,
              subtitle: `${m.open_time} – ${m.close_time} IST`,
            }))}
            onSelect={(val) => {
              setSelectedMarket(val);
              setPage(1);
            }}
          />
        </View>
      )}

      {loading ? (
        <ScrollView contentContainerStyle={styles.listContent}>
          <ChartTableSkeleton rows={8} />
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.listContent}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSubtle }}>
              <View style={[styles.chartRow, { backgroundColor: colors.primarySoft }]}>
                <Text style={[styles.dateCol, { color: colors.onPrimarySoft }]}>WEEK</Text>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <Text key={d} style={[styles.dayCol, { color: colors.onPrimarySoft }]}>
                    {d}
                  </Text>
                ))}
              </View>
              {weeks.map((w) => (
                <View
                  key={w.weekStart}
                  style={[styles.chartRow, { backgroundColor: colors.card, borderBottomColor: colors.borderSubtle, borderBottomWidth: 1 }]}
                >
                  <View style={styles.dateCol}>
                    <Text style={{ fontSize: 10, fontWeight: '600', color: colors.inkMuted, fontVariant: ['tabular-nums'] }}>
                      {w.weekStart}
                    </Text>
                    <Text style={{ fontSize: 10, fontWeight: '600', color: colors.inkMuted, fontVariant: ['tabular-nums'] }}>
                      {w.weekEnd}
                    </Text>
                  </View>
                  {w.days.map((d, idx) => (
                    <View key={idx} style={styles.dayCol}>
                      {mode === 'PANEL' && (
                        <Text style={{ fontSize: 9, color: d.red ? colors.danger : colors.inkMuted, fontVariant: ['tabular-nums'] }}>
                          {d.open}
                        </Text>
                      )}
                      <Text
                        style={{
                          fontSize: 15,
                          fontWeight: '800',
                          color: d.red ? colors.danger : colors.inkPrimary,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        {d.jodi}
                      </Text>
                      {mode === 'PANEL' && (
                        <Text style={{ fontSize: 9, color: d.red ? colors.danger : colors.inkMuted, fontVariant: ['tabular-nums'] }}>
                          {d.close}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16, gap: 10 }}>
            <AppButton title="Newer" variant="outline" disabled={page <= 1} onPress={() => setPage((p) => p - 1)} style={{ flex: 1 }} />
            <AppButton
              title={`Older (${page}/${pages})`}
              variant="outline"
              disabled={page >= pages}
              onPress={() => setPage((p) => p + 1)}
              style={{ flex: 1 }}
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

export function WinRatesScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { bootstrap } = useAuth();
  const rates = bootstrap?.rates ?? DEFAULT_GAME_RATES;
  const rows = [
    ['Single Digit', rates.sd],
    ['Jodi Digit', rates.jd],
    ['Red Bracket', rates.rb],
    ['Single Pana', rates.sp],
    ['Double Pana', rates.dp],
    ['Triple Pana', rates.tp],
    ['Half Sangam', rates.hs],
    ['Full Sangam', rates.fs],
  ];

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.headerBar, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <Text style={[styles.headerBarTitle, { color: colors.inkPrimary }]}>Game Win Rates</Text>
      </View>
      <ScrollView contentContainerStyle={styles.listContent}>
        <View style={{ gap: 10 }}>
          {rows.map(([name, val]) => (
            <Card key={name} style={styles.rowBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
                  <Trophy color={colors.onPrimarySoft} size={18} />
                </View>
                <Text style={{ fontWeight: '700', fontSize: 15, color: colors.inkPrimary }} numberOfLines={1}>
                  {name}
                </Text>
              </View>
              <StatusBadge label={val} tone="success" />
            </Card>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function NotificationsScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { bootstrap } = useAuth();

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.headerBar, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <Text style={[styles.headerBarTitle, { color: colors.inkPrimary }]}>Announcements &amp; Alerts</Text>
      </View>
      <ScrollView contentContainerStyle={styles.listContent}>
        <View style={{ gap: 12 }}>
          {(bootstrap?.announcements ?? []).map((a) => (
            <Card key={a.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Bell color={colors.accentBlue} size={16} />
                <Text style={{ fontWeight: '800', fontSize: 15, color: colors.inkPrimary }}>{a.title}</Text>
              </View>
              <Text style={{ fontSize: 13, color: colors.inkMuted }}>{a.message}</Text>
            </Card>
          ))}
          {(bootstrap?.announcements ?? []).length === 0 && (
            <Card>
              <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>Welcome to Matka King</Text>
              <Text style={{ fontSize: 13, color: colors.inkMuted, marginTop: 4 }}>
                Result declarations and wallet updates appear here.
              </Text>
            </Card>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topHeader: { height: 56, paddingHorizontal: 16, justifyContent: 'center' },
  headerBar: { height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '800' },
  headerBarTitle: { fontSize: 18, fontWeight: '800' },
  listContent: { padding: 16, paddingBottom: 28 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  iconBox: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  modeBtn: { minHeight: 36, paddingHorizontal: 14, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  chartRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4 },
  dateCol: { width: 84, paddingHorizontal: 4, textAlign: 'center', fontWeight: '700', fontSize: 11 },
  dayCol: { width: 54, alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontWeight: '700', fontSize: 12 },
});
