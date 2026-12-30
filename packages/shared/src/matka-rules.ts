export type GameRateKey = 'sd' | 'jd' | 'rb' | 'sp' | 'dp' | 'tp' | 'hs' | 'fs';

export type GameRatesMap = Record<GameRateKey, string>;

export type GameCategory = 'core' | 'panna' | 'sangam' | 'bulk';

export interface MarketGameDefinition {
  id: string;
  name: string;
  rateKey: GameRateKey;
  category: GameCategory;
  accentColor: string;
  isRedBorder: boolean;
  requiresBothSessions: boolean;
}

export const DEFAULT_GAME_RATES: GameRatesMap = {
  sd: '10 ka 95',
  jd: '10 ka 950',
  rb: '10 ka 950',
  sp: '10 ka 1450',
  dp: '10 ka 2900',
  tp: '10 ka 7000',
  hs: '10 ka 10000',
  fs: '10 ka 100000',
};

export const RED_BRACKETS = [
  '00', '11', '22', '33', '44', '55', '66', '77', '88', '99',
  '05', '50', '16', '61', '27', '72', '38', '83', '49', '94',
] as const;

export const MARKET_GAME_TYPES: MarketGameDefinition[] = [
  { id: 'single_digit', name: 'Single Digit', rateKey: 'sd', category: 'core', accentColor: '#6B21A8', isRedBorder: false, requiresBothSessions: false },
  { id: 'single_digit_bulk', name: 'Single Digit Bulk', rateKey: 'sd', category: 'bulk', accentColor: '#2563EB', isRedBorder: false, requiresBothSessions: false },
  { id: 'jodi_digit', name: 'Jodi Digit', rateKey: 'jd', category: 'core', accentColor: '#0891B2', isRedBorder: true, requiresBothSessions: true },
  { id: 'jodi_digit_bulk', name: 'Jodi Digit Bulk', rateKey: 'jd', category: 'bulk', accentColor: '#9333EA', isRedBorder: true, requiresBothSessions: true },
  { id: 'single_pana', name: 'Single Pana', rateKey: 'sp', category: 'panna', accentColor: '#10B981', isRedBorder: false, requiresBothSessions: false },
  { id: 'single_pana_bulk', name: 'Single Pana Bulk', rateKey: 'sp', category: 'bulk', accentColor: '#06B6D4', isRedBorder: false, requiresBothSessions: false },
  { id: 'double_pana', name: 'Double Pana', rateKey: 'dp', category: 'panna', accentColor: '#7C3AED', isRedBorder: false, requiresBothSessions: false },
  { id: 'double_pana_bulk', name: 'Double Pana Bulk', rateKey: 'dp', category: 'bulk', accentColor: '#3B82F6', isRedBorder: false, requiresBothSessions: false },
  { id: 'sp_motor', name: 'SP Motor', rateKey: 'sp', category: 'bulk', accentColor: '#F97316', isRedBorder: false, requiresBothSessions: false },
  { id: 'dp_motor', name: 'DP Motor', rateKey: 'dp', category: 'bulk', accentColor: '#65A30D', isRedBorder: false, requiresBothSessions: false },
  { id: 'group_jodi', name: 'Group Jodi', rateKey: 'jd', category: 'core', accentColor: '#D97706', isRedBorder: true, requiresBothSessions: true },
  { id: 'sp_dp_tp', name: 'SP DP TP', rateKey: 'sp', category: 'panna', accentColor: '#0EA5E9', isRedBorder: false, requiresBothSessions: false },
  { id: 'odd_even', name: 'Odd Even', rateKey: 'sd', category: 'core', accentColor: '#4F46E5', isRedBorder: false, requiresBothSessions: false },
  { id: 'red_bracket', name: 'Red Bracket', rateKey: 'rb', category: 'core', accentColor: '#EF4444', isRedBorder: true, requiresBothSessions: true },
  { id: 'digit_based_jodi', name: 'Digit Based Jodi', rateKey: 'jd', category: 'core', accentColor: '#A855F7', isRedBorder: true, requiresBothSessions: true },
  { id: 'choice_pana', name: 'Choice Pana', rateKey: 'sp', category: 'panna', accentColor: '#2563EB', isRedBorder: false, requiresBothSessions: false },
  { id: 'panel_group', name: 'Panel Group', rateKey: 'sp', category: 'panna', accentColor: '#059669', isRedBorder: false, requiresBothSessions: false },
  { id: 'two_digit_panel', name: 'Two Digit Panel (CP,SR)', rateKey: 'sp', category: 'panna', accentColor: '#8B5CF6', isRedBorder: false, requiresBothSessions: false },
  { id: 'triple_pana', name: 'Triple Pana', rateKey: 'tp', category: 'panna', accentColor: '#EA580C', isRedBorder: false, requiresBothSessions: false },
  { id: 'half_sangam', name: 'Half Sangam', rateKey: 'hs', category: 'sangam', accentColor: '#65A30D', isRedBorder: true, requiresBothSessions: true },
  { id: 'full_sangam', name: 'Full Sangam', rateKey: 'fs', category: 'sangam', accentColor: '#0D9488', isRedBorder: true, requiresBothSessions: true },
];

const MATKA_DIGITS_ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const;

export function matkaDigitRank(ch: string): number {
  return ch === '0' ? 10 : Number(ch);
}

/**
 * Generates all 120 canonical Single Pannas, 90 Double Pannas, and 10 Triple Pannas.
 */
export const ALL_SINGLE_PANNAS: readonly string[] = (() => {
  const out: string[] = [];
  for (let i = 0; i < MATKA_DIGITS_ORDER.length; i++) {
    for (let j = i + 1; j < MATKA_DIGITS_ORDER.length; j++) {
      for (let k = j + 1; k < MATKA_DIGITS_ORDER.length; k++) {
        out.push(`${MATKA_DIGITS_ORDER[i]}${MATKA_DIGITS_ORDER[j]}${MATKA_DIGITS_ORDER[k]}`);
      }
    }
  }
  return out;
})();

export const ALL_DOUBLE_PANNAS: readonly string[] = (() => {
  const out: string[] = [];
  for (let i = 0; i < MATKA_DIGITS_ORDER.length; i++) {
    for (let j = i + 1; j < MATKA_DIGITS_ORDER.length; j++) {
      const a = MATKA_DIGITS_ORDER[i];
      const b = MATKA_DIGITS_ORDER[j];
      out.push(`${a}${a}${b}`);
      out.push(`${a}${b}${b}`);
    }
  }
  return out.sort((x, y) => {
    for (let idx = 0; idx < 3; idx++) {
      const d = matkaDigitRank(x[idx]) - matkaDigitRank(y[idx]);
      if (d !== 0) return d;
    }
    return 0;
  });
})();

export const ALL_TRIPLE_PANNAS: readonly string[] = MATKA_DIGITS_ORDER.map((d) => `${d}${d}${d}`);

export const ALL_SINGLE_PANNA_SET = new Set<string>(ALL_SINGLE_PANNAS);
export const ALL_DOUBLE_PANNA_SET = new Set<string>(ALL_DOUBLE_PANNAS);
export const ALL_TRIPLE_PANNA_SET = new Set<string>(ALL_TRIPLE_PANNAS);

export function pointsMinor(value: string | number): number {
  const str = typeof value === 'number' ? String(value) : value;
  const match = /^(0|[1-9][0-9]{0,7})(?:\.([0-9]{1,2}))?$/.exec(str);
  if (!match) {
    throw new Error('Use points with at most two decimal places.');
  }
  const major = Number(match[1]);
  const minor = Number((match[2] ?? '').padEnd(2, '0'));
  return major * 100 + minor;
}

export function pointsDecimal(minor: number): string {
  if (!Number.isInteger(minor) || minor < 0 || minor > 9_999_999_999) {
    throw new Error('Points exceed the supported balance.');
  }
  const whole = Math.floor(minor / 100);
  const cents = String(minor % 100).padStart(2, '0');
  return `${whole}.${cents}`;
}

export function parseGameRate(value: string): [number, number] {
  const match = /^\s*([0-9]+(?:\.[0-9]{1,2})?)\s+ka\s+([0-9]+(?:\.[0-9]{1,2})?)\s*$/i.exec(value);
  if (!match) {
    throw new Error('Use a rate such as 10 ka 95.');
  }
  const base = pointsMinor(match[1]);
  const credit = pointsMinor(match[2]);
  if (base <= 0 || credit <= 0 || credit > 1_000_000_000) {
    throw new Error('Rate values must be positive and within the supported limit.');
  }
  return [base, credit];
}

export function gameRateKey(game: string): GameRateKey {
  const g = game.toLowerCase().trim();
  if (g.includes('single digit') || g === 'odd even') return 'sd';
  if (g === 'red bracket') return 'rb';
  if (g.includes('jodi')) return 'jd';
  if (/^single pan(?:a|na)(?: bulk)?$/.test(g) || g === 'panel group' || g === 'sp motor' || g === 'choice pana' || g === 'two digit panel (cp,sr)') return 'sp';
  if (/^double pan(?:a|na)(?: bulk)?$/.test(g) || g === 'dp motor') return 'dp';
  if (/^triple pan(?:a|na)$/.test(g)) return 'tp';
  if (g === 'half sangam') return 'hs';
  if (g === 'full sangam') return 'fs';
  throw new Error(`Settlement rules are unavailable for game "${game}".`);
}

export function gamePayoutMinor(amountMinor: number, game: string, rates: GameRatesMap): number {
  const key = gameRateKey(game);
  const [base, credit] = parseGameRate(rates[key]);
  const product = BigInt(amountMinor) * BigInt(credit);
  const baseBig = BigInt(base);
  const quotient = product / baseBig;
  const remainder = product % baseBig;
  const rounded = quotient + (remainder * 2n >= baseBig ? 1n : 0n);
  if (rounded > 9_999_999_999n) {
    throw new Error('Payout exceeds supported balance.');
  }
  return Number(rounded);
}

export function gamePayout(amount: string | number, game: string, rates: GameRatesMap): string {
  return pointsDecimal(gamePayoutMinor(pointsMinor(amount), game, rates));
}

export function bidReadyForSettlement(game: string, session: string, openOnly: boolean): boolean {
  const key = gameRateKey(game);
  return !openOnly || (session.toUpperCase() === 'OPEN' && !(['jd', 'rb', 'hs', 'fs'] as GameRateKey[]).includes(key));
}

export function calculateAnkDigit(panna: string): string | null {
  if (!/^[0-9]{3}$/.test(panna)) return null;
  const sum = Number(panna[0]) + Number(panna[1]) + Number(panna[2]);
  return String(sum % 10);
}

export function checkBidWin(
  gameType: string,
  session: string,
  digit: string,
  openAnk: string | null,
  openPanna: string | null,
  closeAnk: string | null,
  closePanna: string | null,
  jodi: string | null
): boolean {
  const gt = gameType.toLowerCase().trim();
  const sess = session.toUpperCase().trim();
  const d = digit.trim();

  if (gt.includes('single digit')) {
    if (sess === 'OPEN' && openAnk !== null) return d === openAnk;
    if (sess === 'CLOSE' && closeAnk !== null) return d === closeAnk;
    return false;
  }

  if (gt.includes('odd even') || gt.includes('odd_even')) {
    const ank = sess === 'OPEN' ? openAnk : closeAnk;
    if (ank === null) return false;
    const isOdd = Number(ank) % 2 !== 0;
    const up = d.toUpperCase();
    if (up === 'ODD') return isOdd;
    if (up === 'EVEN') return !isOdd;
    if (/^[0-9]$/.test(d)) return Number(d) === Number(ank);
    return false;
  }

  if (gt.includes('jodi') || gt.includes('red bracket')) {
    return Boolean(jodi && jodi.length === 2 && !jodi.includes('*') && d === jodi);
  }

  if (
    gt.includes('single pana') || gt.includes('single panna') ||
    gt.includes('double pana') || gt.includes('double panna') ||
    gt.includes('triple pana') || gt.includes('triple panna') ||
    gt.includes('panel group') || gt.includes('motor') ||
    gt.includes('choice pana') || gt.includes('two digit panel')
  ) {
    if (sess === 'OPEN' && openPanna && openPanna !== '***') return d === openPanna;
    if (sess === 'CLOSE' && closePanna && closePanna !== '***') return d === closePanna;
    return false;
  }

  if (gt.includes('half sangam')) {
    const normalized = d.replace(/\s*[×x*]\s*/gi, '*');
    if (openPanna && openPanna !== '***' && closeAnk !== null && normalized === `${openPanna}*${closeAnk}`) {
      return true;
    }
    if (openAnk !== null && closePanna && closePanna !== '***' && normalized === `${openAnk}*${closePanna}`) {
      return true;
    }
    return false;
  }

  if (gt.includes('full sangam')) {
    if (openPanna && closePanna && openPanna !== '***' && closePanna !== '***') {
      return d.replace(/\s*[×x*]\s*/gi, '*') === `${openPanna}*${closePanna}`;
    }
    return false;
  }

  return false;
}

export function validateSingleBidSelection(gameType: string, digit: string): string | null {
  const gt = gameType.toLowerCase().trim();
  const d = digit.trim();

  if (gt.includes('single digit') || gt === 'odd even') {
    return /^[0-9]$/.test(d) ? null : 'Digit must be between 0 and 9.';
  }
  if (gt.includes('jodi') || gt === 'red bracket') {
    return /^[0-9]{2}$/.test(d) ? null : 'Jodi must be exactly 2 digits (00-99).';
  }
  if (gt === 'half sangam') {
    return /^([0-9]{3}\s*[*x×]\s*[0-9]|[0-9]\s*[*x×]\s*[0-9]{3})$/i.test(d)
      ? null
      : 'Half Sangam must be Pana × Ank or Ank × Pana.';
  }
  if (gt === 'full sangam') {
    return /^[0-9]{3}\s*[*x×]\s*[0-9]{3}$/i.test(d)
      ? null
      : 'Full Sangam must be Open Pana × Close Pana.';
  }
  if (gt.includes('single pan')) {
    if (!/^[0-9]{3}$/.test(d) || new Set(d).size !== 3) {
      return 'Single Pana must be 3 distinct digits.';
    }
    return null;
  }
  if (gt.includes('double pan')) {
    if (!/^[0-9]{3}$/.test(d) || new Set(d).size !== 2) {
      return 'Double Pana must have exactly 2 matching digits.';
    }
    return null;
  }
  if (gt.includes('triple pan')) {
    if (!/^[0-9]{3}$/.test(d) || new Set(d).size !== 1) {
      return 'Triple Pana must be 3 identical digits (e.g. 777).';
    }
    return null;
  }
  if (gt.includes('pana') || gt.includes('panna') || gt.includes('panel') || gt.includes('motor')) {
    return /^[0-9]{3}$/.test(d) ? null : 'Pana must be exactly 3 digits.';
  }
  return 'Unsupported game type.';
}

/**
 * Expansion helpers for Motor / Group / Bulk / Choice Matka games so every
 * submitted bid maps to valid concrete server-settled digits or pannas.
 */
export function expandMotorPannas(digitsInput: string, mode: 'SP' | 'DP'): string[] {
  const unique = Array.from(new Set(digitsInput.replace(/\D/g, '').split('')));
  if (unique.length < 4) return [];
  const allowed = new Set(unique);
  const pool = mode === 'SP' ? ALL_SINGLE_PANNAS : ALL_DOUBLE_PANNAS;
  return pool.filter((p) => allowed.has(p[0]) && allowed.has(p[1]) && allowed.has(p[2]));
}

export function expandSpDpTpByAnk(ankDigit: string, types: { sp?: boolean; dp?: boolean; tp?: boolean }): Array<{ gameType: string; digit: string }> {
  if (!/^[0-9]$/.test(ankDigit)) return [];
  const out: Array<{ gameType: string; digit: string }> = [];
  if (types.sp) {
    for (const p of ALL_SINGLE_PANNAS) {
      if (calculateAnkDigit(p) === ankDigit) out.push({ gameType: 'Single Pana', digit: p });
    }
  }
  if (types.dp) {
    for (const p of ALL_DOUBLE_PANNAS) {
      if (calculateAnkDigit(p) === ankDigit) out.push({ gameType: 'Double Pana', digit: p });
    }
  }
  if (types.tp) {
    for (const p of ALL_TRIPLE_PANNAS) {
      if (calculateAnkDigit(p) === ankDigit) out.push({ gameType: 'Triple Pana', digit: p });
    }
  }
  return out;
}

export function expandChoicePannas(
  left: string,
  middle: string,
  right: string,
  types: { sp?: boolean; dp?: boolean; tp?: boolean }
): Array<{ gameType: string; digit: string }> {
  const match = (p: string) =>
    (!left || p[0] === left) && (!middle || p[1] === middle) && (!right || p[2] === right);
  const out: Array<{ gameType: string; digit: string }> = [];
  if (types.sp) ALL_SINGLE_PANNAS.filter(match).forEach((p) => out.push({ gameType: 'Single Pana', digit: p }));
  if (types.dp) ALL_DOUBLE_PANNAS.filter(match).forEach((p) => out.push({ gameType: 'Double Pana', digit: p }));
  if (types.tp) ALL_TRIPLE_PANNAS.filter(match).forEach((p) => out.push({ gameType: 'Triple Pana', digit: p }));
  return out;
}

export function expandGroupJodi(jodi: string): string[] {
  if (!/^[0-9]{2}$/.test(jodi)) return [];
  const a = Number(jodi[0]);
  const b = Number(jodi[1]);
  const cutA = (a + 5) % 10;
  const cutB = (b + 5) % 10;
  const candidates = [
    `${a}${b}`, `${a}${cutB}`, `${cutA}${b}`, `${cutA}${cutB}`,
    `${b}${a}`, `${cutB}${a}`, `${b}${cutA}`, `${cutB}${cutA}`,
  ];
  return Array.from(new Set(candidates));
}

export function expandPanelGroup(panna: string): Array<{ gameType: string; digit: string }> {
  if (!/^[0-9]{3}$/.test(panna)) return [];
  const familyDigits = Array.from(panna).map((d) => [d, String((Number(d) + 5) % 10)]);
  const results = new Set<string>();
  for (const d0 of familyDigits[0]) {
    for (const d1 of familyDigits[1]) {
      for (const d2 of familyDigits[2]) {
        const sorted = [d0, d1, d2].sort((x, y) => matkaDigitRank(x) - matkaDigitRank(y)).join('');
        results.add(sorted);
      }
    }
  }
  return Array.from(results).map((p) => {
    const uniq = new Set(p).size;
    return {
      gameType: uniq === 3 ? 'Single Pana' : uniq === 2 ? 'Double Pana' : 'Triple Pana',
      digit: p,
    };
  });
}

export function expandTwoDigitPanel(twoDigits: string): Array<{ gameType: string; digit: string }> {
  if (!/^[0-9]{2}$/.test(twoDigits)) return [];
  const d1 = twoDigits[0];
  const d2 = twoDigits[1];
  const filterPool = (pool: readonly string[]) =>
    pool.filter((p) => p.includes(d1) && p.includes(d2) && (d1 !== d2 || p.split(d1).length - 1 >= 2));
  return [
    ...filterPool(ALL_SINGLE_PANNAS).map((digit) => ({ gameType: 'Single Pana', digit })),
    ...filterPool(ALL_DOUBLE_PANNAS).map((digit) => ({ gameType: 'Double Pana', digit })),
  ];
}
