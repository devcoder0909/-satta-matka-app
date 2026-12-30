const IST_OFFSET_MS = 330 * 60 * 1000;

export function nowIstDateStr(nowMs = Date.now()): string {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const d = String(ist.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseTime12hToMinutes(timeStr: string): number | null {
  const m = /^\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*$/i.exec(timeStr);
  if (!m) return null;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  const ampm = m[3].toUpperCase();
  if (hh < 1 || hh > 12 || mm < 0 || mm > 59) return null;
  if (ampm === 'AM' && hh === 12) hh = 0;
  if (ampm === 'PM' && hh !== 12) hh += 12;
  return hh * 60 + mm;
}

export function istMinutesOfDay(nowMs = Date.now()): number {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  return ist.getUTCHours() * 60 + ist.getUTCMinutes();
}

export interface MarketScheduleInput {
  status: string;
  open_time: string;
  close_time: string;
  result: string;
}

export function getMarketAvailability(market: MarketScheduleInput, nowMs = Date.now()) {
  const status = market.status.toLowerCase();
  if (status === 'closed') {
    return { openAllowed: false, closeAllowed: false, openDeclared: true, reason: 'Market is closed.' };
  }

  const hasOpenDeclared = /^[0-9]{3}[-_]/.test(market.result);
  const openMin = parseTime12hToMinutes(market.open_time);
  const closeMin = parseTime12hToMinutes(market.close_time);
  const curMin = istMinutesOfDay(nowMs);

  if (openMin === null || closeMin === null) {
    return { openAllowed: !hasOpenDeclared, closeAllowed: true, openDeclared: hasOpenDeclared, reason: null };
  }

  const overnight = closeMin <= openMin;
  const effectiveClose = overnight ? closeMin + 1440 : closeMin;
  const effectiveCur = overnight && curMin < openMin ? curMin + 1440 : curMin;

  const openAllowed = !hasOpenDeclared && effectiveCur < openMin;
  const closeAllowed = effectiveCur < effectiveClose && !(overnight && curMin < openMin && curMin >= closeMin);

  return {
    openAllowed,
    closeAllowed,
    openDeclared: hasOpenDeclared,
    reason: !openAllowed && !closeAllowed ? 'Market session bidding has closed for today.' : null,
  };
}

export function marketBidError(
  market: MarketScheduleInput,
  session: 'OPEN' | 'CLOSE',
  gameType: string,
  nowMs = Date.now()
): string | null {
  if (market.status.toLowerCase() === 'closed') {
    return 'Market is closed for bidding.';
  }
  const gt = gameType.toLowerCase();
  const needsBoth = gt.includes('jodi') || gt.includes('sangam') || gt.includes('bracket');
  const avail = getMarketAvailability(market, nowMs);

  if (avail.openDeclared && (session === 'OPEN' || needsBoth)) {
    return 'Open result is already declared.';
  }
  if ((session === 'OPEN' || needsBoth) && !avail.openAllowed) {
    return 'Open session bidding has closed.';
  }
  if (session === 'CLOSE' && !avail.closeAllowed) {
    return 'Close session bidding has closed.';
  }
  return null;
}
