import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { ArrowLeft, CheckCircle2, ClipboardCheck, Dice2, Plus, Trash2 } from 'lucide-react-native';
import {
  DEFAULT_GAME_RATES,
  MARKET_GAME_TYPES,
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
import { AppButton, AppSelectField, AppTextField, Card, StatusBadge } from '../components/UiPrimitives';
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
  const initialGame = route.params.game as MarketGameDefinition;
  const { colors } = useAppTheme();
  const { user, accessToken, bootstrap, updateLocalBalance } = useAuth();

  const [game, setGame] = useState<MarketGameDefinition>(initialGame);

  const initialSession: 'OPEN' | 'CLOSE' =
    initialGame.requiresBothSessions || !market.availability.openAllowed ? 'CLOSE' : 'OPEN';
  const [session, setSession] = useState<'OPEN' | 'CLOSE'>(initialSession);
  const [queued, setQueued] = useState<QueuedBid[]>([]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [sdGrid, setSdGrid] = useState<Record<string, string>>({});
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
  const allGames = bootstrap?.games ?? MARKET_GAME_TYPES;

  function handleSelectGame(gameId: string) {
    const next = allGames.find((g) => g.id === gameId);
    if (!next) return;
    setGame(next);
    setInputA('');
    setInputB('');
    setInputC('');
    if (next.requiresBothSessions || !market.availability.openAllowed) {
      setSession('CLOSE');
    }
  }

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
  const sdRows = useMemo(() => {
    const pairs: Array<[string, string]> = [];
    for (let i = 0; i < 10; i += 2) {
      pairs.push([String(i), String(i + 1)]);
    }
    return pairs;
  }, []);

  const digitLabel = game.id.includes('motor')
    ? 'Unique Digits (4–10)'
    : game.id.includes('bulk')
    ? 'Numbers (comma or space separated)'
    : game.id === 'two_digit_panel'
    ? 'Two-Digit Code'
    : game.id.includes('jodi') || game.id === 'red_bracket'
    ? 'Two-Digit Number (00–99)'
    : game.id === 'sp_dp_tp'
    ? 'Single Digit (0–9)'
    : 'Three-Digit Pana';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <View style={[styles.header, { backgroundColor: colors.canvas }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Back">
          <ArrowLeft color={colors.inkPrimary} size={22} />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.title, { color: colors.inkPrimary }]} numberOfLines={1}>
            {game.name}
          </Text>
          <Text style={[styles.sub, { color: colors.inkMuted }]} numberOfLines={1}>
            {market.market_name} · {rates[game.rateKey] ?? '10 ka 95'}
          </Text>
        </View>
        <StatusBadge label={`₹${user?.walletBalance ?? '0.00'}`} tone="primary" />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {/* Quick Game Switcher Dropdown + Session Picker Row */}
          <Card style={styles.controlCard}>
            <AppSelectField
              label="Game Type"
              title="Switch Game Type"
              value={game.id}
              leadingIcon={<Dice2 color={colors.accentBlue} size={18} />}
              options={allGames.map((g) => ({
                value: g.id,
                label: g.name,
                subtitle: `Win Rate: ${rates[g.rateKey] ?? '10 ka 95'}`,
              }))}
              onSelect={handleSelectGame}
            />

            {!game.requiresBothSessions && (
              <AppSelectField
                label="Market Session"
                title="Select Session"
                value={session}
                options={[
                  {
                    value: 'OPEN',
                    label: market.availability.openAllowed ? 'OPEN SESSION' : 'OPEN SESSION (Closed)',
                    subtitle: `Starts at ${market.open_time} IST`,
                  },
                  {
                    value: 'CLOSE',
                    label: market.availability.closeAllowed ? 'CLOSE SESSION' : 'CLOSE SESSION (Closed)',
                    subtitle: `Ends at ${market.close_time} IST`,
                  },
                ]}
                onSelect={(val) => {
                  const s = val as 'OPEN' | 'CLOSE';
                  const ok = s === 'OPEN' ? market.availability.openAllowed : market.availability.closeAllowed;
                  if (!ok) {
                    Alert.alert('Session Closed', `${s} session bidding has ended for ${market.market_name}.`);
                    return;
                  }
                  setSession(s);
                }}
              />
            )}
          </Card>

          {/* Game Inputs */}
          {game.id === 'single_digit' ? (
            <View style={styles.sdRows}>
              {sdRows.map(([left, right]) => (
                <View key={left} style={styles.sdPairRow}>
                  {[left, right].map((digit) => (
                    <View
                      key={digit}
                      style={[styles.sdCell, { backgroundColor: colors.card, borderColor: colors.borderSubtle }]}
                    >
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
              ))}
            </View>
          ) : (
            <Card style={styles.inputCard}>
              {(game.id === 'sp_dp_tp' || game.id === 'choice_pana') && (
                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.inkBody }}>Include Pana Types</Text>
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
                </View>
              )}

              {game.id === 'odd_even' && (
                <AppSelectField
                  label="Odd / Even Selection"
                  value={oddEvenChoice}
                  options={[
                    { value: 'ODD', label: 'Odd Digits (1, 3, 5, 7, 9)', subtitle: 'Expands into 5 Single Digit entries' },
                    { value: 'EVEN', label: 'Even Digits (0, 2, 4, 6, 8)', subtitle: 'Expands into 5 Single Digit entries' },
                  ]}
                  onSelect={(v) => setOddEvenChoice(v as 'ODD' | 'EVEN')}
                />
              )}

              {game.id === 'red_bracket' && (
                <AppSelectField
                  label="Red Bracket Mode"
                  value={allRedBrackets ? 'ALL' : 'SINGLE'}
                  options={[
                    { value: 'SINGLE', label: 'Single Red Bracket', subtitle: 'Enter a specific 2-digit red bracket' },
                    { value: 'ALL', label: 'All 20 Red Brackets', subtitle: 'Generates all 20 half/full red brackets at once' },
                  ]}
                  onSelect={(v) => setAllRedBrackets(v === 'ALL')}
                />
              )}

              {game.id === 'half_sangam' && (
                <AppSelectField
                  label="Half Sangam Format"
                  value={halfMode}
                  options={[
                    { value: 'PANA_DIGIT', label: 'Open Pana × Close Digit' },
                    { value: 'DIGIT_PANA', label: 'Open Digit × Close Pana' },
                  ]}
                  onSelect={(v) => setHalfMode(v as 'PANA_DIGIT' | 'DIGIT_PANA')}
                />
              )}

              {game.id === 'choice_pana' ? (
                <View style={styles.tripleRow}>
                  {[
                    ['Left', inputA, setInputA],
                    ['Middle', inputB, setInputB],
                    ['Right', inputC, setInputC],
                  ].map(([ph, val, setter]) => (
                    <AppTextField
                      key={ph as string}
                      label={ph as string}
                      value={val as string}
                      onChangeText={(t) => (setter as (v: string) => void)(t.replace(/\D/g, '').slice(0, 1))}
                      keyboardType="number-pad"
                      maxLength={1}
                      placeholder="0–9"
                      containerStyle={{ flex: 1 }}
                    />
                  ))}
                </View>
              ) : game.id === 'half_sangam' || game.id === 'full_sangam' || game.id === 'digit_based_jodi' ? (
                <View style={styles.tripleRow}>
                  <AppTextField
                    label={
                      game.id === 'digit_based_jodi'
                        ? 'Left (0–9)'
                        : game.id === 'half_sangam' && halfMode === 'DIGIT_PANA'
                        ? 'Open Digit'
                        : 'Open Pana'
                    }
                    value={inputA}
                    onChangeText={(t) => setInputA(t.replace(/\D/g, ''))}
                    keyboardType="number-pad"
                    maxLength={
                      game.id === 'digit_based_jodi' ? 1 : game.id === 'half_sangam' && halfMode === 'DIGIT_PANA' ? 1 : 3
                    }
                    placeholder={
                      game.id === 'digit_based_jodi' || (game.id === 'half_sangam' && halfMode === 'DIGIT_PANA')
                        ? '0–9'
                        : 'e.g. 123'
                    }
                    containerStyle={{ flex: 1 }}
                  />
                  <AppTextField
                    label={
                      game.id === 'digit_based_jodi'
                        ? 'Right (0–9)'
                        : game.id === 'half_sangam' && halfMode === 'PANA_DIGIT'
                        ? 'Close Digit'
                        : 'Close Pana'
                    }
                    value={inputB}
                    onChangeText={(t) => setInputB(t.replace(/\D/g, ''))}
                    keyboardType="number-pad"
                    maxLength={
                      game.id === 'digit_based_jodi' ? 1 : game.id === 'half_sangam' && halfMode === 'PANA_DIGIT' ? 1 : 3
                    }
                    placeholder={
                      game.id === 'digit_based_jodi' || (game.id === 'half_sangam' && halfMode === 'PANA_DIGIT')
                        ? '0–9'
                        : 'e.g. 456'
                    }
                    containerStyle={{ flex: 1 }}
                  />
                </View>
              ) : game.id !== 'odd_even' && !(game.id === 'red_bracket' && allRedBrackets) ? (
                <AppTextField
                  label={digitLabel}
                  value={inputA}
                  onChangeText={setInputA}
                  keyboardType={game.id.includes('bulk') ? 'numbers-and-punctuation' : 'number-pad'}
                  placeholder={
                    game.id.includes('motor')
                      ? 'e.g. 1234'
                      : game.id.includes('bulk')
                      ? 'Separate with comma or space'
                      : game.id === 'two_digit_panel'
                      ? 'e.g. 12'
                      : game.id.includes('jodi') || game.id === 'red_bracket'
                      ? '00–99'
                      : game.id === 'sp_dp_tp'
                      ? '0–9'
                      : 'e.g. 123'
                  }
                />
              ) : null}

              <View style={styles.pointsAddRow}>
                <AppTextField
                  label="Points per Entry (₹5–₹50,000)"
                  prefixText="₹"
                  value={points}
                  onChangeText={(t) => setPoints(t.replace(/\D/g, ''))}
                  keyboardType="number-pad"
                  placeholder="10"
                  containerStyle={{ flex: 1 }}
                />
                <View style={styles.addBtnAlign}>
                  <AppButton
                    title="Add"
                    icon={<Plus color={colors.onPrimary} size={18} />}
                    onPress={handleAddBid}
                    style={{ minWidth: 106 }}
                  />
                </View>
              </View>
            </Card>
          )}

          {/* Queued Bids Preview */}
          {game.id !== 'single_digit' && queued.length > 0 && (
            <Card style={{ gap: 10 }}>
              <Text style={[styles.listTitle, { color: colors.inkPrimary }]}>Added Bids ({queued.length})</Text>
              {queued.map((q) => (
                <View key={q.key} style={[styles.queueRow, { borderBottomColor: colors.borderSubtle }]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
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
      </KeyboardAvoidingView>

      {/* Bottom Sticky Totals Bar */}
      <View style={[styles.footer, { backgroundColor: colors.card, borderTopColor: colors.borderSubtle }]}>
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
                style={{ flex: 1.4 }}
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
  title: { fontSize: 17, fontWeight: '800' },
  sub: { fontSize: 12 },
  body: { padding: 16, gap: 14, paddingBottom: 24 },
  controlCard: { gap: 12 },
  sdRows: { gap: 10 },
  sdPairRow: { flexDirection: 'row', gap: 10 },
  sdCell: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, padding: 8, gap: 8 },
  sdDigitBadge: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  sdDigitTxt: { fontSize: 17, fontWeight: '800' },
  sdInput: { flex: 1, minWidth: 0, fontSize: 15, fontWeight: '700', height: 42 },
  inputCard: { gap: 14 },
  checkRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  checkPill: { minHeight: 44, paddingHorizontal: 16, borderRadius: 9999, borderWidth: 1, justifyContent: 'center' },
  tripleRow: { flexDirection: 'row', gap: 10 },
  pointsAddRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-end' },
  addBtnAlign: { paddingBottom: 1 },
  listTitle: { fontSize: 15, fontWeight: '800' },
  queueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, gap: 10 },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, gap: 14 },
  modalTitle: { fontSize: 20, fontWeight: '800' },
  balPreviewBox: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  balPreviewRow: { flexDirection: 'row', justifyContent: 'space-between', fontSize: 14 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
});
