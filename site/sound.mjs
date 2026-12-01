const score = {
  initialize: [392, 588, 784], listening: [440, 660], finish: [560, 420], recognized: [554, 698],
  open: [330, 495], close: [440, 330], error: [349, 311],
};

export function createCues(enabled, isSpeaking) {
  let context;
  return {
    unlock() {
      if (!enabled() || !window.AudioContext) return;
      context ??= new AudioContext();
      context.resume().catch(() => {});
    },
    play(cue) {
      if (!enabled() || isSpeaking() || context?.state !== 'running') return;
      const start = context.currentTime + .015;
      for (const [index, pitch] of (score[cue] ?? []).entries()) {
        const note = context.createOscillator();
        const gain = context.createGain();
        const at = start + index * .052;
        note.type = 'sine';
        note.frequency.value = pitch;
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime(.026, at + .018);
        gain.gain.exponentialRampToValueAtTime(.0001, at + .115);
        note.connect(gain).connect(context.destination);
        note.start(at);
        note.stop(at + .12);
      }
    },
  };
}
