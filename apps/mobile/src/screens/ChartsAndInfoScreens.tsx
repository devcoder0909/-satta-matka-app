import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Bell, Trophy } from 'lucide-react-native';
import { DEFAULT_GAME_RATES } from '@matka-king/shared';
import { Card, StatusBadge } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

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
  headerBar: { height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerBarTitle: { fontSize: 18, fontWeight: '800' },
  listContent: { padding: 16, paddingBottom: 28 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  iconBox: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
});
