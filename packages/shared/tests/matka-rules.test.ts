import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_DOUBLE_PANNAS,
  ALL_SINGLE_PANNAS,
  ALL_TRIPLE_PANNAS,
  DEFAULT_GAME_RATES,
  bidReadyForSettlement,
  calculateAnkDigit,
  checkBidWin,
  expandGroupJodi,
  expandMotorPannas,
  expandPanelGroup,
  expandSpDpTpByAnk,
  gamePayout,
  pointsDecimal,
  pointsMinor,
  validateSingleBidSelection,
} from '../src/matka-rules.ts';

test('canonical Matka panna counts match 120/90/10', () => {
  assert.equal(ALL_SINGLE_PANNAS.length, 120);
  assert.equal(ALL_DOUBLE_PANNAS.length, 90);
  assert.equal(ALL_TRIPLE_PANNAS.length, 10);
});

test('minor unit math matches PHP game_rates.php precision', () => {
  assert.equal(pointsMinor('100.50'), 10050);
  assert.equal(pointsDecimal(10050), '100.50');
  assert.equal(gamePayout('10', 'Single Digit', DEFAULT_GAME_RATES), '95.00');
  assert.equal(gamePayout('10', 'Jodi Digit', DEFAULT_GAME_RATES), '950.00');
  assert.equal(gamePayout('10', 'Single Pana', DEFAULT_GAME_RATES), '1450.00');
  assert.equal(gamePayout('10', 'Double Pana', DEFAULT_GAME_RATES), '2900.00');
  assert.equal(gamePayout('10', 'Triple Pana', DEFAULT_GAME_RATES), '7000.00');
  assert.equal(gamePayout('10', 'Half Sangam', DEFAULT_GAME_RATES), '10000.00');
  assert.equal(gamePayout('10', 'Full Sangam', DEFAULT_GAME_RATES), '100000.00');
});

test('ank digit and win checks match Matka settlement rules', () => {
  assert.equal(calculateAnkDigit('267'), '5');
  assert.equal(calculateAnkDigit('456'), '5');
  assert.equal(calculateAnkDigit('800'), '8');

  assert.equal(checkBidWin('Single Digit', 'OPEN', '5', '5', '267', '5', '456', '55'), true);
  assert.equal(checkBidWin('Single Digit', 'OPEN', '6', '5', '267', '5', '456', '55'), false);
  assert.equal(checkBidWin('Jodi Digit', 'CLOSE', '55', '5', '267', '5', '456', '55'), true);
  assert.equal(checkBidWin('Red Bracket', 'CLOSE', '55', '5', '267', '5', '456', '55'), true);
  assert.equal(checkBidWin('Single Pana', 'CLOSE', '456', '5', '267', '5', '456', '55'), true);
  assert.equal(checkBidWin('Half Sangam', 'CLOSE', '267 × 5', '5', '267', '5', '456', '55'), true);
  assert.equal(checkBidWin('Full Sangam', 'CLOSE', '267 × 456', '5', '267', '5', '456', '55'), true);
  assert.equal(bidReadyForSettlement('Jodi Digit', 'CLOSE', true), false);
  assert.equal(bidReadyForSettlement('Single Digit', 'OPEN', true), true);
});

test('game validators and motor/group expansions produce valid bids', () => {
  assert.equal(validateSingleBidSelection('Single Pana', '123'), null);
  assert.notEqual(validateSingleBidSelection('Single Pana', '112'), null);
  assert.equal(validateSingleBidSelection('Double Pana', '112'), null);
  assert.equal(validateSingleBidSelection('Triple Pana', '777'), null);

  assert.equal(expandMotorPannas('1234', 'SP').length, 4);
  assert.equal(expandMotorPannas('1234', 'DP').length, 12);
  assert.ok(expandSpDpTpByAnk('5', { sp: true, dp: true, tp: true }).every((b) => calculateAnkDigit(b.digit) === '5'));
  assert.equal(expandGroupJodi('12').length, 8);
  assert.ok(expandPanelGroup('123').length > 0);
});
