// Remembers whether the player has opened the tutorial, so the setup screen
// can nudge first-time players toward it.
const KEY = 'dobbel-tutorial-seen';

export function hasSeenTutorial() {
    try {
        return localStorage.getItem(KEY) === '1';
    } catch {
        return false;
    }
}

export function markTutorialSeen() {
    try {
        localStorage.setItem(KEY, '1');
    } catch {
        // storage unavailable — the nudge just shows again next time
    }
}
