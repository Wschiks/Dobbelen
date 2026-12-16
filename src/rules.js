// Pure game rules — no React in here, so every rule can be tested on its own.
// The rulebook in plain words lives in RULES.md; keep the two in sync.

// The number a set of dice makes: highest die first (5-3-2 -> 532).
export function claimNumber(dice) {
    return parseInt([...dice].sort((a, b) => b - a).join(''), 10);
}

// The highest number `n` dice can make: 6, 66, 666...
export function maxClaimFor(n) {
    return parseInt('6'.repeat(n), 10);
}

// All numbers `n` dice can make: digits 1-6, highest first, lowest to highest.
export function validClaimsForDigits(n) {
    const out = [];
    function rec(arr, maxDigit) {
        if (arr.length === n) {
            out.push(parseInt(arr.join(''), 10));
            return;
        }
        for (let d = maxDigit; d >= 1; d--) rec([...arr, d], d);
    }
    rec([], 6);
    return out.sort((a, b) => a - b);
}

export function isLegalClaimShape(numStr, digitCount) {
    if (!new RegExp(`^[1-6]{${digitCount}}$`).test(numStr)) return false;
    const digits = numStr.split('').map(Number);
    for (let i = 1; i < digits.length; i++) {
        if (digits[i] > digits[i - 1]) return false;
    }
    return true;
}

// How many sixes are really lying in these dice.
export function countSixes(dice) {
    return dice.filter((v) => v === 6).length;
}

// Real sixes fall out of play — but the last die always stays.
export function droppedCount(dice) {
    return Math.min(countSixes(dice), dice.length - 1);
}

// The dice still in play after the real sixes dropped out.
export function diceInPlay(dice) {
    let toDrop = droppedCount(dice);
    return dice.filter((v) => {
        if (v === 6 && toDrop > 0) {
            toDrop -= 1;
            return false;
        }
        return true;
    });
}

// What the next player has to beat, and with how many dice: the claim minus the dropped dice.
export function afterClaim(claimStr, dropped) {
    const rest = claimStr.slice(dropped);
    return { beatValue: parseInt(rest, 10), nextDiceCount: rest.length };
}

// Is this a legal thing to say? Returns null, or { key, vars } describing the problem.
// `minToBeat` is null for the first claim of a round. Nothing can beat the maximum
// (6, 66, 666), so the maximum may be said again.
export function validateClaim(claimStr, digitCount, minToBeat) {
    if (!isLegalClaimShape(claimStr, digitCount)) {
        return { key: 'rolled.errorShape', vars: { n: digitCount } };
    }
    if (minToBeat === null) return null;
    const value = parseInt(claimStr, 10);
    const max = maxClaimFor(digitCount);
    if (value > minToBeat) return null;
    if (minToBeat >= max) {
        return value === max ? null : { key: 'rolled.onlyMax', vars: { value: max } };
    }
    return { key: 'rolled.mustBeat', vars: { value: minToBeat } };
}

// Is a claim at the top, so nothing higher can be said?
export function isAtMax(beatValue, digitCount) {
    return beatValue !== null && beatValue >= maxClaimFor(digitCount);
}

// Suggested number for Doorschuiven / Blind: one step up the list of legal numbers
// (432 -> 433, 433 -> 443). Players may pick any higher number instead.
export function nextPushValue(numStr) {
    const digits = numStr.split('').map(Number);
    for (let i = digits.length - 1; i >= 0; i--) {
        const leftBound = i === 0 ? 6 : digits[i - 1];
        if (digits[i] + 1 <= leftBound) {
            digits[i] += 1;
            return parseInt(digits.join(''), 10);
        }
    }
    return null;
}

// Who loses a check? The claimer if the real dice are lower than what was said, otherwise the checker.
export function checkLoser({ ownerRoll, claimValue, claimOwnerIdx, judgeIdx }) {
    const actual = claimNumber(ownerRoll);
    return actual < claimValue ? claimOwnerIdx : judgeIdx;
}

// The four quick-pick numbers offered above `base` ("1 higher" ... "Even more higher").
// Returns [] when nothing higher exists; duplicates are possible near the top, so callers
// should disable a chip that repeats the one before it.
export function claimChipValues(digitCount, base) {
    const claims = validClaimsForDigits(digitCount);
    const firstIdx = claims.findIndex((v) => v > base);
    if (firstIdx === -1) return [];
    const last = claims.length - 1;
    const remaining = last - firstIdx + 1;
    const i1 = firstIdx;
    const i2 = Math.min(firstIdx + 1, last);
    const i3 = Math.min(Math.max(i2 + 1, firstIdx + Math.ceil(remaining * 0.4)), last);
    const i4 = Math.min(Math.max(i3 + 1, firstIdx + Math.ceil(remaining * 0.75)), last);
    return [i1, i2, i3, i4].map((idx) => claims[idx]);
}
