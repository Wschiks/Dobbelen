// The game's screens. They live here (not in App.jsx) so the tutorial can show the very same
// screens with scripted data. Buttons carry data-action so the tutorial can point at them.
import Die from './Dice';
import logo from './assets/logodob.png';
import { useT } from './i18n/context';
import { claimChipValues, claimNumber, maxClaimFor, validClaimsForDigits } from './rules';

const CLAIM_CHIPS = ['rolled.chip1', 'rolled.chip2', 'rolled.chip3', 'rolled.chip4'];

// gold line - little die - gold line, used between sections
export function Divider() {
    return (
        <div className="dbg-divider" aria-hidden="true">
            <Die value={5} />
        </div>
    );
}

export function RollScreen({ player, diceCount, onRoll, canPush, onDoorschuiven, onBlind }) {
const { t } = useT();
return (
    <div className="dbg-screen">
        <div className="dbg-felt">
            <p className="dbg-player-name">{player.name}</p>
            <p className="dbg-dice-count">
                {t('roll.diceInCup', { count: diceCount, n: diceCount })}
            </p>
        </div>
        <div className="dbg-spacer" />
        <div className="dbg-actions">
            <button className="dbg-btn dbg-btn--go" data-action="roll" onClick={onRoll}>
                {t('roll.rollDice')}
            </button>
            {canPush && (
                <>
                    <button className="dbg-btn dbg-btn--ghost" data-action="doorschuiven" onClick={onDoorschuiven}>
                        {t('roll.doorschuiven')}
                    </button>
                    <button className="dbg-btn dbg-btn--ghost" data-action="blind" onClick={onBlind}>
                        {t('roll.blind')}
                    </button>
                </>
            )}
        </div>
    </div>
);
}

export function PassScreen({ name, onReady }) {
    const { t } = useT();
    return (
        <div className="dbg-pass">
            <img src={logo} alt="Dobbelen" className="dbg-logo dbg-logo--pass" />
            <p className="dbg-eyebrow">{t('pass.eyebrow')}</p>
            <h1 className="dbg-title">{name}</h1>
            <div style={{ width: '100%', marginTop: 24 }}>
                <button className="dbg-btn dbg-btn--go" data-action="ready" onClick={onReady}>
                    {t('pass.ready')}
                </button>
            </div>
        </div>
    );
}

// The part of the claim screens where you choose the number you say: hint, quick-pick chips
// and a free input. Used after rolling and when pushing on (Doorschuiven / Blind).
function ClaimPicker({
                         digitCount, base, hasPrevious, allTrueSixes = false,
                         claimDraft, setClaimDraft, claimError, setClaimError,
                     }) {
    const { t } = useT();
    const claims = validClaimsForDigits(digitCount);
    const firstIdx = claims.findIndex((v) => v > base);
    const atMax = firstIdx === -1; // nothing higher exists — the maximum may be said again
    const max = maxClaimFor(digitCount);

    const chipValues = atMax ? [] : claimChipValues(digitCount, base);

    function tapChip(val) {
        setClaimDraft(String(val));
        setClaimError('');
    }

    // the arrows walk through the numbers that are legal to say, so every tap lands on a valid claim
    const allowed = claims.filter((v) => v > base);
    function step(direction) {
        const parsed = parseInt(claimDraft, 10);
        const current = Number.isNaN(parsed) ? base : parsed;
        const next = direction > 0
            ? allowed.find((v) => v > current) ?? allowed[allowed.length - 1]
            : [...allowed].reverse().find((v) => v < current) ?? allowed[0];
        if (next !== undefined) tapChip(next);
    }

    return (
        <>
            <Divider />
            <p className="dbg-claim-hint" style={{ marginTop: 4 }}>
                {allTrueSixes
                    ? t('rolled.nothingBeats')
                    : atMax
                        ? t('rolled.atMax', { value: max })
                        : hasPrevious
                            ? t('rolled.beatBy', { value: base })
                            : t('rolled.bluffUp')}
            </p>

            {!allTrueSixes && !atMax && (
                <div className="dbg-chip-grid">
                    {CLAIM_CHIPS.map((label, i) => {
                        const val = chipValues[i];
                        const disabled = val === undefined || (i > 0 && val === chipValues[i - 1]);
                        const selected = !disabled && String(val) === claimDraft;
                        return (
                            <button
                                key={label}
                                data-action={`chip-${i}`}
                                className={`dbg-chip${selected ? ' dbg-chip--selected' : ''}`}
                                disabled={disabled}
                                onClick={() => val !== undefined && tapChip(val)}
                            >
                                {selected && <span className="dbg-chip-check" aria-hidden="true">✓</span>}
                                <span className="dbg-chip-label">{t(label)}</span>
                                <span className="dbg-chip-value">{val !== undefined ? val : '—'}</span>
                            </button>
                        );
                    })}
                </div>
            )}

            {allTrueSixes && (
                <p className="dbg-claim-hint" style={{ color: 'var(--gold)' }}>
                    {t('rolled.allSixes', { count: digitCount, value: max })}
                </p>
            )}

            <div className="dbg-claim-input-wrap">
                <div className="dbg-claim-box">
                    <span className="dbg-claim-box-label">{t('rolled.ownClaim')}</span>
                    <input
                        className="dbg-claim-input"
                        type="number"
                        inputMode="numeric"
                        value={claimDraft}
                        onChange={(e) => {
                            setClaimDraft(e.target.value);
                            setClaimError('');
                        }}
                    />
                    {!atMax && allowed.length > 0 && (
                        <div className="dbg-claim-steps">
                            <button type="button" aria-label={t('rolled.higher')} onClick={() => step(1)}>▲</button>
                            <button type="button" aria-label={t('rolled.lower')} onClick={() => step(-1)}>▼</button>
                        </div>
                    )}
                </div>
                <p className={`dbg-claim-hint${claimError ? ' dbg-claim-hint--error' : ''}`}>
                    {claimError
                        ? t(claimError.key, claimError.vars)
                        : atMax || !hasPrevious
                            ? ''
                            : t('rolled.mustBeat', { value: base })}
                </p>
            </div>
        </>
    );
}

export function RolledScreen({
                          player,
                          roll,
                          claimDraft,
                          setClaimDraft,
                          claimError,
                          setClaimError,
                          activeClaim,
                          onConfirm,
                      }) {
    const { t } = useT();
    const sortedDesc = [...roll].sort((a, b) => b - a);
    const digitCount = roll.length;
    const base = activeClaim ? activeClaim.beatValue : claimNumber(roll);
    const allTrueSixes = roll.every((v) => v === 6); // every die this turn is really a six

    const prevActual = activeClaim ? claimNumber(activeClaim.ownerRoll) : null;
    const prevWasBluff = activeClaim ? prevActual !== activeClaim.value : false;

    return (
        <div className="dbg-screen">
            <p className="dbg-eyebrow">{t('rolled.onlyLook', { name: player.name })}</p>
            {activeClaim && (
                <p className="dbg-claim-hint" style={{ marginTop: -2, marginBottom: 10 }}>
                    {t('rolled.previousRoll', { n: prevActual })}
                    {prevWasBluff && (
                        <span style={{ color: 'var(--red)' }}> ({t('rolled.bluff', { value: activeClaim.value })})</span>
                    )}
                </p>
            )}
            <div className="dbg-dice-row">
                {sortedDesc.map((v, i) => (
                    <Die key={i} value={v} removed={v === 6} tumble />
                ))}
            </div>

            <ClaimPicker
                digitCount={digitCount}
                base={base}
                hasPrevious={!!activeClaim}
                allTrueSixes={allTrueSixes}
                claimDraft={claimDraft}
                setClaimDraft={setClaimDraft}
                claimError={claimError}
                setClaimError={setClaimError}
            />

            <div className="dbg-spacer" />
            <div className="dbg-actions">
                <button className="dbg-btn dbg-btn--go" data-action="confirm" onClick={onConfirm}>
                    {t('rolled.claimPass')}
                </button>
            </div>
        </div>
    );
}

// Doorschuiven / Blind: no dice to look at — just pick the number you say.
export function PushScreen({
                        type, diceCount, claimDraft, setClaimDraft, claimError, setClaimError,
                        activeClaim, onConfirm, onBack,
                    }) {
    const { t } = useT();
    return (
        <div className="dbg-screen">
            <h1 className="dbg-title">{t(`push.${type}.title`)}</h1>
            <p className="dbg-sub">{t(`push.${type}.text`)}</p>

            <ClaimPicker
                digitCount={diceCount}
                base={activeClaim.beatValue}
                hasPrevious
                claimDraft={claimDraft}
                setClaimDraft={setClaimDraft}
                claimError={claimError}
                setClaimError={setClaimError}
            />

            <div className="dbg-spacer" />
            <div className="dbg-actions">
                <button className="dbg-btn dbg-btn--go" data-action="confirm" onClick={onConfirm}>
                    {t('rolled.claimPass')}
                </button>
                <button className="dbg-btn dbg-btn--ghost" onClick={onBack}>
                    {t('common.back')}
                </button>
            </div>
        </div>
    );
}

export function JudgeScreen({
                         judgeName, claimOwnerName, claimValue,
                         pushType,
                         onBelieve, onCheck,
                     }) {
    const { t } = useT();
    return (
        <div className="dbg-screen">
            <p className="dbg-eyebrow">{t('judge.claims', { judge: judgeName, owner: claimOwnerName })}</p>
            <div className="dbg-felt">
                <p className="dbg-claim-hero">{claimValue}</p>
                <p className="dbg-claim-label">{t('judge.believeOrCheck')}</p>
                {pushType === 'doorschuiven' && (
                    <p className="dbg-claim-hint" style={{ marginTop: 8 }}>
                        {t('judge.doorschuiven')}
                    </p>
                )}
                {pushType === 'blind' && (
                    <p className="dbg-claim-hint" style={{ marginTop: 8 }}>
                        {t('judge.blind')}
                    </p>
                )}
            </div>
            <p className="dbg-claim-hint">{t('judge.ifBelieve')}</p>
            <div className="dbg-spacer" />
            <div className="dbg-actions">
                <button className="dbg-btn dbg-btn--green" data-action="believe" onClick={onBelieve}>
                    {t('judge.believe')}
                </button>
                <button className="dbg-btn dbg-btn--red" data-action="check" onClick={onCheck}>
                    {t('judge.check')}
                </button>
            </div>
        </div>
    );
}

export function Scoreboard({ players, targetLosses }) {
    return (
        <div className="dbg-scoreboard">
            {players.map((p, i) => (
                <div className="dbg-score-row" key={i}>
                    <span>{p.name}</span>
                    <span>
            {p.losses}
                        {targetLosses ? ` / ${targetLosses}` : ''}
          </span>
                </div>
            ))}
        </div>
    );
}

export function RevealScreen({
                          diceOwnerName,
                          claimValue,
                          ownerRoll,
                          claimOwnerIdx,
                          judgeIdx,
                          players,
                          targetLosses,
                          onContinue,
                      }) {
    const { t } = useT();
    const actual = claimNumber(ownerRoll);
    const wasBluff = actual < claimValue;
    const sortedDesc = [...ownerRoll].sort((a, b) => b - a);
    const loserIdx = wasBluff ? claimOwnerIdx : judgeIdx;
    const allSixes = ownerRoll.every((v) => v === 6);

    const displayPlayers = players.map((p, i) =>
        i === loserIdx ? { ...p, losses: p.losses + 1 } : p
    );

    return (
        <div className="dbg-screen">
            {allSixes && <div className="dbg-out-banner">{t('reveal.allSixes')}</div>}
            <p className="dbg-eyebrow">{t('reveal.actualDice', { name: diceOwnerName })}</p>
            <div className="dbg-dice-row">
                {sortedDesc.map((v, i) => (
                    <Die key={i} value={v} />
                ))}
            </div>
            <div className="dbg-felt" style={{ marginTop: 18 }}>
                <p className={`dbg-verdict ${wasBluff ? 'dbg-verdict--bluff' : 'dbg-verdict--true'}`}>
                    {wasBluff ? t('reveal.bluffing') : t('reveal.truth')}
                </p>
                <div className="dbg-reveal-row">
                    <span>{t('reveal.claimed')}</span>
                    <span>{claimValue}</span>
                </div>
                <div className="dbg-reveal-row">
                    <span>{t('reveal.actual')}</span>
                    <span>{actual}</span>
                </div>
            </div>

            <Scoreboard players={displayPlayers} targetLosses={targetLosses} />

            <div className="dbg-spacer" />
            <div className="dbg-actions">
                <button className="dbg-btn dbg-btn--go" data-action="continue" onClick={() => onContinue(loserIdx)}>
                    {t('common.continue')}
                </button>
            </div>
        </div>
    );
}
