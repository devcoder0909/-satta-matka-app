import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowRight, Crown, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react-native';
import { BRAND_TOKENS } from '@matka-king/shared';
import { mobileFetch } from '../api/client';
import { AppButton, Card, StatusBadge } from '../components/UiPrimitives';
import { useAuth, type UserProfile } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

type Mode = 'LOGIN' | 'SIGNUP' | 'OTP' | 'FORGOT';

export function AuthScreen({ onDone }: { onDone?: () => void }) {
  const { colors } = useAppTheme();
  const { bootstrap, completeAuth } = useAuth();
  const [mode, setMode] = useState<Mode>('LOGIN');
  const [otpPurpose, setOtpPurpose] = useState<'signup' | 'reset_mpin'>('signup');

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [mpin, setMpin] = useState('');
  const [confirmMpin, setConfirmMpin] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [demoHint, setDemoHint] = useState<string | null>('1234');
  const [showPin, setShowPin] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanMobile = mobile.replace(/\D/g, '').slice(-10);

  async function handleLogin() {
    setError(null);
    if (cleanMobile.length !== 10) return setError('Enter a valid 10-digit mobile number.');
    if (!/^[0-9]{4}$/.test(mpin)) return setError('Enter your 4-digit MPIN.');
    setLoading(true);
    try {
      const res = await mobileFetch<{ accessToken: string; refreshToken: string; user: UserProfile }>(
        '/api/v1/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ mobile: cleanMobile, mpin }),
        }
      );
      await completeAuth(res.accessToken, res.refreshToken, res.user);
      onDone?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to log in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup() {
    setError(null);
    if (fullName.trim().length < 2) return setError('Enter your full name.');
    if (cleanMobile.length !== 10) return setError('Enter a valid 10-digit mobile number.');
    if (!/^[0-9]{4}$/.test(mpin)) return setError('Create a 4-digit MPIN.');
    if (mpin !== confirmMpin) return setError('MPINs do not match.');
    setLoading(true);
    try {
      const res = await mobileFetch<{
        requiresOtp: boolean;
        demoCodeHint?: string;
        accessToken?: string;
        refreshToken?: string;
        user?: UserProfile;
      }>('/api/v1/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ fullName: fullName.trim(), mobile: cleanMobile, mpin }),
      });

      if (!res.requiresOtp && res.accessToken && res.refreshToken && res.user) {
        await completeAuth(res.accessToken, res.refreshToken, res.user);
        onDone?.();
        return;
      }
      setDemoHint(res.demoCodeHint ?? null);
      setOtpPurpose('signup');
      setOtpCode('');
      setMode('OTP');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Signup failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgot() {
    setError(null);
    if (cleanMobile.length !== 10) return setError('Enter your registered 10-digit mobile number.');
    setLoading(true);
    try {
      const res = await mobileFetch<{ demoCodeHint?: string }>('/api/v1/auth/forgot-mpin', {
        method: 'POST',
        body: JSON.stringify({ mobile: cleanMobile }),
      });
      setDemoHint(res.demoCodeHint ?? null);
      setOtpPurpose('reset_mpin');
      setMpin('');
      setOtpCode('');
      setMode('OTP');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to send reset code.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    setError(null);
    if (!/^[0-9]{4,6}$/.test(otpCode.trim())) return setError('Enter the verification code.');
    if (otpPurpose === 'reset_mpin' && !/^[0-9]{4}$/.test(mpin)) {
      return setError('Enter your new 4-digit MPIN.');
    }
    setLoading(true);
    try {
      const res = await mobileFetch<{ accessToken: string; refreshToken: string; user: UserProfile }>(
        '/api/v1/auth/verify-otp',
        {
          method: 'POST',
          body: JSON.stringify({
            mobile: cleanMobile,
            code: otpCode.trim(),
            purpose: otpPurpose,
            ...(otpPurpose === 'reset_mpin' ? { newMpin: mpin } : {}),
          }),
        }
      );
      await completeAuth(res.accessToken, res.refreshToken, res.user);
      onDone?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brandHeader}>
            <View style={[styles.logoBox, { backgroundColor: colors.primarySoft }]}>
              <Crown color={colors.onPrimarySoft} size={28} />
            </View>
            <Text style={[styles.brandTitle, { color: colors.inkPrimary }]}>
              {(() => {
                const parts = (bootstrap?.brand.brandName || BRAND_TOKENS.brandName).toUpperCase().split(/\s+/);
                if (parts.length <= 1) return parts[0];
                const last = parts.pop();
                return (
                  <>
                    {parts.join(' ')} <Text style={{ color: colors.accentBlue }}>{last}</Text>
                  </>
                );
              })()}
            </Text>
            <Text style={[styles.subtitle, { color: colors.inkMuted }]}>
              {mode === 'LOGIN'
                ? 'Sign in securely with phone & 4-digit MPIN'
                : mode === 'SIGNUP'
                ? 'Create your dark wallet & market profile'
                : mode === 'FORGOT'
                ? 'Verify mobile number to reset your MPIN'
                : 'Enter the verification code to continue'}
            </Text>
            {bootstrap?.auth.demoMode !== false && (
              <View style={{ marginTop: 10 }}>
                <StatusBadge label="DEMO AUTH · READY FOR LIVE OTP" tone="warning" />
              </View>
            )}
          </View>

          {mode !== 'OTP' && (
            <View style={[styles.tabRow, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}>
              <Pressable
                onPress={() => {
                  setError(null);
                  setMode('LOGIN');
                }}
                style={[styles.tabBtn, mode === 'LOGIN' && { backgroundColor: colors.primarySoft }]}
              >
                <Text style={[styles.tabText, { color: mode === 'LOGIN' ? colors.onPrimarySoft : colors.inkMuted }]}>
                  Phone Login
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setError(null);
                  setMode('SIGNUP');
                }}
                style={[styles.tabBtn, mode === 'SIGNUP' && { backgroundColor: colors.primarySoft }]}
              >
                <Text style={[styles.tabText, { color: mode === 'SIGNUP' ? colors.onPrimarySoft : colors.inkMuted }]}>
                  New Account
                </Text>
              </Pressable>
            </View>
          )}

          <Card>
            {error && (
              <View style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}>
                <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
              </View>
            )}

            {mode === 'OTP' ? (
              <View style={styles.formStack}>
                {demoHint && (
                  <Pressable
                    onPress={() => setOtpCode(demoHint)}
                    style={[styles.demoBanner, { backgroundColor: colors.primarySoft }]}
                  >
                    <ShieldCheck color={colors.onPrimarySoft} size={20} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontWeight: '700', fontSize: 13, color: colors.onPrimarySoft }}>
                        Demo Verification Code: {demoHint}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.inkBody }}>
                        Tap to autofill. Live SMS OTP switches cleanly in Admin Settings.
                      </Text>
                    </View>
                  </Pressable>
                )}

                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.inkBody }]}>Verification Code</Text>
                  <TextInput
                    value={otpCode}
                    onChangeText={(t) => setOtpCode(t.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    placeholder="Enter 4-digit code"
                    placeholderTextColor={colors.inkMuted}
                    maxLength={6}
                    style={[
                      styles.input,
                      styles.pinInput,
                      { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                    ]}
                  />
                </View>

                {otpPurpose === 'reset_mpin' && (
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.inkBody }]}>New 4-Digit MPIN</Text>
                    <TextInput
                      value={mpin}
                      onChangeText={(t) => setMpin(t.replace(/\D/g, '').slice(0, 4))}
                      keyboardType="number-pad"
                      secureTextEntry={!showPin}
                      placeholder="••••"
                      placeholderTextColor={colors.inkMuted}
                      maxLength={4}
                      style={[
                        styles.input,
                        styles.pinInput,
                        { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                      ]}
                    />
                  </View>
                )}

                <AppButton title="Verify & Continue" loading={loading} onPress={handleVerifyOtp} />
                <AppButton
                  title="Back"
                  variant="ghost"
                  onPress={() => {
                    setError(null);
                    setMode(otpPurpose === 'signup' ? 'SIGNUP' : 'FORGOT');
                  }}
                />
              </View>
            ) : (
              <View style={styles.formStack}>
                {mode === 'SIGNUP' && (
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.inkBody }]}>Full Name</Text>
                    <TextInput
                      value={fullName}
                      onChangeText={setFullName}
                      placeholder="Enter your name"
                      placeholderTextColor={colors.inkMuted}
                      autoComplete="name"
                      style={[
                        styles.input,
                        { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                      ]}
                    />
                  </View>
                )}

                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.inkBody }]}>Mobile Number</Text>
                  <View style={[styles.phoneRow, { borderColor: colors.border, backgroundColor: colors.cardElevated }]}>
                    <View style={[styles.prefixBox, { borderRightColor: colors.border }]}>
                      <Text style={{ fontWeight: '700', color: colors.accentBlue }}>+91</Text>
                    </View>
                    <TextInput
                      value={mobile}
                      onChangeText={(t) => setMobile(t.replace(/\D/g, '').slice(0, 10))}
                      keyboardType="phone-pad"
                      placeholder="10-digit mobile"
                      placeholderTextColor={colors.inkMuted}
                      maxLength={10}
                      autoComplete="tel"
                      style={[styles.phoneInput, { color: colors.inkPrimary }]}
                    />
                  </View>
                </View>

                {mode !== 'FORGOT' && (
                  <View style={styles.field}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.label, { color: colors.inkBody }]}>
                        {mode === 'LOGIN' ? '4-Digit MPIN' : 'Create 4-Digit MPIN'}
                      </Text>
                      {mode === 'LOGIN' && (
                        <Pressable
                          hitSlop={10}
                          onPress={() => {
                            setError(null);
                            setMode('FORGOT');
                          }}
                        >
                          <Text style={{ color: colors.accentBlue, fontSize: 12, fontWeight: '700' }}>Forgot MPIN?</Text>
                        </Pressable>
                      )}
                    </View>
                    <View style={[styles.phoneRow, { borderColor: colors.border, backgroundColor: colors.cardElevated }]}>
                      <TextInput
                        value={mpin}
                        onChangeText={(t) => setMpin(t.replace(/\D/g, '').slice(0, 4))}
                        keyboardType="number-pad"
                        secureTextEntry={!showPin}
                        placeholder="••••"
                        placeholderTextColor={colors.inkMuted}
                        maxLength={4}
                        autoComplete="password"
                        style={[styles.phoneInput, styles.pinInput, { color: colors.inkPrimary }]}
                      />
                      <Pressable
                        onPress={() => setShowPin((v) => !v)}
                        accessibilityLabel={showPin ? 'Hide MPIN' : 'Show MPIN'}
                        style={styles.eyeBtn}
                      >
                        {showPin ? <EyeOff color={colors.inkMuted} size={18} /> : <Eye color={colors.inkMuted} size={18} />}
                      </Pressable>
                    </View>
                  </View>
                )}

                {mode === 'SIGNUP' && (
                  <View style={styles.field}>
                    <Text style={[styles.label, { color: colors.inkBody }]}>Confirm 4-Digit MPIN</Text>
                    <TextInput
                      value={confirmMpin}
                      onChangeText={(t) => setConfirmMpin(t.replace(/\D/g, '').slice(0, 4))}
                      keyboardType="number-pad"
                      secureTextEntry={!showPin}
                      placeholder="••••"
                      placeholderTextColor={colors.inkMuted}
                      maxLength={4}
                      style={[
                        styles.input,
                        styles.pinInput,
                        { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
                      ]}
                    />
                  </View>
                )}

                <AppButton
                  title={mode === 'LOGIN' ? 'Continue' : mode === 'SIGNUP' ? 'Create Account' : 'Send Code'}
                  icon={
                    mode === 'FORGOT' ? (
                      <KeyRound color={colors.onPrimary} size={18} />
                    ) : (
                      <ArrowRight color={colors.onPrimary} size={18} />
                    )
                  }
                  loading={loading}
                  onPress={mode === 'LOGIN' ? handleLogin : mode === 'SIGNUP' ? handleSignup : handleForgot}
                />
              </View>
            )}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  container: { padding: 20, paddingTop: 28, gap: 18 },
  brandHeader: { alignItems: 'center', gap: 6 },
  logoBox: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  brandTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, textAlign: 'center', maxWidth: 290 },
  formStack: { gap: 14 },
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  input: { height: 50, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, fontSize: 15 },
  pinInput: { fontSize: 18, fontWeight: '700', letterSpacing: 6, fontVariant: ['tabular-nums'] },
  phoneRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, height: 50, overflow: 'hidden' },
  prefixBox: { paddingHorizontal: 14, height: '100%', justifyContent: 'center', borderRightWidth: 1 },
  phoneInput: { flex: 1, paddingHorizontal: 14, fontSize: 16, height: '100%' },
  eyeBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  errorBox: { borderRadius: 14, padding: 12, marginBottom: 14 },
  errorText: { fontSize: 13, fontWeight: '600' },
  demoBanner: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, padding: 12 },
  tabRow: { flexDirection: 'row', borderRadius: 9999, borderWidth: 1, padding: 4, gap: 4 },
  tabBtn: { flex: 1, minHeight: 46, borderRadius: 9999, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 13, fontWeight: '700' },
});
