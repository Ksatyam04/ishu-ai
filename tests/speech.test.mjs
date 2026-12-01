import assert from 'node:assert/strict';
import test from 'node:test';
import { rankVoices, speechControl, speechPhrases } from '../site/speech.mjs';

const familiar = { name: 'Microsoft Ravi', lang: 'en-IN', localService: true };
const natural = { name: 'Natural English', lang: 'en-GB', localService: false };
const hindi = { name: 'Hindi Natural', lang: 'hi-IN', localService: false };

test('voice recommendation favors a quality-marked voice in the same language', () => {
  assert.deepEqual(rankVoices([hindi, familiar, natural], 'en-IN'), [natural, familiar]);
  assert.deepEqual(rankVoices([familiar, natural, { ...natural, lang: 'en-IN' }], 'en-IN')
    .map(voice => voice.lang), ['en-IN', 'en-GB', 'en-IN']);
  assert.deepEqual(rankVoices([familiar, hindi, natural], 'hi-IN'), [hindi]);
});

test('speech normalizes names and keeps the end of a longer answer', () => {
  const sentence = 'ISHU can discuss CommerceIQ, PostgreSQL, BM25, and EvidenceOS.';
  const tail = 'The last sentence is still spoken.';
  const phrases = speechPhrases((sentence + ' ').repeat(8) + tail);
  assert.ok(phrases.length > 2);
  assert.ok(phrases.every(phrase => phrase.length <= 190));
  assert.match(phrases[0], /Ishu.+Commerce I Q.+Postgres.+B M twenty-five.+Evidence O S/);
  assert.equal(phrases.at(-1).endsWith(tail), true);
  assert.deepEqual(speechPhrases('Measured 5.03 seconds.'), ['Measured 5.03 seconds.']);
});

function player() {
  const spoken = [];
  const notices = [];
  const states = [];
  class Utterance { constructor(text) { this.text = text; } }
  const speech = speechControl({
    SpeechSynthesisUtterance: Utterance,
    speechSynthesis: { cancel() {}, speak(part) { spoken.push(part); } },
  }, { state: value => states.push(value), voiceError: message => notices.push(message) });
  return { speech, spoken, notices, states };
}

test('a preview speaks once with the selected provider while responses remain muted', () => {
  const { speech, spoken } = player();
  assert.equal(speech.speak('Hi'), false);
  assert.equal(speech.speak('Hi', { preview: true, voice: natural }), true);
  assert.equal(spoken[0].voice, natural);
  assert.equal(spoken[0].lang, 'en-GB');
  spoken[0].onend();
  assert.equal(speech.speak('Later response'), false);
});

test('playback retries once with a local voice and stop invalidates remaining phrases', () => {
  const { speech, spoken, states, notices } = player();
  speech.enable(true);
  speech.speak('An answer with enough text to speak in several phrases. '.repeat(8), {
    voice: natural, fallbackVoice: familiar,
  });
  spoken[0].onerror({ error: 'network' });
  assert.equal(spoken[1].voice, familiar);
  assert.equal(spoken[1].text, spoken[0].text);
  spoken[1].onstart();
  spoken[1].onend();
  assert.equal(spoken[2].voice, familiar);
  speech.stopSpeaking();
  spoken[2].onend();
  assert.equal(spoken.length, 3);
  assert.deepEqual(states, ['speaking', 'idle']);
  assert.deepEqual(notices, []);
});
