import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  KeyRound,
  LogOut,
  Server,
  ShieldCheck,
  Trophy,
  User,
} from 'lucide-react-native';
import { getBaseUrl, mobileFetch, setSavedBaseUrl } from '../api/client';
import { AppButton, Card, StatusBadge } from '../components/UiPrimitives';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

export function ProfileScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { user, logout, refreshBootstrap, refreshMarkets } = useAuth();
  const [apiUrl, setApiUrl] = useState(getBaseUrl());
  const [savingApi, setSavingApi] = useState(false);

  async function saveEndpoint() {
    setSavingApi(true);
    await setSavedBaseUrl(apiUrl);
    await Promise.all([refreshBootstrap().catch(() => {}), refreshMarkets().catch(() => {})]);
    setSavingApi(false);
    Alert.alert('API Endpoint Updated', `Connected to ${getBaseUrl()}`);
  }

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.topHeader, { backgroundColor: colors.canvas }]}>
        <Text style={[styles.headerTitle, { color: colors.inkPrimary }]}>Your Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Card style={{ alignItems: 'center', gap: 10 }}>
          <View style={[styles.avatar, { backgroundColor: colors.primarySoft }]}>
            <User color={colors.onPrimarySoft} size={32} />
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: colors.inkPrimary }}>
            {user?.fullName ?? 'Guest Player'}
          </Text>
          <Text style={{ fontSize: 13, color: colors.inkMuted }}>
            {user ? `+91 ${user.mobile}` : 'Log in to manage your account'}
          </Text>
          {user?.referralCode && <StatusBadge label={`Referral: ${user.referralCode}`} tone="primary" />}
          {!user && (
            <AppButton title="Sign in / Sign up" onPress={() => navigation.navigate('Auth')} style={{ width: '100%' }} />
          )}
        </Card>

        {user && (
          <Card style={{ padding: 0, overflow: 'hidden' }}>
            {[
              { label: 'Bank & UPI Accounts', icon: Building2, onPress: () => navigation.navigate('BankDetails') },
              { label: 'Change 4-Digit MPIN', icon: KeyRound, onPress: () => navigation.navigate('ChangeMpin') },
              { label: 'Game Win Rates', icon: Trophy, onPress: () => navigation.navigate('WinRates') },
            ].map((row, idx) => {
              const Icon = row.icon;
              return (
                <Pressable
                  key={row.label}
                  onPress={row.onPress}
                  style={({ pressed }) => [
                    styles.menuRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: colors.borderSubtle },
                    pressed && { backgroundColor: colors.cardElevated },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={[styles.menuIconCircle, { backgroundColor: colors.cardElevated }]}>
                      <Icon color={colors.accentBlue} size={18} />
                    </View>
                    <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>{row.label}</Text>
                  </View>
                  <ChevronRight color={colors.inkMuted} size={18} />
                </Pressable>
              );
            })}
          </Card>
        )}

        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Server color={colors.accentBlue} size={16} />
            <Text style={{ fontWeight: '700', color: colors.inkPrimary }}>Backend API URL</Text>
          </View>
          <TextInput
            value={apiUrl}
            onChangeText={setApiUrl}
            autoCapitalize="none"
            placeholder="https://matka-king-platform.workers.dev"
            placeholderTextColor={colors.inkMuted}
            style={[
              styles.input,
              { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated },
            ]}
          />
          <AppButton title="Update Server URL" variant="tonal" loading={savingApi} onPress={saveEndpoint} />
        </Card>

        {user && (
          <AppButton
            title="Sign Out"
            variant="outline"
            icon={<LogOut color={colors.danger} size={18} />}
            onPress={logout}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export function BankDetailsScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { accessToken } = useAuth();
  const [bankName, setBankName] = useState('');
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [upiId, setUpiId] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!accessToken) return;
    setBusy(true);
    try {
      await mobileFetch('/api/v1/player/bank-details', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({
          bankName,
          holderName,
          accountNumber,
          confirmAccountNumber,
          ifscCode,
          upiId,
        }),
      });
      Alert.alert('Saved', 'Bank & UPI details encrypted and saved.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Unable to save.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.headerBar, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <Text style={[styles.headerBarTitle, { color: colors.inkPrimary }]}>Bank &amp; UPI Accounts</Text>
      </View>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 12 }}>
          <TextInput
            value={bankName}
            onChangeText={setBankName}
            placeholder="Bank Name"
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
          />
          <TextInput
            value={holderName}
            onChangeText={setHolderName}
            placeholder="Account Holder Name"
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
          />
          <TextInput
            value={accountNumber}
            onChangeText={setAccountNumber}
            keyboardType="number-pad"
            placeholder="Account Number"
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
          />
          <TextInput
            value={confirmAccountNumber}
            onChangeText={setConfirmAccountNumber}
            keyboardType="number-pad"
            placeholder="Confirm Account Number"
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
          />
          <TextInput
            value={ifscCode}
            onChangeText={setIfscCode}
            autoCapitalize="characters"
            maxLength={11}
            placeholder="IFSC Code"
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
          />
          <TextInput
            value={upiId}
            onChangeText={setUpiId}
            autoCapitalize="none"
            placeholder="UPI ID (Optional)"
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
          />
          <AppButton title="Save Details" variant="success" loading={busy} onPress={save} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

export function ChangeMpinScreen({ navigation }: { navigation: any }) {
  const { colors } = useAppTheme();
  const { accessToken } = useAuth();
  const [currentMpin, setCurrentMpin] = useState('');
  const [newMpin, setNewMpin] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!accessToken) return;
    setBusy(true);
    try {
      await mobileFetch('/api/v1/auth/change-mpin', {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ currentMpin, newMpin }),
      });
      Alert.alert('Updated', 'Your 4-digit MPIN has been changed.', [{ text: 'OK', onPress: () => navigation.goBack() }]);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Unable to update MPIN.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.headerBar, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <Text style={[styles.headerBarTitle, { color: colors.inkPrimary }]}>Change MPIN</Text>
      </View>
      <View style={styles.body}>
        <Card style={{ gap: 12 }}>
          <TextInput
            value={currentMpin}
            onChangeText={(t) => setCurrentMpin(t.replace(/\D/g, '').slice(0, 4))}
            secureTextEntry
            keyboardType="number-pad"
            maxLength={4}
            placeholder="Current 4-digit MPIN"
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
          />
          <TextInput
            value={newMpin}
            onChangeText={(t) => setNewMpin(t.replace(/\D/g, '').slice(0, 4))}
            secureTextEntry
            keyboardType="number-pad"
            maxLength={4}
            placeholder="New 4-digit MPIN"
            placeholderTextColor={colors.inkMuted}
            style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
          />
          <AppButton
            title="Update MPIN"
            icon={<ShieldCheck color={colors.onPrimary} size={18} />}
            loading={busy}
            onPress={submit}
          />
        </Card>
      </View>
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
  body: { padding: 16, gap: 14 },
  avatar: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  menuRow: { minHeight: 58, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  menuIconCircle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  input: { height: 50, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, fontSize: 14 },
});
