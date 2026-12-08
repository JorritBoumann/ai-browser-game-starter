// The one place the game talks to whatever is hosting it: a portal SDK, a
// recording platform, or nothing at all. Game code calls these three functions
// and never an SDK directly, so adding a portal is a change to this file only.

export type SessionResult = { won: boolean; score: number; seconds: number; seed: number };

type HostWindow = Window & {
  StateloopSession?: { complete?: (detail: SessionResult) => void };
};

export const embedded = (() => {
  try { return window.self !== window.top; } catch { return true; }
})();

/** The player has control. Portals measure load time up to this call, so call it at real gameplay, not at the menu. */
export function gameplayStart(): void {
  window.dispatchEvent(new CustomEvent('game:gameplay-start'));
  // Example: window.CrazyGames?.SDK.game.gameplayStart();
  // Example: window.PokiSDK?.gameplayStart();
}

/** Gameplay stopped: pause, results screen, or the tab was hidden. */
export function gameplayStop(): void {
  window.dispatchEvent(new CustomEvent('game:gameplay-stop'));
  // Example: window.CrazyGames?.SDK.game.gameplayStop();
  // Example: window.PokiSDK?.gameplayStop();
}

/** A run ended. Hosts that record or score sessions listen for this. */
export function sessionComplete(result: SessionResult): void {
  const host = window as HostWindow;
  if (typeof host.StateloopSession?.complete === 'function') host.StateloopSession.complete(result);
  window.dispatchEvent(new CustomEvent('game:session-complete', { detail: result }));
}
