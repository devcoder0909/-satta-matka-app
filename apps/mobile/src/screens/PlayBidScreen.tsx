import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { ArrowLeft, CheckCircle2, ClipboardCheck, Plus, Trash2 } from 'lucide-react-native';
import {
  DEFAULT_GAME_RATES,
  RED_BRACKETS,
  expandChoicePannas,
  expandGroupJodi,
  expandMotorPannas,
  expandPanelGroup,
  expandSpDpTpByAnk,
  expandTwoDigitPanel,
  gamePayout,
  pointsDecimal,
  pointsMinor,
  validateSingleBidSelection,
  type MarketGameDefinition,
} from '@matka-king/shared';
import { mobileFetch } from '../api/client';
import { AppButton, Card, StatusBadge } from '../components/UiPrimitives';
import { useAuth, type MarketItem } from '../context/AuthContext';
import { useAppTheme } from '../theme/theme';

interface QueuedBid {
  key: string;
  gameType: string;
  digit: string;
  amount: string;
  session: 'OPEN' | 'CLOSE';
}

export function PlayBidScreen({ route, navigation }: { route: any; navigation: any }) {
  const market = route.params.market as MarketItem;
  const game = route.params.game as MarketGameDefinition;
  const { colors } = useAppTheme();
  const { user, accessToken, bootstrap, updateLocalBalance } = useAuth();

  const initialSession: 'OPEN' | 'CLOSE' =
    game.requiresBothSessions || !market.availability.openAllowed ? 'CLOSE' : 'OPEN';
  const [session, setSession] = useState<'OPEN' | 'CLOSE'>(initialSession);
  const [queued, setQueued] = useState<QueuedBid[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Single Digit 0-9 quick grid state
  const [sdGrid, setSdGrid] = useState<Record<string, string>>({});

  // Shared inputs for other game types
  const [inputA, setInputA] = useState('');
  const [inputB, setInputB] = useState('');
  const [inputC, setInputC] = useState('');
  const [points, setPoints] = useState('10');
  const [chkSp, setChkSp] = useState(true);
  const [chkDp, setChkDp] = useState(false);
  const [chkTp, setChkTp] = useState(false);
  const [oddEvenChoice, setOddEvenChoice] = useState<'ODD' | 'EVEN'>('ODD');
  const [allRedBrackets, setAllRedBrackets] = useState(false);
  const [halfMode, setHalfMode] = useState<'PANA_DIGIT' | 'DIGIT_PANA'>('PANA_DIGIT');

  const rates = bootstrap?.rates ?? DEFAULT_GAME_RATES;

  // Combine Single Digit grid or queued items
  const activeEntries = useMemo<QueuedBid[]>(() => {
    if (game.id === 'single_digit') {
      const list: QueuedBid[] = [];
      for (let i = 0; i <= 9; i++) {
        const val = sdGrid[String(i)]?.trim();
        if (val && Number(val) >= 5) {
          list.push({
            key: `sd-${i}`,
            gameType: 'Single Digit',
            digit: String(i),
            amount: val,
            session,
          });
        }
      }
      return list;
    }
    return queued;
  }, [game.id, sdGrid, queued, session]);

  const totalMinor = useMemo(() => {
    let sum = 0;
    for (const b of activeEntries) {
      try {
        sum += pointsMinor(b.amount);
      } catch {
        // Ignore partial invalid numeric
      }
    }
    return sum;
  }, [activeEntries]);

  function pushEntries(items: Array<{ gameType: string; digit: string }>) {
    const amtNum = Number(points);
    if (!Number.isFinite(amtNum) || amtNum < 5 || amtNum > 50000) {
      Alert.alert('Invalid Points', 'Enter an amount between ₹5 and ₹50,000.');
      return;
    }
    if (items.length === 0) {
      Alert.alert('No Valid Selection', 'No valid combinations matched your input.');
      return;
    }
    const amtStr = String(amtNum);
    for (const it of items) {
      const err = validateSingleBidSelection(it.gameType, it.digit);
      if (err) {
        Alert.alert('Invalid Entry', `${it.digit}: ${err}`);
        return;
      }
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setQueued((prev) => [
      ...prev,
      ...items.map((it, idx) => ({
        key: `${Date.now()}-${idx}-${it.digit}`,
        gameType: it.gameType,
        digit: it.digit,
        amount: amtStr,
        session,
      })),
    ]);
    setInputA('');
    setInputB('');
    setInputC('');
  }

  function handleAddBid() {
    const a = inputA.trim();
    const b = inputB.trim();
    const c = inputC.trim();

    switch (game.id) {
      case 'single_digit_bulk':
      case 'jodi_digit_bulk':
      case 'single_pana_bulk':
      case 'double_pana_bulk': {
        const baseType = game.name.replace(/\s+Bulk$/i, '');
        const tokens = a.split(/[\s,]+/).filter(Boolean);
        pushEntries(tokens.map((digit) => ({ gameType: baseType, digit })));
        return;
      }
      case 'jodi_digit':
      case 'single_pana':
      case 'double_pana':
      case 'triple_pana':
        pushEntries([{ gameType: game.name, digit: a }]);
        return;
      case 'odd_even': {
        const digits = oddEvenChoice === 'ODD' ? ['1', '3', '5', '7', '9'] : ['0', '2', '4', '6', '8'];
        pushEntries(digits.map((digit) => ({ gameType: 'Single Digit', digit })));
        return;
      }
      case 'red_bracket':
        if (allRedBrackets) {
          pushEntries(RED_BRACKETS.map((digit) => ({ gameType: 'Red Bracket', digit })));
        } else {
          pushEntries([{ gameType: 'Red Bracket', digit: a }]);
        }
        return;
      case 'sp_motor':
      case 'dp_motor': {
        const mode = game.id === 'sp_motor' ? 'SP' : 'DP';
        const pannas = expandMotorPannas(a, mode);
        pushEntries(pannas.map((digit) => ({ gameType: mode === 'SP' ? 'Single Pana' : 'Double Pana', digit })));
        return;
      }
      case 'sp_dp_tp':
        pushEntries(expandSpDpTpByAnk(a, { sp: chkSp, dp: chkDp, tp: chkTp }));
        return;
      case 'choice_pana':
        pushEntries(expandChoicePannas(a, b, c, { sp: chkSp, dp: chkDp, tp: chkTp }));
        return;
      case 'group_jodi':
        pushEntries(expandGroupJodi(a).map((digit) => ({ gameType: 'Jodi Digit', digit })));
        return;
      case 'digit_based_jodi': {
        if (!a && !b) {
          Alert.alert('Enter Digit', 'Enter Left digit, Right digit, or both.');
          return;
        }
        const jodis: string[] = [];
        if (a && b) jodis.push(`${a}${b}`);
        else if (a) for (let i = 0; i <= 9; i++) jodis.push(`${a}${i}`);
        else if (b) for (let i = 0; i <= 9; i++) jodis.push(`${i}${b}`);
        pushEntries(jodis.map((digit) => ({ gameType: 'Jodi Digit', digit })));
        return;
      }
      case 'panel_group':
        pushEntries(expandPanelGroup(a));
        return;
      case 'two_digit_panel':
        pushEntries(expandTwoDigitPanel(a));
        return;
      case 'half_sangam':
        pushEntries([{ gameType: 'Half Sangam', digit: `${a} × ${b}` }]);
        return;
      case 'full_sangam':
        pushEntries([{ gameType: 'Full Sangam', digit: `${a} × ${b}` }]);
        return;
    }
  }

  async function submitConfirmedBids() {
    if (!accessToken || activeEntries.length === 0) return;
    setSubmitting(true);
    try {
      // Group by gameType if mixed (e.g. SP DP TP or Choice Pana)
      const groups = new Map<string, QueuedBid[]>();
      for (const item of activeEntries) {
        const arr = groups.get(item.gameType) ?? [];
        arr.push(item);
        groups.set(item.gameType, arr);
      }

      let latestBal = user?.walletBalance ?? '0.00';
      for (const [groupGameType, items] of groups.entries()) {
        for (let i = 0; i < items.length; i += 100) {
          const chunk = items.slice(i, i + 100);
          const res = await mobileFetch<{ newBalance: string }>('/api/v1/player/bids', {
            method: 'POST',
            token: accessToken,
            body: JSON.stringify({
              marketName: market.market_name,
              session,
              gameType: groupGameType,
              bids: chunk.map((b, idx) => ({
                id: `MK_${Date.now().toString(36)}_${i + idx}`,
                digit: b.digit,
                amount: b.amount,
                session: b.session,
                gameType: b.gameType,
              })),
            }),
          });
          latestBal = res.newBalance;
        }
      }

      updateLocalBalance(latestBal);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setReviewOpen(false);
      setQueued([]);
      setSdGrid({});
      Alert.alert('Entries Placed', `${activeEntries.length} bid(s) confirmed. Remaining balance: ₹${latestBal}`, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert('Submission Failed', err instanceof Error ? err.message : 'Unable to place bids.');
    } finally {
      setSubmitting(false);
    }
  }

  const currentBalanceMinor = user ? pointsMinor(user.walletBalance) : 0;
  const remainingAfterMinor = currentBalanceMinor - totalMinor;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.header, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.inkPrimary }]}>{game.name}</Text>
          <Text style={[styles.sub, { color: colors.inkMuted }]}>{market.market_name}</Text>
        </View>
        <StatusBadge label={`₹${user?.walletBalance ?? '0.00'}`} tone="primary" />
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {/* Session Selector */}
        {!game.requiresBothSessions && (
          <View style={styles.sessionRow}>
            {(['OPEN', 'CLOSE'] as const).map((sess) => {
              const allowed = sess === 'OPEN' ? market.availability.openAllowed : market.availability.closeAllowed;
              const active = session === sess;
              return (
                <Pressable
                  key={sess}
                  disabled={!allowed}
                  onPress={() => setSession(sess)}
                  style={[
                    styles.sessionBtn,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.card,
                      borderColor: active ? colors.primaryBorder : colors.borderSubtle,
                      opacity: allowed ? 1 : 0.45,
                    },
                  ]}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: active ? colors.onPrimarySoft : colors.inkPrimary }}>
                    {sess} SESSION {!allowed ? '(Closed)' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Game Inputs */}
        {game.id === 'single_digit' ? (
          <View style={styles.sdGrid}>
            {Array.from({ length: 10 }, (_, i) => String(i)).map((digit) => (
              <View key={digit} style={[styles.sdCell, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}>
                <View style={[styles.sdDigitBadge, { backgroundColor: colors.primarySoft }]}>
                  <Text style={[styles.sdDigitTxt, { color: colors.onPrimarySoft }]}>{digit}</Text>
                </View>
                <TextInput
                  value={sdGrid[digit] || ''}
                  onChangeText={(t) => setSdGrid((p) => ({ ...p, [digit]: t.replace(/\D/g, '') }))}
                  keyboardType="number-pad"
                  placeholder="₹ Pts"
                  placeholderTextColor={colors.inkMuted}
                  style={[styles.sdInput, { color: colors.inkPrimary }]}
                />
              </View>
            ))}
          </View>
        ) : (
          <Card style={styles.inputCard}>
            {(game.id === 'sp_dp_tp' || game.id === 'choice_pana') && (
              <View style={styles.checkRow}>
                {[
                  ['SP', chkSp, setChkSp],
                  ['DP', chkDp, setChkDp],
                  ['TP', chkTp, setChkTp],
                ].map(([lbl, checked, setter]) => (
                  <Pressable
                    key={lbl as string}
                    onPress={() => (setter as React.Dispatch<React.SetStateAction<boolean>>)((v) => !v)}
                    style={[
                      styles.checkPill,
                      {
                        backgroundColor: checked ? colors.primarySoft : colors.cardElevated,
                        borderColor: checked ? colors.primaryBorder : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontWeight: '700', color: checked ? colors.onPrimarySoft : colors.inkMuted }}>
                      {lbl as string}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {game.id === 'odd_even' && (
              <View style={styles.checkRow}>
                {(['ODD', 'EVEN'] as const).map((choice) => (
                  <Pressable
                    key={choice}
                    onPress={() => setOddEvenChoice(choice)}
                    style={[
                      styles.checkPill,
                      {
                        backgroundColor: oddEvenChoice === choice ? colors.primarySoft : colors.cardElevated,
                        borderColor: oddEvenChoice === choice ? colors.primaryBorder : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ fontWeight: '700', color: oddEvenChoice === choice ? colors.onPrimarySoft : colors.inkMuted }}>
                      {choice === 'ODD' ? 'Odd (1,3,5,7,9)' : 'Even (0,2,4,6,8)'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {game.id === 'red_bracket' && (
              <Pressable
                onPress={() => setAllRedBrackets((v) => !v)}
                style={[
                  styles.checkPill,
                  {
                    backgroundColor: allRedBrackets ? colors.primarySoft : colors.cardElevated,
                    borderColor: allRedBrackets ? colors.primaryBorder : colors.border,
                  },
                ]}
              >
                <Text style={{ fontWeight: '700', color: allRedBrackets ? colors.onPrimarySoft : colors.inkMuted }}>
                  {allRedBrackets ? '✓ All 20 Red Brackets Selected' : 'Tap to Bid on All 20 Red Brackets'}
                </Text>
              </Pressable>
            )}

            {game.id === 'half_sangam' && (
              <Pressable
                onPress={() => setHalfMode((m) => (m === 'PANA_DIGIT' ? 'DIGIT_PANA' : 'PANA_DIGIT'))}
                style={[styles.checkPill, { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder }]}
              >
                <Text style={{ fontWeight: '700', color: colors.onPrimarySoft }}>
                  Mode: {halfMode === 'PANA_DIGIT' ? 'Open Pana × Close Digit (Tap to switch)' : 'Open Digit × Close Pana (Tap to switch)'}
                </Text>
              </Pressable>
            )}

            {game.id === 'choice_pana' ? (
              <View style={styles.tripleRow}>
                {[
                  ['Left', inputA, setInputA],
                  ['Middle', inputB, setInputB],
                  ['Right', inputC, setInputC],
                ].map(([ph, val, setter]) => (
                  <TextInput
                    key={ph as string}
                    value={val as string}
                    onChangeText={(t) => (setter as (v: string) => void)(t.replace(/\D/g, '').slice(0, 1))}
                    keyboardType="number-pad"
                    maxLength={1}
                    placeholder={ph as string}
                    placeholderTextColor={colors.inkMuted}
                    style={[styles.input, { flex: 1, borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
                  />
                ))}
              </View>
            ) : game.id === 'half_sangam' || game.id === 'full_sangam' || game.id === 'digit_based_jodi' ? (
              <View style={styles.tripleRow}>
                <TextInput
                  value={inputA}
                  onChangeText={(t) => setInputA(t.replace(/\D/g, ''))}
                  keyboardType="number-pad"
                  maxLength={game.id === 'digit_based_jodi' ? 1 : game.id === 'half_sangam' && halfMode === 'DIGIT_PANA' ? 1 : 3}
                  placeholder={game.id === 'digit_based_jodi' ? 'Left (0-9)' : game.id === 'half_sangam' && halfMode === 'DIGIT_PANA' ? 'Open Digit' : 'Open Pana'}
                  placeholderTextColor={colors.inkMuted}
                  style={[styles.input, { flex: 1, borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
                />
                <TextInput
                  value={inputB}
                  onChangeText={(t) => setInputB(t.replace(/\D/g, ''))}
                  keyboardType="number-pad"
                  maxLength={game.id === 'digit_based_jodi' ? 1 : game.id === 'half_sangam' && halfMode === 'PANA_DIGIT' ? 1 : 3}
                  placeholder={game.id === 'digit_based_jodi' ? 'Right (0-9)' : game.id === 'half_sangam' && halfMode === 'PANA_DIGIT' ? 'Close Digit' : 'Close Pana'}
                  placeholderTextColor={colors.inkMuted}
                  style={[styles.input, { flex: 1, borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
                />
              </View>
            ) : game.id !== 'odd_even' && !(game.id === 'red_bracket' && allRedBrackets) ? (
              <TextInput
                value={inputA}
                onChangeText={setInputA}
                keyboardType={game.id.includes('bulk') ? 'numbers-and-punctuation' : 'number-pad'}
                placeholder={
                  game.id.includes('motor')
                    ? 'Enter 4–10 unique digits (e.g. 1234)'
                    : game.id.includes('bulk')
                    ? 'Separate multiple numbers by comma or space'
                    : game.id === 'two_digit_panel'
                    ? 'Enter 2 digits (e.g. 12)'
                    : game.id.includes('jodi') || game.id === 'red_bracket'
                    ? 'Enter 2-digit number (00-99)'
                    : game.id === 'sp_dp_tp'
                    ? 'Enter single digit (0-9)'
                    : 'Enter 3-digit Pana (e.g. 123)'
                }
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
              />
            ) : null}

            <View style={styles.pointsAddRow}>
              <TextInput
                value={points}
                onChangeText={(t) => setPoints(t.replace(/\D/g, ''))}
                keyboardType="number-pad"
                placeholder="Points (₹5–₹50000)"
                placeholderTextColor={colors.inkMuted}
                style={[styles.input, { flex: 1, borderColor: colors.border, color: colors.inkPrimary, backgroundColor: colors.cardElevated }]}
              />
              <AppButton title="Add Bid" icon={<Plus color={colors.onPrimary} size={18} />} onPress={handleAddBid} />
            </View>
          </Card>
        )}

        {/* Queued Bids Preview */}
        {game.id !== 'single_digit' && queued.length > 0 && (
          <Card style={{ gap: 10 }}>
            <Text style={[styles.listTitle, { color: colors.inkPrimary }]}>Added Bids ({queued.length})</Text>
            {queued.map((q) => (
              <View key={q.key} style={[styles.queueRow, { borderBottomColor: colors.border }]}>
                <View>
                  <Text style={{ fontWeight: '800', fontSize: 15, color: colors.inkPrimary, fontVariant: ['tabular-nums'] }}>
                    {q.digit}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.inkMuted }}>
                    {q.gameType} · {q.session} · Win est. ₹{gamePayout(q.amount, q.gameType, rates)}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontWeight: '800', color: colors.successStrong, fontVariant: ['tabular-nums'] }}>
                    ₹{q.amount}
                  </Text>
                  <Pressable
                    onPress={() => setQueued((p) => p.filter((x) => x.key !== q.key))}
                    hitSlop={10}
                    accessibilityLabel="Remove bid"
                  >
                    <Trash2 color={colors.danger} size={18} />
                  </Pressable>
                </View>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      {/* Bottom Sticky Totals Bar */}
      <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <View>
          <Text style={{ fontSize: 12, color: colors.inkMuted }}>Entries: {activeEntries.length}</Text>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.inkPrimary, fontVariant: ['tabular-nums'] }}>
            Total ₹{pointsDecimal(totalMinor)}
          </Text>
        </View>
        <AppButton
          title="Review & Submit"
          variant="success"
          disabled={activeEntries.length === 0 || totalMinor <= 0}
          icon={<ClipboardCheck color={colors.onSuccess} size={18} />}
          onPress={() => setReviewOpen(true)}
        />
      </View>

      {/* Review & Submit Modal */}
      <Modal visible={reviewOpen} transparent animationType="slide" onRequestClose={() => setReviewOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: colors.card }]}>
            <Text style={[styles.modalTitle, { color: colors.inkPrimary }]}>Review Your Entries</Text>
            <Text style={{ fontSize: 12, color: colors.inkMuted }}>
              {market.market_name} · {game.name} ({session})
            </Text>

            <View style={[styles.balPreviewBox, { backgroundColor: colors.cardElevated, borderColor: colors.borderSubtle }]}>
              <View style={styles.balPreviewRow}>
                <Text style={{ color: colors.inkMuted }}>Total Stake</Text>
                <Text style={{ fontWeight: '800', color: colors.accentBlue, fontVariant: ['tabular-nums'] }}>
                  ₹{pointsDecimal(totalMinor)}
                </Text>
              </View>
              <View style={styles.balPreviewRow}>
                <Text style={{ color: colors.inkMuted }}>Available Balance</Text>
                <Text style={{ fontWeight: '700', color: colors.inkPrimary, fontVariant: ['tabular-nums'] }}>
                  ₹{user?.walletBalance ?? '0.00'}
                </Text>
              </View>
              <View style={styles.balPreviewRow}>
                <Text style={{ color: colors.inkMuted }}>Remaining After Submit</Text>
                <Text
                  style={{
                    fontWeight: '800',
                    color: remainingAfterMinor >= 0 ? colors.successStrong : colors.danger,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {remainingAfterMinor >= 0 ? `₹${pointsDecimal(remainingAfterMinor)}` : 'Insufficient balance'}
                </Text>
              </View>
            </View>

            <View style={styles.modalActions}>
              <AppButton title="Edit" variant="outline" onPress={() => setReviewOpen(false)} style={{ flex: 1 }} />
              <AppButton
                title="Confirm & Submit"
                variant="success"
                loading={submitting}
                disabled={remainingAfterMinor < 0}
                icon={<CheckCircle2 color={colors.onSuccess} size={18} />}
                onPress={submitConfirmedBids}
                style={{ flex: 1.5 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { height: 62, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 12 },
  body: { padding: 16, gap: 14 },
  sessionRow: { flexDirection: 'row', gap: 10 },
  sessionBtn: { flex: 1, minHeight: 48, borderRadius: 9999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  sdGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sdCell: { width: '48%', flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, padding: 8, gap: 8 },
  sdDigitBadge: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  sdDigitTxt: { fontSize: 17, fontWeight: '800' },
  sdInput: { flex: 1, fontSize: 15, fontWeight: '700', height: 40 },
  inputCard: { gap: 12 },
  checkRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  checkPill: { minHeight: 42, paddingHorizontal: 14, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  tripleRow: { flexDirection: 'row', gap: 8 },
  input: { height: 50, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, fontSize: 15 },
  pointsAddRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  listTitle: { fontSize: 15, fontWeight: '800' },
  queueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1 },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, gap: 14 },
  modalTitle: { fontSize: 20, fontWeight: '800' },
  balPreviewBox: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  balPreviewRow: { flexDirection: 'row', justifyContent: 'space-between', fontSize: 14 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
});
