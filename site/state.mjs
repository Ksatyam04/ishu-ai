export const states = Object.freeze({
  BOOTING: ['Starting', 174, .35], STANDBY: ['Standing by', 180, .55],
  AWAITING_INPUT: ['Ready for input', 186, .54], LISTENING: ['Listening', 163, .8],
  VOICE_DETECTED: ['Voice detected', 143, .91], TRANSCRIBING: ['Transcribing', 158, .83],
  UNDERSTANDING: ['Interpreting request', 202, .72], RETRIEVING: ['Retrieving evidence', 215, .85],
  GENERATING: ['Assembling response', 191, .77], SPEAKING: ['Speaking', 173, 1],
  PRESENTING: ['Presenting', 192, .62], NAVIGATING: ['Opening workspace', 199, .73],
  PLAYING_MEDIA: ['Playing media', 208, .67], INTERRUPTED: ['Interrupted', 36, .53],
  ERROR_RECOVERY: ['Text input available', 27, .62], OFFLINE: ['Offline / saved knowledge', 216, .42],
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
