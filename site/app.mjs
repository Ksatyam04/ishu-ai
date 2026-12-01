import { byId, profile, projects } from './catalog.mjs';
import { interpret, normalize, repoLink, safeAction, sourceLink } from './intelligence.mjs';
import { speechControl } from './speech.mjs';

const get = selector => document.querySelector(selector);
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function link(label, url) {
  const node = element('a', label);
  node.href = url;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  return node;
}
const stage = get('.core-stage');
const query = get('#query');
const voiceNote = get('#voice-note');
const mic = get('#microphone');
const response = get('#response');
const detail = get('#detail');
const breadcrumbs = [];
let view = { type: 'home' };
let selected;
let snapshot = { projects: {}, earlier: [] };
let voiceOn = false;
let audio;
let meterSession = 0;

function state(next) {
  stage.dataset.state = next;
  get('#core-state').textContent = {
    idle: navigator.onLine ? 'Ready for input' : 'Offline · local knowledge',
    listening: 'Listening', transcribing: 'Transcribing', searching: 'Retrieving project evidence',
    speaking: 'Speaking', presenting: 'Project presentation', error: 'Text input available',
  }[next];
  const capturing = next === 'listening' || next === 'transcribing';
  mic.setAttribute('aria-pressed', String(capturing));
  mic.setAttribute('aria-label', capturing ? 'Stop voice input' : 'Start voice input');
  if (['idle', 'error', 'presenting', 'speaking'].includes(next)) stopMeter();
}

function stopMeter() {
  meterSession++;
  if (audio) {
    for (const track of audio.stream.getTracks()) track.stop();
    audio.context.close().catch(() => {});
    audio = undefined;
  }
  get('#waveform').hidden = true;
}

async function startMeter() {
  if (!get('#meter').checked || !navigator.mediaDevices?.getUserMedia || !window.AudioContext) return;
  const session = ++meterSession;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (session !== meterSession || !speech.isListening()) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    const context = new AudioContext();
    audio = { stream, context };
    await context.resume();
    if (session !== meterSession) return;
    const meter = context.createAnalyser();
    meter.fftSize = 256;
    context.createMediaStreamSource(stream).connect(meter);
    const samples = new Uint8Array(meter.fftSize);
    const canvas = get('#waveform');
    const draw = canvas.getContext('2d');
    if (!draw) { stopMeter(); return; }
    canvas.hidden = false;
    const frame = () => {
      if (session !== meterSession) return;
      meter.getByteTimeDomainData(samples);
      draw.clearRect(0, 0, canvas.width, canvas.height);
      draw.strokeStyle = '#96ffe5';
      draw.beginPath();
      samples.forEach((value, index) => {
        const x = index * canvas.width / (samples.length - 1);
        const y = value * canvas.height / 256;
        if (index === 0) draw.moveTo(x, y);
        else draw.lineTo(x, y);
      });
      draw.stroke();
      requestAnimationFrame(frame);
    };
    frame();
  } catch {
    if (session === meterSession) stopMeter();
  }
}

const speech = speechControl(window, {
  state, notice: value => { voiceNote.textContent = value; },
  transcript: value => { query.value = value; },
  submit: ask,
});
mic.disabled = !speech.canListen;
get('#voice-toggle').disabled = !speech.canSpeak;
if (!speech.canListen) voiceNote.textContent = 'Voice input is unavailable in this browser. The text box is ready.';
const getVoices = () => window.speechSynthesis?.getVoices?.() ?? [];
function loadVoiceChoices() {
  const select = get('#voice-choice');
  const saved = select.value;
  select.replaceChildren(new Option('Browser default', ''));
  for (const voice of getVoices()) select.add(new Option(voice.name + ' · ' + voice.lang, voice.voiceURI));
  if ([...select.options].some(option => option.value === saved)) select.value = saved;
}
window.speechSynthesis?.addEventListener('voiceschanged', loadVoiceChoices);
loadVoiceChoices();
function speakingSettings(language = get('#language').value) {
  return {
    language, voice: getVoices().find(voice => voice.voiceURI === get('#voice-choice').value),
    rate: Number(get('#rate').value), volume: Number(get('#volume').value),
  };
}

function renderList() {
  const term = normalize(get('#project-search').value);
  const match = projects.filter(project => normalize([project.name, project.area, ...project.stack, project.concepts,
    snapshot.projects[project.id]?.stage ?? 'in development'].join(' ')).includes(term));
  const target = get('#project-list');
  target.replaceChildren(...match.map(project => {
    const tile = element('button', undefined, 'project-card ' + project.color);
    tile.type = 'button';
    tile.dataset.project = project.id;
    tile.setAttribute('aria-pressed', String(view.id === project.id));
    tile.append(element('span', project.area, 'area'), element('strong', project.name), element('small', project.summary));
    tile.addEventListener('click', () => navigate({ type: 'project', id: project.id }));
    return tile;
  }));
  if (!match.length) target.append(element('p', 'No flagship projects match your search.'));
}

function renderDetail(action) {
  const project = byId[action.id];
  detail.hidden = false;
  detail.replaceChildren();
  const info = snapshot.projects[project.id];
  const heading = element('h3', project.name);
  heading.id = 'detail-title';
  detail.append(heading, element('p', project.summary), element('p', info?.stage || 'In development', 'detail-state'));
  const tabs = element('div', undefined, 'detail-tabs');
  for (const [type, label] of [['project', 'Overview'], ['architecture', 'Architecture'], ['code', 'Code'], ['demo', 'Demo']]) {
    const button = element('button', label);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(type === action.type));
    button.addEventListener('click', () => navigate({ type, id: project.id }));
    tabs.append(button);
  }
  detail.append(tabs);
  if (action.type === 'architecture') {
    detail.append(element('p', 'Project architecture and implementation contracts.'));
    const row = element('div', undefined, 'components');
    for (const [name, description] of project.components) {
      const part = element('details');
      part.append(element('summary', name), element('p', description));
      row.append(part);
    }
    detail.append(row);
  } else if (action.type === 'code') {
    const files = Array.isArray(info?.files) ? info.files : [];
    detail.append(element('p', 'Public source and design contracts.'));
    for (const path of project.code) {
      const url = sourceLink(project.id, path);
      if (url && files.includes(path)) detail.append(link(path, url));
    }
  } else if (action.type === 'demo') {
    detail.append(element('p', 'A verified product video is pending for this project.'));
  } else {
    detail.append(element('p', project.problem), element('p', project.stack.join(' · ')));
    if (info?.checks?.length) {
      const list = element('ul');
      for (const check of info.checks) list.append(element('li', check));
      detail.append(element('h4', 'Recorded verification'), list);
    }
  }
  detail.append(link('Open GitHub repository', repoLink(project.id)));
  if (info?.report === true) detail.append(link('Public test report', repoLink(project.id) + '/blob/HEAD/docs/test-results.md'));
}

function navigate(input, history = true, focus = true) {
  const action = safeAction(input);
  if (!action) return;
  if (action.type === 'back') {
    navigate(breadcrumbs.pop() || { type: 'home' }, false);
    return;
  }
  if (history && (view.type !== action.type || view.id !== action.id)) {
    breadcrumbs.push(view);
    if (breadcrumbs.length > 20) breadcrumbs.shift();
  }
  view = action;
  selected = action.id;
  if (selected) {
    renderDetail(action);
    state('presenting');
    if (focus) detail.focus();
  } else {
    detail.hidden = true;
    if (focus && action.type === 'projects') get('#projects-title').focus();
    if (focus && action.type === 'home') query.focus();
  }
  renderList();
}

function ask(question) {
  const message = question.trim();
  if (!message) return;
  speech.cancel();
  stopMeter();
  state('searching');
  const result = interpret(message, { project: selected });
  const entry = element('article');
  entry.append(element('p', message, 'query'), element('p', result.text));
  for (const citation of result.citations) entry.append(link(citation.label, citation.url));
  response.append(entry);
  while (response.children.length > 12) response.firstElementChild.remove();
  response.hidden = false;
  response.scrollTop = response.scrollHeight;
  query.value = '';
  if (result.action) navigate(result.action, true, result.action.type !== 'home');
  else state('idle');
  speech.speak(result.text, speakingSettings(result.language));
}

function drawMesh() {
  const group = get('#mesh');
  const ns = 'http://www.w3.org/2000/svg';
  const points = Array.from({ length: 68 }, (_, index) => {
    const y = 1 - 2 * (index + .5) / 68;
    const radius = Math.sqrt(1 - y * y);
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    return [310 + Math.cos(angle) * radius * 149, 310 + y * 149, Math.sin(angle) * radius];
  });
  for (const [index, [x, y, depth]] of points.entries()) {
    for (const [otherX, otherY, otherDepth] of points.slice(index + 1)) {
      const distance = Math.hypot(x - otherX, y - otherY, 125 * (depth - otherDepth));
      if (distance > 48 || distance < 15) continue;
      const line = document.createElementNS(ns, 'line');
      for (const [key, val] of Object.entries({x1:x,y1:y,x2:otherX,y2:otherY,stroke:'#9ef7ee','stroke-opacity':depth > 0 ? .35 : .13})) line.setAttribute(key,val);
      group.append(line);
    }
    const dot = document.createElementNS(ns, 'circle');
    for (const [key, val] of Object.entries({cx:x,cy:y,r:depth > .4 ? 2.15 : 1.2,fill:'#8cf5e8',opacity:depth > 0 ? .85 : .25})) dot.setAttribute(key,val);
    group.append(dot);
  }
}

get('#ask').addEventListener('submit', event => { event.preventDefault(); ask(query.value); });
mic.addEventListener('click', () => { if (speech.listen(get('#language').value)) startMeter(); else stopMeter(); });
get('#voice-toggle').addEventListener('click', event => {
  voiceOn = !voiceOn;
  speech.enable(voiceOn);
  event.currentTarget.textContent = voiceOn ? 'Mute voice' : 'Enable voice';
  event.currentTarget.setAttribute('aria-pressed', String(voiceOn));
  if (voiceOn) speech.speak(profile.intro, speakingSettings());
});
for (const button of document.querySelectorAll('[data-query]')) button.addEventListener('click', () => ask(button.dataset.query));
for (const item of document.querySelectorAll('[data-nav]')) item.addEventListener('click', event => { event.preventDefault(); navigate({type:item.dataset.nav}); });
get('#project-search').addEventListener('input', renderList);
get('#settings-button').addEventListener('click', event => {
  const panel = get('#settings');
  panel.hidden = !panel.hidden;
  event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
  if (!panel.hidden) get('#language').focus();
});
get('#low-motion').addEventListener('change', event => document.documentElement.classList.toggle('reduced', event.target.checked));
get('#clear-chat').addEventListener('click', () => { speech.cancel(); response.replaceChildren(); response.hidden = true; breadcrumbs.length = 0; navigate({type:'home'}, false); });
document.addEventListener('keydown', event => { if (event.key === 'Escape') { speech.cancel(); stopMeter(); } });
window.addEventListener('offline', () => { if (!speech.isListening()) state('idle'); });
window.addEventListener('online', () => { if (!speech.isListening()) state('idle'); });
window.addEventListener('pagehide', () => { speech.cancel(); stopMeter(); });
drawMesh();
renderList();
state('idle');
fetch('./knowledge/snapshot.json').then(result => {
  if (!result.ok) throw new Error('Snapshot unavailable');
  return result.json();
}).then(data => {
  if (data.schema !== 1 || !data.projects || typeof data.projects !== 'object') return;
  snapshot = data;
  renderList();
  if (view.id) renderDetail(view);
  const items = Array.isArray(data.earlier) ? data.earlier : [];
  const earlier = get('#earlier');
  for (const item of items) {
    if (!item || !/^[a-zA-Z0-9_.-]{1,100}$/.test(item.id) || typeof item.area !== 'string') continue;
    const row = element('li');
    row.append(link(item.id, 'https://github.com/Ksatyam04/' + encodeURIComponent(item.id)),
      document.createTextNode(' · ' + item.area));
    earlier.append(row);
  }
  get('#discovery').hidden = earlier.children.length === 0;
}).catch(() => {});
