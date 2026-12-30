import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Delete,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
  Upload,
} from 'lucide-react-native';
import { getBaseUrl, mobileFetch } from '../api/client';
import { AppButton, Card } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

interface WalletPaymentInfo {
  upiId: string;
  payeeName: string;
  whatsapp: string;
  directUpiEnabled: boolean;
  qrUrl: string | null;
  minDeposit: string;
}

export function DepositScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, accessToken } = useAuth();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [amount, setAmount] = useState('500');
  const [paymentInfo, setPaymentInfo] = useState<WalletPaymentInfo | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [timerSec, setTimerSec] = useState(600);
  const [utr, setUtr] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ reqCode: string; amount: string; utr: string; whatsappUrl: string | null } | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    mobileFetch<{ data: { payment: WalletPaymentInfo } }>('/api/v1/player/wallet', { token: accessToken })
      .then((res) => setPaymentInfo(res.data.payment))
      .catch(() => {});
  }, [accessToken]);

  useEffect(() => {
    if (step !== 2) return;
    const id = setInterval(() => setTimerSec((t) => (t > 0 ? t - 1 : 0)), 1000);
    return () => clearInterval(id);
  }, [step]);

  function keyPress(k: string) {
    Haptics.selectionAsync().catch(() => {});
    setAmount((prev) => {
      const clean = prev === '0' ? '' : prev;
      const next = clean + k;
      return next.length <= 6 ? next : prev;
    });
  }

  function backspace() {
    Haptics.selectionAsync().catch(() => {});
    setAmount((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  }

  function openUpiIntent(app: 'phonepe' | 'gpay' | 'any') {
    if (!paymentInfo?.upiId) {
      Alert.alert('Unavailable', 'UPI ID is not configured yet.');
      return;
    }
    const base = `upi://pay?pa=${encodeURIComponent(paymentInfo.upiId)}&pn=${encodeURIComponent(
      paymentInfo.payeeName || 'Matka King'
    )}&am=${encodeURIComponent(amount)}&cu=INR`;
    const url = app === 'phonepe' ? base.replace('upi://', 'phonepe://') : app === 'gpay' ? base.replace('upi://', 'tez://upi/') : base;
    Linking.openURL(url).catch(() => Linking.openURL(base).catch(() => Alert.alert('No UPI App', 'Scan the QR code below instead.')));
  }

  async function pickScreenshot() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]) {
      setImageUri(res.assets[0].uri);
    }
  }

  async function handleSubmit() {
    if (!accessToken) return;
    const cleanUtr = utr.trim().toUpperCase();
    if (!/^[A-Z0-9]{6,35}$/.test(cleanUtr)) {
      Alert.alert('Invalid Reference', 'Enter a valid 6–35 character alphanumeric UTR / transaction ID.');
      return;
    }
    setSubmitting(true);
    try {
      let screenshotKey: string | undefined;
      if (imageUri) {
        const form = new FormData();
        form.append('screenshot', { uri: imageUri, name: 'receipt.jpg', type: 'image/jpeg' } as unknown as Blob);
        const up = await mobileFetch<{ screenshotKey: string }>('/api/v1/player/deposits/upload', {
          method: 'POST',
          token: accessToken,
          body: form,
        });
        screenshotKey = up.screenshotKey;
      }

      const res = await mobileFetch<{ data: { reqCode: string; amount: string; utr: string; whatsappUrl: string | null } }>(
        '/api/v1/player/deposits',
        {
          method: 'POST',
          token: accessToken,
          body: JSON.stringify({ amount, utr: cleanUtr, screenshotKey }),
        }
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setReceipt(res.data);
      setStep(4);
    } catch (err) {
      Alert.alert('Deposit Error', err instanceof Error ? err.message : 'Unable to submit deposit.');
    } finally {
      setSubmitting(false);
    }
  }

  const mm = String(Math.floor(timerSec / 60)).padStart(2, '0');
  const ss = String(timerSec % 60).padStart(2, '0');
  const minDep = Number(paymentInfo?.minDeposit || 100);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.header, { backgroundColor: colors.canvas }]}>
        <Pressable
          onPress={() => (step === 2 || step === 3 ? setStep((s) => (s - 1) as 1 | 2) : navigation.goBack())}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>
          {step === 1 ? 'Add Money' : step === 2 ? 'Choose UPI App' : step === 3 ? 'Verify UTR' : 'Receipt'}
        </Text>
        <View style={[styles.balPill, { backgroundColor: colors.cardElevated }]}>
          <Text style={{ fontWeight: '700', fontSize: 12, color: colors.accentBlue, fontVariant: ['tabular-nums'] }}>
            ₹{user?.walletBalance ?? '0.00'}
          </Text>
        </View>
      </View>

      {step === 1 ? (
        <View style={styles.payLayout}>
          <View style={styles.heroAmtBox}>
            <View style={[styles.payeePill, { backgroundColor: colors.card }]}>
              <ShieldCheck color={colors.success} size={15} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.inkPrimary }}>
                Paying {paymentInfo?.payeeName || 'Matka King'}
              </Text>
            </View>
            <Text style={[styles.heroAmount, { color: colors.inkPrimary }]}>₹{amount}</Text>
            <Text style={{ fontSize: 12, color: colors.inkMuted }}>Wallet top-up · Minimum ₹{minDep}</Text>

            <View style={styles.chipsRow}>
              {['100', '500', '1000', '5000'].map((val) => (
                <Pressable
                  key={val}
                  onPress={() => setAmount(val)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: amount === val ? colors.primarySoft : colors.cardElevated,
                    },
                  ]}
                >
                  <Text style={{ fontWeight: '700', fontSize: 13, color: amount === val ? colors.onPrimarySoft : colors.inkBody }}>
                    ₹{val}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={[styles.padSheet, { backgroundColor: colors.card, borderTopColor: colors.borderSubtle }]}>
            <View style={styles.keypad}>
              {[
                ['1', '2', '3'],
                ['4', '5', '6'],
                ['7', '8', '9'],
                ['00', '0', 'BACK'],
              ].map((row, rIdx) => (
                <View key={rIdx} style={styles.keyRow}>
                  {row.map((k) => (
                    <Pressable
                      key={k}
                      onPress={() => (k === 'BACK' ? backspace() : keyPress(k))}
                      style={({ pressed }) => [
                        styles.keyBtn,
                        { backgroundColor: pressed ? colors.cardElevated : 'transparent' },
                      ]}
                    >
                      {k === 'BACK' ? (
                        <Delete color={colors.inkBody} size={22} />
                      ) : (
                        <Text style={[styles.keyTxt, { color: colors.inkPrimary }]}>{k}</Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>

            <AppButton
              title={`Continue · ₹${amount}`}
              icon={<ArrowRight color={colors.onPrimary} size={18} />}
              disabled={Number(amount) < minDep}
              onPress={() => {
                setTimerSec(600);
                setStep(2);
              }}
            />
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          {step === 2 && (
            <>
              <Card style={styles.paySummaryCard}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={[styles.eyebrow, { color: colors.inkMuted }]}>PAYABLE AMOUNT</Text>
                    <Text style={[styles.summaryAmount, { color: colors.inkPrimary }]}>₹{amount}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[styles.eyebrow, { color: colors.inkMuted }]}>SESSION EXPIRES</Text>
                    <Text style={[styles.timerTxt, { color: colors.accentBlue }]}>
                      {mm}:{ss}
                    </Text>
                  </View>
                </View>
                <View style={[styles.secureStrip, { backgroundColor: colors.successSoft }]}>
                  <ShieldCheck color={colors.success} size={16} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                    Verified UPI Transfer · Fast Verification
                  </Text>
                </View>
              </Card>

              {paymentInfo?.directUpiEnabled && (
                <View style={styles.upiGrid}>
                  <Pressable
                    onPress={() => openUpiIntent('gpay')}
                    style={[styles.upiBtn, { backgroundColor: colors.cardElevated }]}
                  >
                    <Smartphone color={colors.accentBlue} size={20} />
                    <Text style={{ fontWeight: '800', color: colors.inkPrimary }}>Google Pay</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openUpiIntent('phonepe')}
                    style={[styles.upiBtn, { backgroundColor: colors.cardElevated }]}
                  >
                    <Smartphone color="#C084FC" size={20} />
                    <Text style={{ fontWeight: '800', color: colors.inkPrimary }}>PhonePe</Text>
                  </Pressable>
                </View>
              )}

              <AppButton title="Pay via Any UPI App" variant="tonal" onPress={() => openUpiIntent('any')} />

              <Card>
                <Pressable onPress={() => setShowQr((v) => !v)} style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={[styles.qrCircle, { backgroundColor: colors.primarySoft }]}>
                      <QrCode color={colors.onPrimarySoft} size={20} />
                    </View>
                    <View>
                      <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>Scan QR or Copy UPI ID</Text>
                      <Text style={{ fontSize: 12, color: colors.inkMuted }}>{paymentInfo?.upiId || 'Configured in Admin'}</Text>
                    </View>
                  </View>
                  {showQr ? <ChevronUp color={colors.inkMuted} size={18} /> : <ChevronDown color={colors.inkMuted} size={18} />}
                </Pressable>
                {showQr && paymentInfo?.qrUrl && (
                  <View style={styles.qrFrame}>
                    <Image
                      source={{ uri: `${getBaseUrl()}${paymentInfo.qrUrl}` }}
                      style={styles.qrImg}
                      resizeMode="contain"
                    />
                  </View>
                )}
              </Card>

              <AppButton title="I've Paid — Submit UTR" variant="success" onPress={() => setStep(3)} />
            </>
          )}

          {step === 3 && (
            <Card style={{ gap: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.inkPrimary }}>
                Confirm Transfer of ₹{amount}
              </Text>
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.inkBody }}>UPI UTR / Reference Number *</Text>
                <TextInput
                  value={utr}
                  onChangeText={setUtr}
                  autoCapitalize="characters"
                  placeholder="e.g. 429001122334"
                  placeholderTextColor={colors.inkMuted}
                  maxLength={35}
                  style={[
                    styles.utrInput,
                    { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                  ]}
                />
              </View>

              <Pressable
                onPress={pickScreenshot}
                style={[styles.uploadBox, { borderColor: colors.border, backgroundColor: colors.cardElevated }]}
              >
                <Upload color={colors.accentBlue} size={22} />
                <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>
                  {imageUri ? 'Receipt Attached (Tap to replace)' : 'Attach Payment Screenshot (Optional)'}
                </Text>
              </Pressable>

              <AppButton title="Submit for Verification" variant="success" loading={submitting} onPress={handleSubmit} />
            </Card>
          )}

          {step === 4 && receipt && (
            <Card style={{ alignItems: 'center', gap: 16, paddingVertical: 28 }}>
              <View style={[styles.doneCircle, { backgroundColor: colors.successSoft }]}>
                <CheckCircle2 color={colors.success} size={42} />
              </View>
              <Text style={{ fontSize: 22, fontWeight: '800', color: colors.inkPrimary }}>Deposit Submitted</Text>
              <Text style={{ fontSize: 13, color: colors.inkMuted, textAlign: 'center', lineHeight: 20 }}>
                Request {receipt.reqCode} for ₹{receipt.amount} (UTR: {receipt.utr}) is queued for admin approval.
              </Text>
              {receipt.whatsappUrl && (
                <AppButton
                  title="Notify Admin on WhatsApp"
                  variant="success"
                  icon={<MessageCircle color={colors.onSuccess} size={18} />}
                  onPress={() => Linking.openURL(receipt.whatsappUrl!)}
                  style={{ width: '100%' }}
                />
              )}
              <AppButton title="Back to Home" variant="tonal" onPress={() => navigation.popToTop()} style={{ width: '100%' }} />
            </Card>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { height: 60, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  balPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999 },
  payLayout: { flex: 1, justifyContent: 'space-between' },
  heroAmtBox: { alignItems: 'center', justifyContent: 'center', flex: 1, paddingHorizontal: 20, gap: 10 },
  payeePill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 9999 },
  heroAmount: { fontSize: 52, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 4 },
  chipsRow: { flexDirection: 'row', gap: 8, width: '100%', maxWidth: 340, marginTop: 6 },
  chip: { flex: 1, minHeight: 42, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
  padSheet: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 14,
  },
  keypad: { gap: 6, maxWidth: 320, width: '100%', alignSelf: 'center' },
  keyRow: { flexDirection: 'row', gap: 14, justifyContent: 'space-between' },
  keyBtn: { flex: 1, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  keyTxt: { fontSize: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
  body: { padding: 16, gap: 16 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.3 },
  paySummaryCard: { gap: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryAmount: { fontSize: 30, fontWeight: '800', fontVariant: ['tabular-nums'] },
  timerTxt: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  secureStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14 },
  upiGrid: { flexDirection: 'row', gap: 10 },
  upiBtn: { flex: 1, minHeight: 68, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  qrCircle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  qrFrame: { backgroundColor: '#FFFFFF', padding: 12, borderRadius: 16, alignSelf: 'center', marginTop: 14 },
  qrImg: { width: 184, height: 184 },
  utrInput: { height: 52, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  uploadBox: { minHeight: 90, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12 },
  doneCircle: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
});
