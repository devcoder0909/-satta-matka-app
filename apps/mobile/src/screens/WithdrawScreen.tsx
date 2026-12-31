import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, Building2, Smartphone } from 'lucide-react-native';
import { mobileFetch } from '../api/client';
import { AppButton, AppSelectField, AppTextField, Card } from '../components/UiPrimitives';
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
    if (!accessToken) {
      navigation.navigate('Auth');
      return;
    }
    if (!cfg) {
      Alert.alert('Still Loading', 'Withdrawal limits are still loading. Please wait a second and try again.');
      return;
    }
    const amtNum = Number(amount);
    if (!Number.isFinite(amtNum) || amtNum < Number(cfg.minimum)) {
      Alert.alert('Invalid Amount', `Minimum withdrawal is ₹${cfg.minimum}.`);
      return;
    }
    if (method === 'UPI' && !upiId.includes('@')) {
      Alert.alert('Invalid UPI ID', 'Enter a valid UPI ID (e.g. yourname@okaxis).');
      return;
    }
    if (method === 'BANK' && (!holderName.trim() || !bankName.trim() || accountNumber.length < 6 || accountNumber !== confirmAccountNumber || ifsc.trim().length !== 11)) {
      Alert.alert('Check Bank Details', 'Enter holder name, bank name, matching account numbers, and valid 11-char IFSC.');
      return;
    }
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
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.header, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <Text style={[styles.title, { color: colors.inkPrimary }]}>Withdraw Funds</Text>
        <View style={[styles.balPill, { backgroundColor: colors.cardElevated }]}>
          <Text style={{ fontWeight: '700', fontSize: 12, color: colors.accentBlue, fontVariant: ['tabular-nums'] }}>
            ₹{user?.walletBalance ?? '0.00'}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Card style={{ gap: 14 }}>
            <AppTextField
              label="Transfer Amount"
              rightLabel={
                <Text style={{ fontSize: 11, color: colors.inkMuted }}>
                  Min ₹{cfg?.minimum ?? '500'} · Max ₹{cfg?.maximum ?? '99999'}
                </Text>
              }
              prefixText="₹"
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/\D/g, ''))}
              keyboardType="number-pad"
              placeholder="500"
              inputStyle={{ fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] }}
            />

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

          <Card style={{ gap: 14 }}>
            <AppSelectField
              label="Payout Destination Type"
              title="Choose Payout Method"
              value={method}
              leadingIcon={
                method === 'UPI' ? (
                  <Smartphone color={colors.accentBlue} size={18} />
                ) : (
                  <Building2 color={colors.accentBlue} size={18} />
                )
              }
              options={[
                { value: 'UPI', label: 'UPI Instant Transfer', subtitle: 'Send directly to verified UPI ID (GPay, PhonePe, BHIM)' },
                { value: 'BANK', label: 'Bank Account (IMPS / NEFT)', subtitle: 'Direct deposit using account number & IFSC' },
              ]}
              onSelect={(v) => setMethod(v as 'UPI' | 'BANK')}
            />

            {method === 'UPI' ? (
              <AppTextField
                label="Receiver UPI ID"
                value={upiId}
                onChangeText={setUpiId}
                autoCapitalize="none"
                placeholder="e.g. yourname@okicici"
              />
            ) : (
              <>
                <AppTextField label="Bank Name" value={bankName} onChangeText={setBankName} placeholder="e.g. State Bank of India" />
                <AppTextField
                  label="Account Holder Name"
                  value={holderName}
                  onChangeText={setHolderName}
                  placeholder="Full name as on bank passbook"
                />
                <AppTextField
                  label="Account Number"
                  value={accountNumber}
                  onChangeText={setAccountNumber}
                  keyboardType="number-pad"
                  placeholder="Enter bank account number"
                />
                <AppTextField
                  label="Confirm Account Number"
                  value={confirmAccountNumber}
                  onChangeText={setConfirmAccountNumber}
                  keyboardType="number-pad"
                  placeholder="Re-enter account number"
                />
                <AppTextField
                  label="11-Char IFSC Code"
                  value={ifsc}
                  onChangeText={setIfsc}
                  autoCapitalize="characters"
                  maxLength={11}
                  placeholder="e.g. SBIN0001234"
                />
              </>
            )}
          </Card>

          <AppButton title="Confirm & Submit Withdrawal" loading={busy} onPress={handleSubmit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800' },
  balPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999 },
  body: { padding: 16, gap: 14, paddingBottom: 32 },
  chipsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { flexGrow: 1, minWidth: 72, minHeight: 42, paddingHorizontal: 12, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
});
