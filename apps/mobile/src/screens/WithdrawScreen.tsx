import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, Building2, Smartphone } from 'lucide-react-native';
import { mobileFetch } from '../api/client';
import { AppButton, Card } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

interface WithdrawalMeta {
  minimum: string;
  maximum: string;
  quick_amounts: number[];
  processing_time: string;
  version: string;
}

export function WithdrawScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, accessToken, refreshProfile } = useAuth();
  const [amount, setAmount] = useState('500');
  const [method, setMethod] = useState<'UPI' | 'BANK'>('UPI');
  const [upiId, setUpiId] = useState('');
  const [holderName, setHolderName] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [cfg, setCfg] = useState<WithdrawalMeta | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    mobileFetch<{
      data: {
        withdrawalConfig: WithdrawalMeta;
        savedBank: { holderName: string; bankName: string; accountNumber: string | null; ifscCode: string; upiId: string } | null;
      };
    }>('/api/v1/player/wallet', { token: accessToken })
      .then((res) => {
        setCfg(res.data.withdrawalConfig);
        if (res.data.savedBank) {
          setHolderName(res.data.savedBank.holderName);
          setBankName(res.data.savedBank.bankName);
          setIfsc(res.data.savedBank.ifscCode);
          setUpiId(res.data.savedBank.upiId);
          if (res.data.savedBank.accountNumber) {
            setAccountNumber(res.data.savedBank.accountNumber);
            setConfirmAccountNumber(res.data.savedBank.accountNumber);
          }
        }
      })
      .catch(() => {});
  }, [accessToken]);

  async function handleSubmit() {
    if (!accessToken || !cfg) return;
    setBusy(true);
    try {
      const idempotencyKey = `WDR_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      const destination =
        method === 'UPI'
          ? { upiId: upiId.trim() }
          : {
              holderName: holderName.trim(),
              bankName: bankName.trim(),
              accountNumber: accountNumber.trim(),
              confirmAccountNumber: confirmAccountNumber.trim(),
              ifsc: ifsc.trim().toUpperCase(),
            };

      await mobileFetch('/api/v1/player/withdrawals', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          amount,
          method,
          idempotencyKey,
          confirmed: true,
          configVersion: cfg.version,
          destination,
        }),
      });
      await refreshProfile();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      Alert.alert('Withdrawal Submitted', `₹${amount} request queued. Processing time: ${cfg.processing_time || '15-30 mins'}.`, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert('Withdrawal Error', err instanceof Error ? err.message : 'Unable to submit withdrawal.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.header, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: colors.inkPrimary }]}>Withdraw</Text>
        <View style={[styles.balPill, { backgroundColor: colors.cardElevated }]}>
          <Text style={{ fontWeight: '700', fontSize: 12, color: colors.accentBlue, fontVariant: ['tabular-nums'] }}>
            ₹{user?.walletBalance ?? '0.00'}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 14 }}>
          <Text style={[styles.eyebrow, { color: colors.inkMuted }]}>TRANSFER AMOUNT</Text>
          <TextInput
            value={amount}
            onChangeText={(t) => setAmount(t.replace(/\D/g, ''))}
            keyboardType="number-pad"
            style={[
              styles.amtInput,
              { color: colors.inkPrimary, borderColor: colors.border, backgroundColor: colors.cardElevated },
            ]}
          />
          <Text style={{ fontSize: 12, color: colors.inkMuted }}>
            Min ₹{cfg?.minimum ?? '500.00'} · Max ₹{cfg?.maximum ?? '99999.00'}
          </Text>

          <View style={styles.chipsRow}>
            {(cfg?.quick_amounts ?? [500, 1000, 2000, 5000]).map((q) => (
              <Pressable
                key={q}
                onPress={() => setAmount(String(q))}
                style={[
                  styles.chip,
                  {
                    backgroundColor: amount === String(q) ? colors.primarySoft : colors.cardElevated,
                  },
                ]}
              >
                <Text style={{ fontWeight: '700', color: amount === String(q) ? colors.onPrimarySoft : colors.inkBody }}>
                  ₹{q}
                </Text>
              </Pressable>
            ))}
          </View>
        </Card>

        <View style={styles.methodRow}>
          <Pressable
            onPress={() => setMethod('UPI')}
            style={[
              styles.methodBtn,
              {
                backgroundColor: method === 'UPI' ? colors.primarySoft : colors.card,
                borderColor: method === 'UPI' ? colors.primaryBorder : colors.borderSubtle,
              },
            ]}
          >
            <Smartphone color={method === 'UPI' ? colors.onPrimarySoft : colors.inkMuted} size={18} />
            <Text style={{ fontWeight: '700', color: method === 'UPI' ? colors.onPrimarySoft : colors.inkBody }}>UPI</Text>
          </Pressable>
          <Pressable
            onPress={() => setMethod('BANK')}
            style={[
              styles.methodBtn,
              {
                backgroundColor: method === 'BANK' ? colors.primarySoft : colors.card,
                borderColor: method === 'BANK' ? colors.primaryBorder : colors.borderSubtle,
              },
            ]}
          >
            <Building2 color={method === 'BANK' ? colors.onPrimarySoft : colors.inkMuted} size={18} />
            <Text style={{ fontWeight: '700', color: method === 'BANK' ? colors.onPrimarySoft : colors.inkBody }}>
              Bank Transfer
            </Text>
          </Pressable>
        </View>

        <Card style={{ gap: 10 }}>
          {method === 'UPI' ? (
            <TextInput
              value={upiId}
              onChangeText={setUpiId}
              autoCapitalize="none"
              placeholder="Receiver UPI ID (e.g. name@upi)"
              placeholderTextColor={colors.inkMuted}
              style={[
                styles.input,
                { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
              ]}
            />
          ) : (
            <>
              <TextInput
                value={bankName}
                onChangeText={setBankName}
                placeholder="Bank Name"
                placeholderTextColor={colors.inkMuted}
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                ]}
              />
              <TextInput
                value={holderName}
                onChangeText={setHolderName}
                placeholder="Account Holder Name"
                placeholderTextColor={colors.inkMuted}
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                ]}
              />
              <TextInput
                value={accountNumber}
                onChangeText={setAccountNumber}
                keyboardType="number-pad"
                placeholder="Account Number"
                placeholderTextColor={colors.inkMuted}
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                ]}
              />
              <TextInput
                value={confirmAccountNumber}
                onChangeText={setConfirmAccountNumber}
                keyboardType="number-pad"
                placeholder="Confirm Account Number"
                placeholderTextColor={colors.inkMuted}
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                ]}
              />
              <TextInput
                value={ifsc}
                onChangeText={setIfsc}
                autoCapitalize="characters"
                maxLength={11}
                placeholder="11-char IFSC Code"
                placeholderTextColor={colors.inkMuted}
                style={[
                  styles.input,
                  { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                ]}
              />
            </>
          )}
        </Card>

        <AppButton title="Confirm & Submit Withdrawal" loading={busy} onPress={handleSubmit} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800' },
  balPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999 },
  body: { padding: 16, gap: 14 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.4 },
  amtInput: { height: 58, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, minHeight: 42, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
  methodRow: { flexDirection: 'row', gap: 10 },
  methodBtn: { flex: 1, minHeight: 54, borderRadius: 20, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  input: { height: 50, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, fontSize: 15 },
});
