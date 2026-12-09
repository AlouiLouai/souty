/**
 * Whether this device has been shown how sign to voice works. The tour
 * opens by itself the first time someone chooses it, like the children's
 * lessons tour; afterwards it stays one tap away on the home screen.
 */
const KEY = "souty-sign-tour";

export function signTourSeen(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    // Storage blocked: never force the tour on every visit.
    return true;
  }
}

export function markSignTourSeen(): void {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Storage blocked: nothing to remember.
  }
}
