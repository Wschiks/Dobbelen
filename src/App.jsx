import { useState } from 'react';
import Die from './Dice';
import './App.css';
import logo from './assets/logodob.png';
import { useT } from './i18n/context';
import { InfoPage } from './InfoPages';
import {
    Divider,
    PassScreen,
    PushScreen,
    RevealScreen,
    RollScreen,
    RolledScreen,
    JudgeScreen,
    Scoreboard,
} from './screens';
import { usePage } from './usePage';
import { hasSeenTutorial } from './tutorialSeen';
import {
    afterClaim,
    claimNumber,
    diceInPlay,
    droppedCount,
    isAtMax,
    maxClaimFor,
    nextPushValue,
    validateClaim,
} from './rules';

// ---------- helpers ----------

function rollDice(count, unlucky = false) {
    return Array.from({ length: count }, () => {
        if (unlucky) {
            // heavily weighted toward 1s and 2s, occasional 4, never higher
            const r = Math.random();
            if (r < 0.55) return 1;
            if (r < 0.90) return 2;
            return 4;
        }
        return 1 + Math.floor(Math.random() * 6);
    });
}
const UNLUCKY_NAMES = ['jasper', 'japser', 'neus'];

function isUnlucky(name) {
    return UNLUCKY_NAMES.includes(name.trim().toLowerCase());
}


const emptyPlayer = () => ({ name: '' });

// remember the table between visits so nobody retypes names every game
const SETUP_KEY = 'dobbel-setup';

function loadSetup() {
    try {
        const saved = JSON.parse(localStorage.getItem(SETUP_KEY));
        const names = Array.isArray(saved?.names) ? saved.names.filter((n) => typeof n === 'string') : [];
        const losses = Number.isInteger(saved?.targetLosses) && saved.targetLosses >= 1 ? saved.targetLosses : 3;
        return {
            players: names.length >= 2 ? names.map((name) => ({ name })) : [emptyPlayer(), emptyPlayer()],
            targetLosses: losses,
        };
    } catch {
        return { players: [emptyPlayer(), emptyPlayer()], targetLosses: 3 };
    }
}

function saveSetup(players, targetLosses) {
    try {
        localStorage.setItem(SETUP_KEY, JSON.stringify({ names: players.map((p) => p.name), targetLosses }));
    } catch {
        // storage unavailable (private mode etc.) — not worth surfacing
    }
}

function buzz(ms = 25) {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms);
}

export default function App() {
  // ----- setup state -----
  const [saved] = useState(loadSetup);
  const [players, setPlayers] = useState(saved.players);
  const [targetLosses, setTargetLosses] = useState(saved.targetLosses);

  // ----- game state -----
  const [phase, setPhase] = useState('setup');
  // phase: setup | pass | roll | rolled | push | judge | reveal | game-over

  const [gamePlayers, setGamePlayers] = useState([]); // [{ name }]
  const [currentIdx, setCurrentIdx] = useState(0);
  const [diceThisTurn, setDiceThisTurn] = useState(3); // how many dice to roll THIS turn

  const [currentRoll, setCurrentRoll] = useState([]); // this turn's rolled values
  const [claimDraft, setClaimDraft] = useState('');
  const [claimError, setClaimError] = useState('');

  // { value, ownerIdx, ownerRoll, diceOwnerIdx, beatValue, nextDiceCount, pushType }
  // value: the full number announced. ownerRoll: the dice a check reveals, and diceOwnerIdx
  // whose dice those are (after a Doorschuiven they belong to the player before the pusher).
  // beatValue/nextDiceCount: what's left after the real sixes dropped out — what the
  // next roller must beat, and with how many dice (always at least 1).
  // pushType: 'doorschuiven' | 'blind' | undefined — set when the claim was pushed on.
  const [activeClaim, setActiveClaim] = useState(null);

  const [passTarget, setPassTarget] = useState(null); // { name, next }
  const [pushType, setPushType] = useState(null); // 'doorschuiven' | 'blind' while choosing a pushed number
  const [gameOverInfo, setGameOverInfo] = useState(null); // { name, losses }

    const [page, goPage] = usePage();
    const { t } = useT();
    const [menuOpen, setMenuOpen] = useState(false);
    const [scoreOpen, setScoreOpen] = useState(false);

  const current = gamePlayers[currentIdx];

  // ---------- setup screen ----------

  function updatePlayerName(i, name) {
    setPlayers((p) => p.map((pl, idx) => (idx === i ? { name } : pl)));
  }

  function addPlayer() {
    setPlayers((p) => [...p, emptyPlayer()]);
  }

  function removePlayer(i) {
    setPlayers((p) => p.filter((_, idx) => idx !== i));
  }

  function adjustTargetLosses(delta) {
    setTargetLosses((n) => Math.max(1, n + delta));
  }

  function startGame() {
    const names = players.map((p) => p.name.trim()).filter(Boolean);
    if (names.length < 2) return;
    saveSetup(players, targetLosses);
    const initial = names.map((name) => ({ name, losses: 0 }));
    setGamePlayers(initial);
    setActiveClaim(null);
    setDiceThisTurn(3);
    goToRoll(0, initial);
  }

  // ---------- transitions ----------

  function goToRoll(idx, playerList = gamePlayers) {
    setCurrentIdx(idx);
    setPassTarget({ name: playerList[idx].name, next: 'roll' });
    setPhase('pass');
  }

    function startNewRound(startIdx, playerList = gamePlayers) {
        setActiveClaim(null);
        setCurrentRoll([]);
        setDiceThisTurn(3);
        goToRoll(startIdx, playerList);
    }

    function handleRoll() {
        const roll = rollDice(diceThisTurn, isUnlucky(current.name));
        setCurrentRoll(roll);
        // prefill the claim: the true value, or the maximum when nothing higher can be said
        const atMax = activeClaim && isAtMax(activeClaim.beatValue, roll.length);
        setClaimDraft(String(atMax ? maxClaimFor(roll.length) : claimNumber(roll)));
        setClaimError('');
        buzz();
        setPhase('rolled');
    }

    function passTo(claim) {
        setActiveClaim(claim);
        const nextIdx = (currentIdx + 1) % gamePlayers.length;
        setCurrentIdx(nextIdx);
        setPassTarget({ name: gamePlayers[nextIdx].name, next: 'judge' });
        setPhase('pass');
    }

    function confirmClaim() {
        const raw = claimDraft.trim();
        const problem = validateClaim(raw, currentRoll.length, activeClaim ? activeClaim.beatValue : null);
        if (problem) {
            setClaimError(problem);
            return;
        }
        // real sixes drop out of play (the last die always stays)
        passTo({
            value: parseInt(raw, 10),
            ownerIdx: currentIdx,
            ownerRoll: currentRoll,
            diceOwnerIdx: currentIdx,
            ...afterClaim(raw, droppedCount(currentRoll)),
        });
    }

    function believe() {
        setDiceThisTurn(activeClaim.nextDiceCount);
        setPhase('roll');
    }

    // Doorschuiven / Blind: instead of rolling you pick the number you say yourself.
    function startPush(type) {
        const beat = activeClaim.beatValue;
        const suggestion = isAtMax(beat, diceThisTurn) ? maxClaimFor(diceThisTurn) : nextPushValue(String(beat));
        setPushType(type);
        setClaimDraft(String(suggestion));
        setClaimError('');
        setPhase('push');
    }

    function confirmPush() {
        const raw = claimDraft.trim();
        const problem = validateClaim(raw, diceThisTurn, activeClaim.beatValue);
        if (problem) {
            setClaimError(problem);
            return;
        }
        let ownerRoll;
        let diceOwnerIdx = currentIdx;
        let dropped = 0;
        if (pushType === 'blind') {
            // dice are rolled for you and nobody looks; real sixes in there drop out like always
            ownerRoll = rollDice(diceThisTurn, isUnlucky(current.name));
            dropped = droppedCount(ownerRoll);
        } else {
            // nothing is rolled, so a check reveals the dice already in play
            ownerRoll = activeClaim.pushType === 'doorschuiven'
                ? activeClaim.ownerRoll
                : diceInPlay(activeClaim.ownerRoll);
            diceOwnerIdx = activeClaim.diceOwnerIdx;
        }
        passTo({
            value: parseInt(raw, 10),
            ownerIdx: currentIdx,
            ownerRoll,
            diceOwnerIdx,
            ...afterClaim(raw, dropped),
            pushType,
        });
    }

  function check() {
    buzz(40);
    setPhase('reveal');
  }

  function continueFromReveal(loserIdx) {
    recordLoss(loserIdx);
  }

  function recordLoss(idx) {
    const newLosses = gamePlayers[idx].losses + 1;
    const updated = gamePlayers.map((p, i) => (i === idx ? { ...p, losses: newLosses } : p));
    setGamePlayers(updated);
    if (newLosses >= targetLosses) {
      setGameOverInfo({ name: gamePlayers[idx].name, losses: newLosses });
      setPhase('game-over');
    } else {
      startNewRound(idx, updated);
    }
  }

  function playAgain() {
    setGameOverInfo(null);
    setPhase('setup');
  }
    function backToMenu() {
        setMenuOpen(false);
        setScoreOpen(false);
        setGamePlayers([]);
        setCurrentIdx(0);
        setActiveClaim(null);
        setCurrentRoll([]);
        setPushType(null);
        setGameOverInfo(null);
        setPhase('setup');
    }
  // ---------- render ----------

    if (page) {
        return (
            <div className="dbg-app">
                <InfoPage page={page} go={goPage} />
            </div>
        );
    }

    return (
        <div className="dbg-app">
            {['roll', 'rolled', 'push', 'judge', 'reveal'].includes(phase) && (
                <BurgerMenu
                    open={menuOpen}
                    onToggle={() => setMenuOpen((o) => !o)}
                    onShowScore={() => { setScoreOpen(true); setMenuOpen(false); }}
                    onMainMenu={backToMenu}
                    onSettings={() => { setMenuOpen(false); goPage('settings'); }}
                    onTutorial={() => { setMenuOpen(false); goPage('tutorial'); }}
                />
            )}

            {scoreOpen && (
                <ScoreboardModal
                    players={gamePlayers}
                    targetLosses={targetLosses}
                    onClose={() => setScoreOpen(false)}
                />
            )}

            {phase === 'setup' && (
                <button
                    className="dbg-burger dbg-burger--icon"
                    aria-label={t('settings.open')}
                    onClick={() => goPage('settings')}
                >
                    ⚙
                </button>
            )}

            {phase === 'setup' && (
                <SetupScreen
                players={players}
                updatePlayerName={updatePlayerName}
                addPlayer={addPlayer}
                removePlayer={removePlayer}
                startGame={startGame}
                targetLosses={targetLosses}
                adjustTargetLosses={adjustTargetLosses}
                onTutorial={() => goPage('tutorial')}
            />
        )}

        {phase === 'pass' && passTarget && (
            <PassScreen
                name={passTarget.name}
                onReady={() => setPhase(passTarget.next)}
            />
        )}
        {phase === 'roll' && current && (
            <RollScreen
                player={current}
                diceCount={diceThisTurn}
                onRoll={handleRoll}
                canPush={!!activeClaim}
                onDoorschuiven={() => startPush('doorschuiven')}
                onBlind={() => startPush('blind')}
            />
        )}

        {phase === 'rolled' && current && (
            <RolledScreen
                player={current}
                roll={currentRoll}
                claimDraft={claimDraft}
                setClaimDraft={setClaimDraft}
                claimError={claimError}
                setClaimError={setClaimError}
                activeClaim={activeClaim}
                onConfirm={confirmClaim}
            />
        )}

        {phase === 'push' && current && activeClaim && (
            <PushScreen
                type={pushType}
                diceCount={diceThisTurn}
                claimDraft={claimDraft}
                setClaimDraft={setClaimDraft}
                claimError={claimError}
                setClaimError={setClaimError}
                activeClaim={activeClaim}
                onConfirm={confirmPush}
                onBack={() => setPhase('roll')}
            />
        )}

        {phase === 'judge' && current && activeClaim && (
            <JudgeScreen
                judgeName={current.name}
                claimOwnerName={gamePlayers[activeClaim.ownerIdx].name}
                claimValue={activeClaim.value}
                pushType={activeClaim.pushType}
                onBelieve={believe}
                onCheck={check}
            />
        )}

        {phase === 'reveal' && activeClaim && (
            <RevealScreen
                diceOwnerName={gamePlayers[activeClaim.diceOwnerIdx].name}
                claimValue={activeClaim.value}
                ownerRoll={activeClaim.ownerRoll}
                claimOwnerIdx={activeClaim.ownerIdx}
                judgeIdx={currentIdx}
                players={gamePlayers}
                targetLosses={targetLosses}
                onContinue={(loserIdx) => continueFromReveal(loserIdx)}
            />
        )}

        {phase === 'game-over' && gameOverInfo && (
            <GameOverScreen
                info={gameOverInfo}
                targetLosses={targetLosses}
                players={gamePlayers}
                onPlayAgain={playAgain}
            />
        )}
      </div>
  );
}

// ---------- screens ----------

function SetupScreen({
                         players,
                         updatePlayerName,
                         addPlayer,
                         removePlayer,
                         startGame,
                         targetLosses,
                         adjustTargetLosses,
                         onTutorial,
                     }) {
    const { t } = useT();
    const firstTime = !hasSeenTutorial();
    const validCount = players.map((p) => p.name.trim()).filter(Boolean).length;
    return (
        <div className="dbg-screen dbg-screen--center">
            <div className="dbg-setup-card">
                <img src={logo} alt="Dobbelen" className="dbg-logo" />
                <h1 className="dbg-title dbg-title--center">Dobbelen</h1>
                <p className="dbg-sub dbg-sub--center">{t('setup.subtitle')}</p>

                <button
                    className={`dbg-btn dbg-btn--small dbg-btn--tut${firstTime ? ' dbg-btn--tut-new' : ''}`}
                    onClick={onTutorial}
                >
                    ? {t('tut.open')}
                </button>

                <div className="dbg-players-list">
                    {players.map((p, i) => (
                        <div className="dbg-player-row" key={i}>
                            <span className="dbg-player-num">{i + 1}</span>
                            <input
                                className="dbg-input"
                                type="text"
                                placeholder={t('setup.playerPlaceholder', { n: i + 1 })}
                                value={p.name}
                                onChange={(e) => updatePlayerName(i, e.target.value)}
                            />
                            {players.length > 2 && (
                                <button
                                    className="dbg-remove"
                                    aria-label={t('setup.removePlayer')}
                                    onClick={() => removePlayer(i)}
                                >
                                    ×
                                </button>
                            )}
                        </div>
                    ))}
                </div>

                <button className="dbg-btn dbg-btn--ghost" onClick={addPlayer}>
                    {t('setup.addPlayer')}
                </button>

                <Divider />

                <div className="dbg-stepper-row">
                    <span className="dbg-stepper-label">
                        <span className="dbg-ico" aria-hidden="true"><Die value={5} /></span>
                        {t('setup.targetLosses')}
                    </span>
                    <div className="dbg-stepper">
                        <button
                            className="dbg-stepper-btn"
                            aria-label={t('setup.fewerLosses')}
                            onClick={() => adjustTargetLosses(-1)}
                        >
                            −
                        </button>
                        <span className="dbg-stepper-value">{targetLosses}</span>
                        <button
                            className="dbg-stepper-btn"
                            aria-label={t('setup.moreLosses')}
                            onClick={() => adjustTargetLosses(1)}
                        >
                            +
                        </button>
                    </div>
                </div>
            </div>

            <div className="dbg-actions dbg-actions--static">
                <button className="dbg-btn dbg-btn--go" disabled={validCount < 2} onClick={startGame}>
                    {t('setup.start')}
                </button>
                {validCount < 2 && (
                    <p className="dbg-claim-hint">{t('setup.needTwo')}</p>
                )}
            </div>
        </div>
    );
}

function BurgerMenu({ open, onToggle, onShowScore, onMainMenu, onSettings, onTutorial }) {
    const { t } = useT();
    const [confirming, setConfirming] = useState(false);
    const toggle = () => {
        setConfirming(false);
        onToggle();
    };
    return (
        <>
            <button className="dbg-burger" aria-label={t('menu.label')} onClick={toggle}>
                <span />
                <span />
                <span />
            </button>
            {open && (
                <div className="dbg-menu-overlay" onClick={toggle}>
                    <div className="dbg-menu-panel" onClick={(e) => e.stopPropagation()}>
                        <button className="dbg-menu-item" onClick={onShowScore}>
                            {t('menu.scoreboard')}
                        </button>
                        <button className="dbg-menu-item" onClick={onTutorial}>
                            {t('tut.open')}
                        </button>
                        <button className="dbg-menu-item" onClick={onSettings}>
                            {t('menu.settings')}
                        </button>
                        <button
                            className="dbg-menu-item dbg-menu-item--danger"
                            onClick={() => (confirming ? onMainMenu() : setConfirming(true))}
                        >
                            {confirming ? t('menu.confirmEnd') : t('menu.mainMenu')}
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}

function ScoreboardModal({ players, targetLosses, onClose }) {
    const { t } = useT();
    return (
        <div className="dbg-menu-overlay" onClick={onClose}>
            <div className="dbg-menu-panel" onClick={(e) => e.stopPropagation()}>
                <p className="dbg-eyebrow" style={{ marginBottom: 10 }}>{t('menu.scoreboard')}</p>
                <Scoreboard players={players} targetLosses={targetLosses} />
                <button className="dbg-btn dbg-btn--ghost" style={{ marginTop: 16 }} onClick={onClose}>
                    {t('common.close')}
                </button>
            </div>
        </div>
    );
}

function GameOverScreen({ info, targetLosses, players, onPlayAgain }) {
    const { t } = useT();
    return (
        <div className="dbg-screen dbg-screen--center">
            <div className="dbg-setup-card dbg-center">
                <img src={logo} alt="Dobbelen" className="dbg-logo" />
                <p className="dbg-eyebrow">{t('gameOver.strikes', { n: targetLosses })}</p>
                <h1 className="dbg-title">{t('gameOver.lost', { name: info.name })}</h1>

                <Scoreboard players={players} targetLosses={targetLosses} />
            </div>

            <div className="dbg-actions dbg-actions--static">
                <button className="dbg-btn" onClick={onPlayAgain}>
                    {t('gameOver.playAgain')}
                </button>
            </div>
        </div>
    );
}