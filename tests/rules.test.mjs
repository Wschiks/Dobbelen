import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';

// Run with: npm test
// Every case below is a situation from RULES.md.
const t = test;

// Situatie 1: 6-6-5, zegt 665 -> twee zessen weg, 1 dobbelsteen, moet boven 5
t('S1: 665 met echte 6-6-5', () => {
  const roll = [6, 6, 5];
  assert.equal(R.droppedCount(roll), 2);
  assert.deepEqual(R.afterClaim('665', R.droppedCount(roll)), { beatValue: 5, nextDiceCount: 1 });
});

// Situatie 2/3: laatste 6 blijft. 6 met 1 dobbelsteen -> volgende gooit weer met 1 en moet 6 zeggen
t('S2: laatste dobbelsteen is 6 -> blijft, volgende gooit met 1 en moet 6', () => {
  assert.equal(R.droppedCount([6]), 0);
  assert.deepEqual(R.afterClaim('6', 0), { beatValue: 6, nextDiceCount: 1 });
  assert.equal(R.validateClaim('6', 1, 6), null);           // 6 mag herhaald worden
});
t('S3: 6-6-6 -> maar 2 vallen af, 1 dobbelsteen, probeert 6', () => {
  const roll = [6, 6, 6];
  assert.equal(R.droppedCount(roll), 2);
  assert.deepEqual(R.diceInPlay(roll), [6]);
  assert.deepEqual(R.afterClaim('666', 2), { beatValue: 6, nextDiceCount: 1 });
});

// Keten uit jouw voorbeeld: 665, 6, 6 (bluf), 6 (bluf), 6 ...
t('keten: 6 mag steeds herhaald worden, niets lager', () => {
  assert.equal(R.validateClaim('6', 1, 6), null);
  assert.equal(R.validateClaim('5', 1, 6)?.key, 'rolled.onlyMax');
});

// Situatie 8: bluf 666 zonder echte zessen -> niets valt weg, 3 dobbelstenen, 666 herhalen mag
t('S8: bluf 666, geen echte zessen -> 3 dobbelstenen, mag 666 herhalen', () => {
  const roll = [5, 3, 2];
  assert.equal(R.droppedCount(roll), 0);
  assert.deepEqual(R.afterClaim('666', 0), { beatValue: 666, nextDiceCount: 3 });
  assert.equal(R.validateClaim('666', 3, 666), null);
  assert.equal(R.validateClaim('665', 3, 666)?.key, 'rolled.onlyMax');
  assert.ok(R.isAtMax(666, 3));
});

// 543 -> zegt 643: de 6 is niet echt, dus valt niet weg
t('543 zeggen 643: gezegde 6 valt niet weg', () => {
  assert.equal(R.droppedCount([5, 4, 3]), 0);
  assert.deepEqual(R.afterClaim('643', 0), { beatValue: 643, nextDiceCount: 3 });
});

// Basis: gelijk telt als waar; lager is bluf
t('check: 532 vs 551 -> claimer verliest; 532 vs 532 -> checker verliest', () => {
  assert.equal(R.checkLoser({ ownerRoll: [5, 3, 2], claimValue: 551, claimOwnerIdx: 0, judgeIdx: 1 }), 0);
  assert.equal(R.checkLoser({ ownerRoll: [5, 3, 2], claimValue: 532, claimOwnerIdx: 0, judgeIdx: 1 }), 1);
});

// Situatie 5: doorschuiven, speler 1 had 432, speler 2 zegt 551 -> getoond 432, speler 2 verliest
t('S5: doorschuiven 551 na echte 432 -> doorschuiver verliest', () => {
  assert.equal(R.checkLoser({ ownerRoll: R.diceInPlay([4, 3, 2]), claimValue: 551, claimOwnerIdx: 1, judgeIdx: 2 }), 1);
});

// Situatie 6: blind 551, bekertje 421 -> blinde speler verliest
t('S6: blind 551 met 421 in het bekertje -> blinde speler verliest', () => {
  assert.equal(R.checkLoser({ ownerRoll: [4, 2, 1], claimValue: 551, claimOwnerIdx: 1, judgeIdx: 2 }), 1);
});

// Situatie 7: blind 665, bekertje 6-6-5 -> 2 zessen vallen weg, 1 dobbelsteen, boven 5
t('S7: blind 665 met 6-6-5 in het bekertje -> volgende gooit met 1, boven 5', () => {
  const hidden = [6, 6, 5];
  assert.deepEqual(R.afterClaim('665', R.droppedCount(hidden)), { beatValue: 5, nextDiceCount: 1 });
});

// Situatie 9: 6-6-5 -> 665; speler 2 doorschuift en zegt 6; check toont alleen die ene 5
t('S9: doorschuiven na 665 -> check toont 5, tegen 6 -> doorschuiver verliest', () => {
  const inPlay = R.diceInPlay([6, 6, 5]);
  assert.deepEqual(inPlay, [5]);
  assert.equal(R.checkLoser({ ownerRoll: inPlay, claimValue: 6, claimOwnerIdx: 1, judgeIdx: 2 }), 1);
});

// Doorschuiven na 666 -> blijft 1 zes in het spel
t('doorschuiven na echte 666: check toont 1 zes (geen lege worp)', () => {
  assert.deepEqual(R.diceInPlay([6, 6, 6]), [6]);
});

// 1 dobbelsteen die een 6 is blijft staan
t('diceInPlay: 6-5-3 -> 5-3; 6 -> 6; 5-3-2 -> 5-3-2', () => {
  assert.deepEqual(R.diceInPlay([6, 5, 3]), [5, 3]);
  assert.deepEqual(R.diceInPlay([6]), [6]);
  assert.deepEqual(R.diceInPlay([5, 3, 2]), [5, 3, 2]);
});

// Normale regel: moet hoger, eerste claim vrij
t('hoger moeten zeggen; eerste claim vrij', () => {
  assert.equal(R.validateClaim('551', 3, null), null);
  assert.equal(R.validateClaim('551', 3, 551)?.key, 'rolled.mustBeat');
  assert.equal(R.validateClaim('552', 3, 551), null);
  assert.equal(R.validateClaim('515', 3, 400)?.key, 'rolled.errorShape'); // cijfers moeten van hoog naar laag
});

// +1 suggestie
t('nextPushValue: 432->433, 433->443, 511->521, 666->null', () => {
  assert.equal(R.nextPushValue('432'), 433);
  assert.equal(R.nextPushValue('433'), 443);
  assert.equal(R.nextPushValue('511'), 521);
  assert.equal(R.nextPushValue('666'), null);
});
