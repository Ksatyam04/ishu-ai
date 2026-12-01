export function speechControl(browser, callbacks) {
  const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  let recognition;
  let utterance;
  let enabled = false;

  function stopSpeaking() {
    const previous = utterance;
    utterance = null;
    browser.speechSynthesis?.cancel();
    if (previous) callbacks.state('idle');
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
    if (!enabled || !browser.speechSynthesis || !browser.SpeechSynthesisUtterance || recognition) return;
    stopSpeaking();
    const active = new browser.SpeechSynthesisUtterance(text.slice(0, 330));
    utterance = active;
    active.lang = settings.language ?? 'en-IN';
    active.rate = settings.rate ?? 1;
    active.volume = settings.volume ?? 0.8;
    if (settings.voice) active.voice = settings.voice;
    active.onstart = () => { if (utterance === active) callbacks.state('speaking'); };
    active.onboundary = () => { if (utterance === active) callbacks.boundary?.(); };
    active.onend = active.onerror = () => {
      if (utterance !== active) return;
      utterance = null;
      callbacks.state('idle');
    };
    browser.speechSynthesis.speak(active);
  }

  return {
    canListen: Boolean(Recognition), canSpeak: Boolean(browser.speechSynthesis && browser.SpeechSynthesisUtterance),
    listen, speak, cancel, stopSpeaking,
    enable: value => { enabled = Boolean(value); if (!enabled) stopSpeaking(); },
    isListening: () => Boolean(recognition),
  };
}
