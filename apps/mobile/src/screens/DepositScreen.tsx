import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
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
  BadgeCheck,
  Building2,
  Check,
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
import { AppButton, AppTextField, Card } from '../components/UiPrimitives';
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
  const [note, setNote] = useState('');
  const [paymentInfo, setPaymentInfo] = useState<WalletPaymentInfo | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [timerSec, setTimerSec] = useState(600);
  const [utr, setUtr] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<{ reqCode: string; amount: string; utr: string; whatsappUrl: string | null } | null>(null);
  const checkScale = useRef(new Animated.Value(0.35)).current;
  const checkOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.7)).current;

  useEffect(() => {
    if (step !== 4 || !receipt) return;
    checkScale.setValue(0.35);
    checkOpacity.setValue(0);
    haloScale.setValue(0.7);
    Animated.parallel([
      Animated.spring(checkScale, {
        toValue: 1,
        friction: 5,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(checkOpacity, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.timing(haloScale, {
        toValue: 1.25,
        duration: 600,
        useNativeDriver: true,
      }),
    ]).start();
  }, [step, receipt, checkScale, checkOpacity, haloScale]);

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
    )}&am=${encodeURIComponent(amount)}&cu=INR${note.trim() ? `&tn=${encodeURIComponent(note.trim())}` : ''}`;
    const url = app === 'phonepe' ? base.replace('upi://', 'phonepe://') : app === 'gpay' ? base.replace('upi://', 'tez://upi/') : base;
    Linking.openURL(url).catch(() => Linking.openURL(base).catch(() => Alert.alert('No UPI App', 'Scan the QR code below instead.')));
  }

  async function pickScreenshot() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.5,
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

  if (step === 4 && receipt) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <View style={styles.successScreen}>
          <View style={styles.successCenter}>
            <View style={{ width: 108, height: 108, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
              <Animated.View
                style={{
                  position: 'absolute',
                  width: 92,
                  height: 92,
                  borderRadius: 46,
                  backgroundColor: colors.gpayBlue,
                  opacity: checkOpacity.interpolate({ inputRange: [0, 1], outputRange: [0, 0.22] }),
                  transform: [{ scale: haloScale }],
                }}
              />
              <Animated.View
                style={[
                  styles.gpayCheckCircle,
                  {
                    backgroundColor: colors.vividBlue,
                    marginBottom: 0,
                    opacity: checkOpacity,
                    transform: [{ scale: checkScale }],
                  },
                ]}
              >
                <Check color="#FFFFFF" size={42} strokeWidth={3} />
              </Animated.View>
            </View>
            <Text style={[styles.successAmount, { color: colors.inkPrimary }]}>₹{receipt.amount}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: colors.inkPrimary }}>
                Submitted to {paymentInfo?.payeeName || 'Matka King'}
              </Text>
              <BadgeCheck color={colors.gpayBlue} size={18} />
            </View>
            <Text style={{ fontSize: 13, color: colors.inkMuted }}>
              {paymentInfo?.upiId || 'Merchant UPI Desk'}
            </Text>

            <View style={[styles.receiptMetaCard, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}>
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 12, color: colors.inkMuted }}>Request ID</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.inkPrimary, fontVariant: ['tabular-nums'] }}>
                  {receipt.reqCode}
                </Text>
              </View>
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 12, color: colors.inkMuted }}>UPI Reference (UTR)</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.accentBlue, fontVariant: ['tabular-nums'] }}>
                  {receipt.utr}
                </Text>
              </View>
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 12, color: colors.inkMuted }}>Status</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: colors.warning }}>Queued for Verification</Text>
              </View>
            </View>
          </View>

          <View style={styles.successFooter}>
            {receipt.whatsappUrl && (
              <AppButton
                title="Share receipt on WhatsApp"
                variant="outline"
                icon={<MessageCircle color={colors.inkPrimary} size={18} />}
                onPress={() => Linking.openURL(receipt.whatsappUrl!)}
              />
            )}
            <AppButton title="Done" onPress={() => navigation.popToTop()} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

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
          {step === 1 ? 'Paying Matka King' : step === 2 ? 'Choose UPI app' : 'Verify payment'}
        </Text>
        <View style={[styles.balPill, { backgroundColor: colors.cardElevated }]}>
          <Text style={{ fontWeight: '700', fontSize: 12, color: colors.accentBlue, fontVariant: ['tabular-nums'] }}>
            ₹{user?.walletBalance ?? '0.00'}
          </Text>
        </View>
      </View>

      {step === 1 ? (
        <ScrollView contentContainerStyle={styles.payLayout} keyboardShouldPersistTaps="handled">
          <View style={styles.heroAmtBox}>
            <View style={[styles.recipientAvatar, { backgroundColor: colors.primarySoft }]}>
              <Text style={{ fontSize: 20, fontWeight: '800', color: colors.onPrimarySoft }}>MK</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: colors.inkPrimary }}>
                {paymentInfo?.payeeName || 'Matka King Desk'}
              </Text>
              <BadgeCheck color={colors.gpayBlue} size={17} />
            </View>
            <Text style={{ fontSize: 12, color: colors.inkMuted }}>
              {paymentInfo?.upiId || 'Configured in Admin Settings'}
            </Text>

            <Text style={[styles.heroAmount, { color: colors.inkPrimary }]}>₹{amount}</Text>

            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Add a note"
              placeholderTextColor={colors.inkMuted}
              maxLength={32}
              style={[styles.notePill, { backgroundColor: colors.card, borderColor: colors.borderSubtle, color: colors.inkPrimary }]}
            />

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

          {/* Bottom Anchored Payment Method & Keypad Sheet */}
          <View style={[styles.padSheet, { backgroundColor: colors.card, borderTopColor: colors.borderSubtle }]}>
            <View style={[styles.methodSummaryBar, { backgroundColor: colors.cardElevated }]}>
              <Building2 color={colors.accentBlue} size={18} />
              <Text style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.inkPrimary }}>
                UPI Instant Transfer · Min ₹{minDep}
              </Text>
            </View>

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
              title={`Pay ₹${amount}`}
              icon={<ArrowRight color={colors.onPrimary} size={18} />}
              disabled={Number(amount) < minDep}
              onPress={() => {
                setTimerSec(600);
                setStep(2);
              }}
            />
          </View>
        </ScrollView>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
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
                    <Smartphone color={colors.gpayBlue} size={20} />
                    <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>Google Pay</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => openUpiIntent('phonepe')}
                    style={[styles.upiBtn, { backgroundColor: colors.cardElevated }]}
                  >
                    <Smartphone color="#C084FC" size={20} />
                    <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>PhonePe</Text>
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
              <AppTextField
                label="UPI UTR / Reference Number *"
                value={utr}
                onChangeText={setUtr}
                autoCapitalize="characters"
                placeholder="e.g. 429001122334"
                maxLength={35}
                inputStyle={{ fontSize: 16, fontWeight: '700', letterSpacing: 1 }}
              />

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
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { height: 58, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  balPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9999 },
  payLayout: { flexGrow: 1, justifyContent: 'space-between' },
  heroAmtBox: { alignItems: 'center', justifyContent: 'center', flex: 1, paddingHorizontal: 20, gap: 6 },
  recipientAvatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  heroAmount: { fontSize: 48, fontWeight: '400', fontVariant: ['tabular-nums'], marginTop: 4 },
  notePill: {
    minWidth: 148,
    height: 38,
    borderRadius: 9999,
    borderWidth: 1,
    paddingHorizontal: 16,
    textAlign: 'center',
    fontSize: 13,
  },
  chipsRow: { flexDirection: 'row', gap: 8, width: '100%', maxWidth: 340, marginTop: 6 },
  chip: { flex: 1, minHeight: 38, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
  padSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 14,
    gap: 10,
  },
  methodSummaryBar: {
    height: 44,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  keypad: { gap: 4, maxWidth: 320, width: '100%', alignSelf: 'center' },
  keyRow: { flexDirection: 'row', gap: 14, justifyContent: 'space-between' },
  keyBtn: { flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  keyTxt: { fontSize: 22, fontWeight: '500', fontVariant: ['tabular-nums'] },
  body: { padding: 16, gap: 16 },
  eyebrow: { fontSize: 10, fontWeight: '700', letterSpacing: 1.3 },
  paySummaryCard: { gap: 14 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryAmount: { fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  timerTxt: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  secureStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14 },
  upiGrid: { flexDirection: 'row', gap: 10 },
  upiBtn: { flex: 1, minHeight: 68, borderRadius: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  qrCircle: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  qrFrame: { backgroundColor: '#FFFFFF', padding: 12, borderRadius: 16, alignSelf: 'center', marginTop: 14 },
  qrImg: { width: 184, height: 184 },
  uploadBox: { minHeight: 90, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12 },
  successScreen: { flex: 1, justifyContent: 'space-between', padding: 24 },
  successCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  gpayCheckCircle: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  successAmount: { fontSize: 48, fontWeight: '400', fontVariant: ['tabular-nums'] },
  receiptMetaCard: { width: '100%', borderRadius: 20, borderWidth: 1, padding: 16, gap: 10, marginTop: 14 },
  successFooter: { gap: 10 },
});
