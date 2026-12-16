import { useEffect, useRef, useState } from 'react';
import { useT } from './i18n/context';
import { markTutorialSeen } from './tutorialSeen';
import { claimChipValues } from './rules';
import { JudgeScreen, RevealScreen, RollScreen, RolledScreen } from './screens';

// A one-minute practice round on the real game screens, with fake dice. Only the button the
// coach points at is alive. Player 1 rolls 5-3-2, bluffs, Player 2 checks and catches it.
const ROLL = [5, 3, 2];
const CLAIM = claimChipValues(3, 532)[2]; // "A lot higher"

// `target` is the data-action of the button that moves on; `coach` is the i18n key for the hint.
const STEPS = [
    { id: 'roll', screen: 'roll', target: 'roll', coach: 'roll' },
    { id: 'claim', screen: 'rolled', target: 'confirm', coach: 'claim' },
    { id: 'judge', screen: 'judge', target: 'check', coach: 'judge' },
    { id: 'reveal', screen: 'reveal', target: 'continue', coach: 'reveal' },
    { id: 'done', done: true },
];

// **bold** parts of a translated sentence become gold
function bold(text) {
    return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}

export default function TutorialScreen({ onClose }) {
    const { t } = useT();
    const [i, setI] = useState(0);
    const stageRef = useRef(null);
    const step = STEPS[i];

    const p1 = t('tut.player1');
    const p2 = t('tut.player2');

    function finish() {
        markTutorialSeen();
        onClose();
    }

    // a screen button only counts when it is the one the coach asked for
    function fire(action) {
        if (step.target === action) setI(i + 1);
    }

    // glow the button the coach is pointing at
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage || !step.target) return;
        const el = stage.querySelector(`[data-action="${step.target}"]`);
        if (el) {
            el.classList.add('tut-target');
            el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
        return () => el?.classList.remove('tut-target');
    }, [step]);

    // names of the buttons, straight from the game so the wording always matches
    const buttonName = {
        roll: t('roll.rollDice'),
        confirm: t('rolled.claimPass'),
        check: t('judge.check'),
        continue: t('common.continue'),
    };

    function renderScreen() {
        switch (step.screen) {
            case 'roll':
                return (
                    <RollScreen
                        player={{ name: p1 }}
                        diceCount={3}
                        canPush={false}
                        onRoll={() => fire('roll')}
                        onDoorschuiven={() => {}}
                        onBlind={() => {}}
                    />
                );
            case 'rolled':
                return (
                    <RolledScreen
                        player={{ name: p1 }}
                        roll={ROLL}
                        claimDraft={String(CLAIM)}
                        setClaimDraft={() => {}}
                        claimError=""
                        setClaimError={() => {}}
                        activeClaim={null}
                        onConfirm={() => fire('confirm')}
                    />
                );
            case 'judge':
                return (
                    <JudgeScreen
                        judgeName={p2}
                        claimOwnerName={p1}
                        claimValue={CLAIM}
                        pushType={null}
                        onBelieve={() => {}}
                        onCheck={() => fire('check')}
                    />
                );
            default:
                return (
                    <RevealScreen
                        diceOwnerName={p1}
                        claimValue={CLAIM}
                        ownerRoll={ROLL}
                        claimOwnerIdx={0}
                        judgeIdx={1}
                        players={[{ name: p1, losses: 0 }, { name: p2, losses: 0 }]}
                        targetLosses={3}
                        onContinue={() => fire('continue')}
                    />
                );
        }
    }

    const coachVars = { name: p1, judge: p2, value: CLAIM, loser: p1, btn: buttonName[step.target] };

    return (
        <div className="dbg-screen dbg-tut">
            <div className="dbg-tut-top">
                {i > 0 ? (
                    <button className="dbg-tut-skip" onClick={() => setI(i - 1)}>‹ {t('common.back')}</button>
                ) : (
                    <span />
                )}
                <span className="dbg-tut-count">{t('tut.step', { n: i + 1, total: STEPS.length })}</span>
                <button className="dbg-tut-skip" onClick={finish}>{t('tut.skip')}</button>
            </div>

            <div className="dbg-tut-bar" aria-hidden="true">
                <span style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
            </div>

            {step.done ? (
                <>
                    <div key={step.id} className="dbg-tut-card">
                        <h1 className="dbg-title">{t('tut.done.title')}</h1>
                        <ol className="dbg-tut-recap">
                            {[1, 2, 3, 4, 5].map((n) => (
                                <li key={n}><span>{bold(t(`tut.done.${n}`))}</span></li>
                            ))}
                        </ol>
                    </div>
                    <div className="dbg-spacer" />
                    <div className="dbg-actions">
                        <button className="dbg-btn dbg-btn--go" onClick={finish}>{t('tut.done')}</button>
                    </div>
                </>
            ) : (
                <>
                    <div className="dbg-tut-coach" key={`c-${step.id}`}>{bold(t(`tut.c.${step.coach}`, coachVars))}</div>
                    <div className="dbg-tut-stage" ref={stageRef} key={step.id}>
                        {renderScreen()}
                    </div>
                </>
            )}
        </div>
    );
}
