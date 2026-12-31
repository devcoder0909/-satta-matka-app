import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import { Check, Crown, Delete, Fingerprint, LogOut } from 'lucide-react-native';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

export function QuickUnlockScreen() {
  const { colors } = useAppTheme();
  const { user, unlockWithPin, unlockBiometric, logout } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tryBiometric = async () => {
    try {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!hasHw || !enrolled) return;
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock Matka King',
        fallbackLabel: 'Use 4-Digit MPIN',
      });
      if (res.success) {
        unlockBiometric();
      }
    } catch {
      // Ignore if biometric prompt cancelled
    }
  };

  useEffect(() => {
    tryBiometric();
  }, []);

  async function submitPin(nextPin: string) {
    setBusy(true);
    setError(null);
    try {
      await unlockWithPin(nextPin);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Incorrect MPIN');
      setPin('');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  function pressDigit(d: string) {
    if (busy || pin.length >= 4) return;
    Haptics.selectionAsync().catch(() => {});
    const next = pin + d;
    setPin(next);
    if (next.length === 4) submitPin(next);
  }

  function pressBack() {
    if (busy || pin.length === 0) return;
    setPin((p) => p.slice(0, -1));
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.topStrip, { borderBottomColor: colors.borderSubtle }]}>
        <View style={styles.brandRow}>
          <BrandLogo size={24} radius={7} iconSize={14} />
          <Text style={[styles.brandTxt, { color: colors.inkPrimary }]}>MATKA KING</Text>
        </View>
        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.inkMuted }}>
          +91 {user?.mobile}
        </Text>
      </View>

      <View style={styles.top}>
        <Text style={[styles.title, { color: colors.inkPrimary }]}>ENTER 4-DIGIT MPIN</Text>
        <Text style={[styles.sub, { color: colors.inkMuted }]}>{user?.fullName || 'Secured Account'}</Text>

        {/* GPay Underscore / Dot PIN Slots */}
        <View style={styles.dotsRow}>
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <View key={idx} style={styles.pinSlot}>
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor: filled ? colors.accentBlue : 'transparent',
                    },
                  ]}
                />
                <View
                  style={[
                    styles.underscore,
                    { backgroundColor: filled ? colors.accentBlue : colors.border },
                  ]}
                />
              </View>
            );
          })}
        </View>
        {error && <Text style={[styles.err, { color: colors.danger }]}>{error}</Text>}
      </View>

      <View style={[styles.padSheet, { backgroundColor: colors.card, borderTopColor: colors.borderSubtle }]}>
        <View style={styles.keypad}>
          {[
            ['1', '2', '3'],
            ['4', '5', '6'],
            ['7', '8', '9'],
          ].map((row, ri) => (
            <View key={ri} style={styles.keyRow}>
              {row.map((d) => (
                <Pressable
                  key={d}
                  onPress={() => pressDigit(d)}
                  style={({ pressed }) => [
                    styles.keyBtn,
                    { backgroundColor: pressed ? colors.cardElevated : 'transparent' },
                  ]}
                >
                  <Text style={[styles.keyTxt, { color: colors.inkPrimary }]}>{d}</Text>
                </Pressable>
              ))}
            </View>
          ))}

          <View style={styles.keyRow}>
            <Pressable
              onPress={tryBiometric}
              accessibilityLabel="Unlock with biometrics"
              style={({ pressed }) => [
                styles.keyBtn,
                { backgroundColor: pressed ? colors.primarySoft : colors.cardElevated },
              ]}
            >
              <Fingerprint color={colors.accentBlue} size={26} />
            </Pressable>
            <Pressable
              onPress={() => pressDigit('0')}
              style={({ pressed }) => [
                styles.keyBtn,
                { backgroundColor: pressed ? colors.cardElevated : 'transparent' },
              ]}
            >
              <Text style={[styles.keyTxt, { color: colors.inkPrimary }]}>0</Text>
            </Pressable>
            {pin.length === 4 ? (
              <Pressable
                onPress={() => submitPin(pin)}
                accessibilityLabel="Submit MPIN"
                style={({ pressed }) => [
                  styles.keyBtn,
                  { backgroundColor: colors.vividBlue, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Check color="#FFFFFF" size={24} strokeWidth={3} />
              </Pressable>
            ) : (
              <Pressable
                onPress={pressBack}
                accessibilityLabel="Delete digit"
                style={({ pressed }) => [
                  styles.keyBtn,
                  { backgroundColor: pressed ? colors.cardElevated : 'transparent' },
                ]}
              >
                <Delete color={colors.inkBody} size={24} />
              </Pressable>
            )}
          </View>
        </View>

        <Pressable onPress={logout} style={styles.switchBtn}>
          <LogOut color={colors.accentBlue} size={16} />
          <Text style={[styles.switchTxt, { color: colors.accentBlue }]}>Switch Account</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, justifyContent: 'space-between' },
  topStrip: {
    height: 54,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandTxt: { fontSize: 13, fontWeight: '800', letterSpacing: 0.6 },
  top: { alignItems: 'center', paddingHorizontal: 24, gap: 6 },
  title: { fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  sub: { fontSize: 13 },
  dotsRow: { flexDirection: 'row', gap: 22, marginTop: 28 },
  pinSlot: { width: 32, alignItems: 'center', gap: 10 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  underscore: { width: 30, height: 2, borderRadius: 1 },
  err: { fontSize: 13, fontWeight: '700', marginTop: 12 },
  padSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingTop: 18,
    paddingBottom: 14,
    paddingHorizontal: 20,
    gap: 10,
  },
  keypad: { gap: 8, maxWidth: 320, width: '100%', alignSelf: 'center' },
  keyRow: { flexDirection: 'row', gap: 16, justifyContent: 'space-between' },
  keyBtn: {
    flex: 1,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyTxt: { fontSize: 25, fontWeight: '400', fontVariant: ['tabular-nums'] },
  switchBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  switchTxt: { fontSize: 13, fontWeight: '700' },
});
