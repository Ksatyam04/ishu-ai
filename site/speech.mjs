const natural = /\b(?:natural|neural|enhanced|premium)\b/i;
const locale = language => language.toLowerCase().replaceAll('_', '-');
const rootLanguage = language => locale(language).split('-')[0];

export function rankVoices(voices, language) {
  const wanted = locale(language);
  const score = voice => Number(natural.test(voice.name)) * 16 +
    (locale(voice.lang) === wanted ? 9 : 0) +
    (voice.localService ? 3 : 0) + (voice.default ? 1 : 0);
  return voices.filter(voice => voice.lang && rootLanguage(voice.lang) === rootLanguage(wanted))
    .sort((left, right) => score(right) - score(left));
}

const pronounced = {
  ISHU: 'Ishu', BillSense: 'Bill Sense', BookWise: 'Book Wise', CommerceIQ: 'Commerce I Q', OpsLedger: 'Ops Ledger',
  EvidenceOS: 'Evidence O S', PostgreSQL: 'Postgres', DuckDB: 'Duck D B',
  FastAPI: 'Fast A P I', BM25: 'B M twenty-five',
};

export function speechPhrases(text, limit = 190) {
  const normalized = text.replace(/\b(?:ISHU|BillSense|BookWise|CommerceIQ|OpsLedger|EvidenceOS|PostgreSQL|DuckDB|FastAPI|BM25)\b/g,
    term => pronounced[term]).replace(/\s+[—–]\s+/gu, '. ').replace(/\s+/gu, ' ').trim();
  const phrases = [];
  let current = '';
  for (const clause of normalized.split(/(?<=[.!?।])\s+/u)) {
    const sentence = clause.trim();
    if (!sentence) continue;
    if (current && current.length + sentence.length + 1 > limit) {
      phrases.push(current);
      current = '';
    }
    for (const word of sentence.split(' ')) {
      if (current && current.length + word.length + 1 > limit) {
        phrases.push(current);
        current = '';
      }
      current = current ? current + ' ' + word : word;
    }
  }
  if (current) phrases.push(current);
  return phrases;
}

export function speechControl(browser, callbacks) {
  const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  let recognition;
  let utterance;
  let recording;
  let enabled = false;

  function stopSpeaking() {
    const previous = utterance;
    utterance = null;
    const clip = recording;
    recording = null;
    clip?.pause();
    browser.speechSynthesis?.cancel();
    if (previous || clip) callbacks.state('idle');
  }

  function cancel() {
    const previous = recognition;
    recognition = null;
    previous?.abort();
    stopSpeaking();
    callbacks.state('idle');
  }

  function listen(language) {
    if (!Recognition) {
      callbacks.notice('Voice recognition is unavailable here. Use the text box.');
      return false;
    }
    if (recognition) {
      recognition.stop();
      return false;
    }
    stopSpeaking();
    const active = new Recognition();
    recognition = active;
    active.lang = language;
    active.interimResults = true;
    active.continuous = false;
    active.maxAlternatives = 1;
    let final = '';
    let hasError = false;
    active.onstart = () => { if (recognition === active) callbacks.state('listening'); };
    active.onspeechstart = () => { if (recognition === active) callbacks.state(callbacks.detect ? 'detected' : 'transcribing'); };
    active.onresult = event => {
      if (recognition !== active) return;
      let interim = '';
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        if (result.isFinal) final += result[0].transcript + ' ';
        else interim += result[0].transcript;
      }
      if (callbacks.detect) callbacks.state('transcribing');
      callbacks.transcript((final + interim).trim());
    };
    active.onerror = event => {
      if (recognition !== active) return;
      hasError = true;
      const reason = event.error === 'not-allowed' ? 'Microphone permission was denied.' :
        event.error === 'no-speech' ? 'I didn’t hear speech.' : 'Recognition was interrupted.';
      callbacks.notice(reason + ' You can type your question below.');
      callbacks.state('error');
    };
    active.onend = () => {
      if (recognition !== active) return;
      recognition = null;
      if (!hasError) callbacks.state('idle');
      if (!hasError && final.trim()) callbacks.submit(final.trim());
    };
    try {
      active.start();
      return true;
    } catch {
      recognition = null;
      callbacks.state('error');
      callbacks.notice('Voice input could not start. You can type your question.');
      return false;
    }
  }

  function speak(text, settings = {}) {
    const { speechSynthesis: engine, SpeechSynthesisUtterance: Utterance } = browser;
    if ((!enabled && !settings.preview) || !engine || !Utterance || recognition) return false;
    const phrases = speechPhrases(text);
    if (!phrases.length) return false;
    stopSpeaking();
    let voice = settings.voice;
    let triedFallback = false;
    function play(index) {
      const active = new Utterance(phrases[index]);
      utterance = active;
      active.lang = voice?.lang ?? settings.language ?? 'en-IN';
      active.rate = settings.rate ?? .92;
      active.volume = settings.volume ?? .8;
      if (voice) active.voice = voice;
      let started = false;
      active.onstart = () => {
        if (utterance !== active) return;
        started = true;
        if (index === 0) callbacks.state('speaking');
        callbacks.boundary?.();
      };
      active.onboundary = () => { if (utterance === active) callbacks.boundary?.(); };
      active.onend = () => {
        if (utterance !== active) return;
        if (index + 1 < phrases.length) play(index + 1);
        else {
          utterance = null;
          callbacks.state('idle');
        }
      };
      active.onerror = event => {
        if (utterance !== active) return;
        if (!started && !triedFallback && settings.fallbackVoice &&
            ['voice-unavailable', 'language-unavailable', 'network', 'synthesis-unavailable', 'synthesis-failed'].includes(event.error)) {
          triedFallback = true;
          voice = settings.fallbackVoice;
          play(index);
          return;
        }
        utterance = null;
        callbacks.state('idle');
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          callbacks.voiceError?.('The browser could not play this voice. Try another voice in Settings.');
        }
      };
      try {
        engine.speak(active);
      } catch {
        active.onerror({ error: 'synthesis-failed' });
      }
    }
    play(0);
    return true;
  }

  function playRecording(url, { volume, fallback }) {
    if (!enabled || !browser.Audio || recognition) return false;
    stopSpeaking();
    const clip = new browser.Audio(url);
    recording = clip;
    clip.volume = volume;
    const ended = () => {
      if (recording !== clip) return false;
      recording = null;
      callbacks.state('idle');
      return true;
    };
    const failed = () => { if (ended()) fallback(); };
    clip.onplaying = () => {
      if (recording !== clip) return;
      callbacks.state('speaking');
      callbacks.boundary?.();
    };
    clip.ontimeupdate = () => { if (recording === clip && !clip.paused) callbacks.boundary?.(); };
    clip.onended = ended;
    clip.onerror = failed;
    try { clip.play().catch(failed); }
    catch { failed(); }
    return true;
  }

  return {
    canPlayRecording: typeof browser.Audio === 'function',
    playRecording,
    canListen: Boolean(Recognition), canSpeak: Boolean(browser.speechSynthesis && browser.SpeechSynthesisUtterance),
    listen, speak, cancel, stopSpeaking,
    enable: value => { enabled = Boolean(value); if (!enabled) stopSpeaking(); },
    isListening: () => Boolean(recognition),
  };
}
