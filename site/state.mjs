export const states = Object.freeze({
  BOOTING: ['Starting', .35], STANDBY: ['Standing by', .55],
  AWAITING_INPUT: ['Ready for input', .54], LISTENING: ['Listening', .8],
  VOICE_DETECTED: ['Voice detected', .91], TRANSCRIBING: ['Transcribing', .83],
  UNDERSTANDING: ['Interpreting request', .72], RETRIEVING: ['Retrieving evidence', .85],
  GENERATING: ['Assembling response', .77], SPEAKING: ['Speaking', 1],
  PRESENTING: ['Presenting', .62], NAVIGATING: ['Opening workspace', .73],
  PLAYING_MEDIA: ['Playing media', .67], INTERRUPTED: ['Interrupted', .53],
  ERROR_RECOVERY: ['Text input available', .62], OFFLINE: ['Offline / saved knowledge', .42],
});

/** @typedef {keyof typeof states} State */
/** @param {(next: State, previous: State) => void} change */
export function sessionState(change) {
  /** @type {State} */
  let current = 'BOOTING';
  return {
    get current() { return current; },
    /** @param {State} next */
    set(next) {
      if (!Object.hasOwn(states, next) || current === next) return false;
      const previous = current;
      current = next;
      change(next, previous);
      return true;
    },
  };
}
