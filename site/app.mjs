import { byId, earlierById, earlierProjects, owner, projects, selfProject } from './catalog.mjs';
import { academicOverview, ownerOverview, publicProfile } from './profile.mjs';
import { interpret, normalize, rank, repoLink, safeAction } from './intelligence.mjs';
import { rankVoices, speechControl } from './speech.mjs';
import { createCore } from './core.mjs';
import { sessionState, states } from './state.mjs';
import { createCues } from './sound.mjs';
import { caseStudies, previews } from './project-evidence.mjs';
import { approvedDeployment, deploymentRecord } from './deployments.mjs';
import snapshot from './knowledge/snapshot.json' with { type: 'json' };
import deployments from './knowledge/live-project-registry.json' with { type: 'json' };

const get = selector => document.querySelector(selector);
const workspace = get('#workspace');
const scene = get('#scene');
const title = get('#scene-title');
const content = get('#scene-content');
const query = get('#query');
const mic = get('#microphone');
const note = get('#voice-note');
const response = get('#response');
const attribution = get('#knowledge-source');
const introduction = 'Hi, I’m ISHU. Ask me about Satyam Kumar’s projects, or let’s look at the code.';
const studioGreeting = new URL('./media/ishu-welcome.ogg', import.meta.url).href;
const views = [];
function verifiedEarlier(project) {
  return project.demoLabel ? approvedDeployment(deployments, project) : null;
}

function demoLinks(project, demo) {
  const launch = external(project.demoLabel, demo.url);
  return demo.originalUrl ? [external(project.original.label, demo.originalUrl), launch] : [launch];
}
const history = [];
const localScenes = new Set(['profile', 'comparison', 'earlier', 'release', 'live', 'github', 'portfolio']);
let view = { type: 'home' };
let selected;
let prior;
let profileContext;
let profileResponse;
const publicRepositories = Array.isArray(snapshot.collection) ? snapshot.collection : [];
const archivedRepositories = new Set(publicRepositories.filter(record => record?.visibility === 'public' &&
  record.archived === true).map(record => record.name));
let meter;
let meterTicket = 0;
let voiceOn = false;

function node(tag, text, style) {
  const value = document.createElement(tag);
  if (text !== undefined) value.textContent = text;
  if (style) value.className = style;
  return value;
}

function external(label, url) {
  const pointer = node('a', label);
  pointer.href = url;
  pointer.target = '_blank';
  pointer.rel = 'noopener noreferrer';
  return pointer;
}

function button(label, handler) {
  const control = node('button', label);
  control.type = 'button';
  control.addEventListener('click', handler);
  return control;
}

const core = createCore(get('#core'), { lowMotion: () => get('#low-motion').checked });
const machine = sessionState(next => {
  workspace.dataset.state = next;
  const listening = ['LISTENING', 'VOICE_DETECTED', 'TRANSCRIBING'].includes(next);
  get('#state-label').textContent = states[next][0];
  mic.setAttribute('aria-pressed', String(listening));
  mic.setAttribute('aria-label', listening ? 'Stop voice input' : 'Start voice input');
  get('#stop').hidden = !(listening || next === 'SPEAKING' || next === 'PLAYING_MEDIA');
  core.update(next);
  if (!listening) stopMeter();
});
const settle = () => machine.set(!navigator.onLine ? 'OFFLINE' :
  view.type !== 'home' ? 'PRESENTING' : query === document.activeElement ? 'AWAITING_INPUT' : 'STANDBY');
const cues = createCues(() => get('#sound').checked, () => machine.current === 'SPEAKING');

function stopMeter() {
  meterTicket++;
  if (meter) {
    meter.stream.getTracks().forEach(track => track.stop());
    meter.context.close().catch(() => {});
    meter = undefined;
  }
  core.level(0);
}

async function startMeter() {
  if (!get('#meter').checked || !navigator.mediaDevices?.getUserMedia || !window.AudioContext) return;
  const ticket = ++meterTicket;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (ticket !== meterTicket || !speech.isListening()) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    const context = new AudioContext();
    meter = { context, stream };
    await context.resume();
    if (ticket !== meterTicket) return;
    const analyser = context.createAnalyser();
    analyser.fftSize = 128;
    context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    function read() {
      if (ticket !== meterTicket) return;
      analyser.getFloatTimeDomainData(samples);
      core.level(Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length));
      requestAnimationFrame(read);
    }
    read();
  } catch {
    if (ticket === meterTicket) stopMeter();
  }
}

const speech = speechControl(window, {
  state(next) {
    const value = { listening: 'LISTENING', detected: 'VOICE_DETECTED', transcribing: 'TRANSCRIBING',
      speaking: 'SPEAKING', error: 'ERROR_RECOVERY' }[next];
    if (value) machine.set(value);
    else settle();
    if (next === 'listening') cues.play('listening');
    if (next === 'error') cues.play('error');
  },
  detect: true,
  boundary: () => core.beat(),
  notice: message => { note.textContent = message; },
  voiceError: message => { note.textContent = message; get('#voice-detail').textContent = message; },
  transcript: message => { query.value = message; },
  submit: ask,
});

const voicePreference = 'ishu-response-voice';
const voiceChoices = () => window.speechSynthesis?.getVoices?.() ?? [];
const hasHindi = text => /\p{Script=Devanagari}/u.test(text);

function savedVoice() {
  try { return localStorage.getItem(voicePreference) ?? ''; }
  catch { return ''; }
}

function describeVoice() {
  const choices = voiceChoices();
  const expected = get('#language').value;
  const selected = choices.find(voice => voice.voiceURI === get('#voice-choice').value) ??
    rankVoices(choices, expected)[0];
  get('#voice-detail').textContent = selected ?
    selected.name + (selected.localService ? ' · On this device' : ' · Online via browser') :
    'Available voices are supplied by your browser.';
}

function refreshVoices() {
  const picker = get('#voice-choice');
  const previous = picker.value || savedVoice();
  const all = voiceChoices();
  const ranked = [...rankVoices(all, get('#language').value), ...all];
  picker.replaceChildren(new Option('Recommended voice', ''));
  const added = new Set();
  for (const voice of ranked) {
    if (added.has(voice.voiceURI)) continue;
    added.add(voice.voiceURI);
    picker.add(new Option(voice.name + ' · ' + voice.lang, voice.voiceURI));
  }
  if (added.has(previous)) picker.value = previous;
  describeVoice();
}

function say(answer, { preview = false, language = hasHindi(answer) ? 'hi-IN' : 'en-IN' } = {}) {
  if (!voiceOn && !preview) return;
  const all = voiceChoices();
  const ranked = rankVoices(all, language);
  const selected = all.find(voice => voice.voiceURI === get('#voice-choice').value);
  const voice = preview && selected ? selected : ranked.find(option => option === selected) ?? ranked[0];
  const fallbackVoice = rankVoices(all, voice?.lang ?? language).find(option => option !== voice && option.localService);
  speech.speak(answer, { preview, language, voice, fallbackVoice,
    rate: Number(get('#rate').value), volume: Number(get('#volume').value) });
}

function lists(rows) {
  const menu = node('div', undefined, 'scene-list');
  for (const row of rows) {
    const control = button('', () => navigate({ type: 'project', id: row.id }));
    control.append(node('strong', row.name), node('span', row.area));
    menu.append(control);
  }
  return menu;
}

function heading(kind, name) {
  get('#scene-type').textContent = kind;
  title.textContent = name;
}

function factList(entries) {
  const facts = node('dl');
  for (const [label, value] of entries) facts.append(node('dt', label), node('dd', value));
  return facts;
}

function evidenceLinks(project, study) {
  const links = node('div', undefined, 'scene-links');
  links.append(external('Read the implementation', studyLink(project, study, study.code)),
    external('Read the regression tests', studyLink(project, study, study.tests)));
  return links;
}

function studyLink(project, study, path) {
  return `${repoLink(project.id)}/blob/${study.commit}/${path}`;
}

function renderCaseStudy(project, study) {
  const feature = node('section', undefined, 'project-case');
  const facts = factList([['Design decision', study.decision], ['Trade-off', study.tradeoff],
    ['Test evidence', study.checks], ['Scope and limits', study.boundary]]);
  const links = evidenceLinks(project, study);
  feature.append(node('h3', study.title), facts, links);
  content.append(feature);
}

function verifiedLive(project) {
  return project.demoLabel ? null : approvedDeployment(deployments, project);
}

function deploymentOffline(project) {
  return deploymentRecord(deployments, project)?.availability === 'offline';
}

function projectStatus(project) {
  if (verifiedLive(project)) return 'Verified live';
  if (deploymentOffline(project)) return 'Public deployment offline';
  if (byId[project.id]) return 'In development · live application pending';
  if (verifiedEarlier(project)) return 'Verified synthetic demo';
  return 'Public source listing';
}

function renderComparePicker(project) {
  const form = node('form', undefined, 'compare-picker');
  const select = node('select');
  select.id = 'compare-project';
  select.required = true;
  const label = node('label', 'Compare with');
  label.htmlFor = select.id;
  const placeholder = node('option', 'Choose a project');
  placeholder.value = '';
  select.append(placeholder);
  for (const candidate of [...projects, ...earlierProjects.filter(verifiedEarlier), selfProject]) {
    if (candidate.id === project.id) continue;
    const option = node('option', candidate.name);
    option.value = candidate.id;
    select.append(option);
  }
  const submit = node('button', 'Compare');
  form.addEventListener('submit', event => {
    event.preventDefault();
    navigate({ type: 'comparison', ids: [project.id, select.value] });
  });
  form.append(label, select, submit);
  content.append(form);
}

function renderArchitecture(project, study) {
  content.append(node('p', 'Expand a component to see its role and the scope of its evidence.'));
  const flow = node('ol', undefined, 'architecture-flow');
  for (const [name, description] of project.components) {
    const step = node('li');
    const part = node('details');
    const implemented = study?.component === name;
    const summary = node('summary');
    summary.append(node('span', name), node('span', implemented ? 'Implementation evidence' : 'Design context', 'component-kind'));
    part.append(summary, node('p', description));
    if (implemented) {
      part.append(node('p', study.decision), node('p', study.boundary, 'technical'), evidenceLinks(project, study));
    } else if (study) {
      part.append(external('Read the architecture notes', studyLink(project, study, 'docs/architecture.md')));
    }
    step.append(part);
    flow.append(step);
  }
  content.append(flow);
}

function renderDetail(action) {
  const project = byId[action.id];
  const info = snapshot.projects[project.id];
  const study = caseStudies[project.id];
  const repository = repoLink(project.id);
  const revision = /^[a-f0-9]{40}$/.test(info?.commit) ? info.commit : null;
  const snapshotBase = revision ? `${repository}/blob/${revision}/` : null;
  heading(project.area, project.name);
  const tabs = node('div', undefined, 'scene-tabs');
  for (const [type, label] of [['project', 'Overview'], ['architecture', 'Architecture'], ['code', 'Source'], ['demo', 'Media and live']]) {
    const tab = button(label, () => navigate({ type, id: project.id }));
    tab.setAttribute('aria-pressed', String(type === action.type));
    tabs.append(tab);
  }
  content.append(tabs, node('p', projectStatus(project), 'project-status'));
  const links = node('div', undefined, 'scene-links');
  if (action.type === 'architecture') {
    renderArchitecture(project, study);
  } else if (action.type === 'code') {
    if (study) content.append(evidenceLinks(project, study));
    const files = Array.isArray(info?.files) ? info.files : [];
    for (const path of project.code) {
      if (snapshotBase && files.includes(path)) links.append(external(path, snapshotBase + path));
    }
  } else if (action.type === 'demo') {
    const live = verifiedLive(project);
    if (live) {
      links.append(external('Launch live application', live.url));
    } else if (deploymentOffline(project)) {
      content.append(node('p', 'The last registry review recorded this deployment as offline.'));
    } else {
      content.append(node('p', 'A verified live application is pending.'));
    }
    content.append(node('p', 'A verified product video is pending.'));
  } else {
    content.append(node('p', project.summary, 'project-lede'), node('p', project.problem),
      node('p', project.stack.join(' · '), 'technical'));
    renderComparePicker(project);
    if (study) renderCaseStudy(project, study);
  }
  if (snapshotBase && (action.type === 'project' || action.type === 'code')) {
    const date = snapshot.asOf.slice(0, 10);
    content.append(node('p', `Public source snapshot from ${date} · ${revision.slice(0, 7)}`, 'scene-meta'));
    if (action.type === 'project' && info.checks?.length) {
      content.append(node('p', 'Checks recorded in that snapshot · ' + info.checks.join(', '), 'technical'));
    }
    if (info.report === true) links.append(external('Public test report at snapshot revision', snapshotBase + 'docs/test-results.md'));
  }
  links.append(external('GitHub repository', repository));
  content.append(links);
}

function renderComparison(ids) {
  heading('Project evidence', 'Compare projects');
  const grid = node('div', undefined, 'comparison-grid');
  for (const id of ids) {
    const project = byId[id] ?? earlierById[id];
    const study = caseStudies[id];
    const card = node('article', undefined, 'comparison-project');
    const target = byId[id] ? { type: 'project', id } : { type: 'earlier-project', legacyId: id };
    const links = node('div', undefined, 'scene-links');
    links.append(button('Open ' + project.name, () => navigate(target)));
    if (study) links.append(external('Read ' + project.name + ' tests', studyLink(project, study, study.tests)));
    else links.append(external(project.name + ' source', repoLink(id)));
    card.append(node('h3', project.name), node('p', project.area, 'scene-meta'),
      node('p', projectStatus(project), 'project-status'), node('p', project.summary),
      factList([['Technology', project.stack.join(' · ')], ['Evidence focus', study?.title ?? project.method],
        ['Scope and limits', study?.boundary ?? earlierScope(project)]]),
      links);
    grid.append(card);
  }
  content.append(grid);
}

function earlierRow(project, date) {
  const control = button('', () => navigate({ type: 'earlier-project', legacyId: project.id }));
  const detail = date ? project.area + ' · ' + date : project.area +
    (verifiedEarlier(project) ? ' · Playable demo' : ' · Overview');
  const archive = archivedRepositories.has(project.repository) ? ' · Archived' : '';
  control.append(node('strong', project.name), node('span', detail + archive));
  return control;
}

function additionalPublicSources() {
  const known = new Set([...projects.map(project => project.id),
    ...earlierProjects.map(project => project.repository), selfProject.repository, owner].map(name => name.toLowerCase()));
  const seen = new Set();
  const reviews = new Map(snapshot.earlier.map(project => [project.id, project]));
  const sources = [];
  for (const record of publicRepositories) {
    if (record?.visibility !== 'public' || typeof record.name !== 'string' ||
        !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/.test(record.name) ||
        !Number.isSafeInteger(record.id) || record.id <= 0 || record.id === 1136151240 ||
        known.has(record.name.toLowerCase()) || seen.has(record.id)) continue;
    const approval = reviews.get(record.name);
    const review = /^[a-f\d]{40}$/.test(approval?.commit) ? approval : null;
    if (record.fork && !review) continue;
    known.add(record.name.toLowerCase());
    seen.add(record.id);
    const source = 'https://github.com/' + owner + '/' + record.name;
    sources.push({ ...record, source, review });
  }
  return sources;
}

function repositoryItem(record) {
  const url = record.review ? record.source + '/tree/' + record.review.commit : record.source;
  const item = node('li');
  const label = record.review ? 'Reviewed source' : record.empty ? 'Empty public repository' : 'Public source';
  item.dataset.search = normalize(record.name.replace(/[_.-]/g, ' ') + ' ' + (record.review?.area ?? ''));
  item.append(external(record.name, url), node('span', ' · ' + [
    label, record.archived && 'Archived', record.fork && 'Fork',
  ].filter(Boolean).join(' · ')));
  return item;
}

function renderEarlier(latest) {
  heading('Repository collection', latest ? 'Recent public work' : 'Earlier projects');
  const available = new Map(snapshot.earlier.map(project => [project.id, project.updated]));
  const earlier = new Map(earlierProjects.map(project => [project.repository, project]));
  const menu = node('div', undefined, 'scene-list');
  if (!latest) {
    for (const project of earlierProjects) menu.append(earlierRow(project));
    content.append(menu);
    const reviewed = additionalPublicSources().filter(record => record.review);
    if (reviewed.length) {
      const sources = node('ul', undefined, 'repository-list');
      for (const record of reviewed) sources.append(repositoryItem(record));
      content.append(node('h3', 'Reviewed public source'), sources);
    }
    return;
  }
  const candidates = [
    ...earlierProjects.map(project => ({ id: project.repository, updated: available.get(project.repository) })),
    ...projects.map(project => ({ id: project.id, updated: snapshot.projects[project.id]?.updated })),
  ].filter(item => /^\d{4}-\d\d-\d\dT/.test(item.updated ?? ''))
    .sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 4);
  for (const item of candidates) {
    const date = item.updated.slice(0, 10);
    if (earlier.has(item.id)) menu.append(earlierRow(earlier.get(item.id), date));
    else {
      const control = button('', () => navigate({ type: 'project', id: item.id }));
      control.append(node('strong', byId[item.id].name), node('span', date));
      menu.append(control);
    }
  }
  content.append(candidates.length ? menu : node('p', 'No approved dates are available in the project snapshot.'));
}

function earlierScope(project) {
  return [project.persistence, project.limitation].filter(Boolean).join(' ');
}

function renderEarlierProject(project) {
  heading(project.area, project.name);
  content.append(node('p', project.summary), node('h3', 'What you can try'), node('p', project.workflow));
  const demo = verifiedEarlier(project);
  if (demo || verifiedLive(project) || deploymentOffline(project)) {
    content.prepend(node('p', projectStatus(project), 'project-status'));
  }
  const links = node('div', undefined, 'scene-links');
  if (demo) links.append(...demoLinks(project, demo));
  else if (project.id !== selfProject.id && !deploymentOffline(project)) {
    content.append(node('p', 'A verified public demo is pending.', 'scene-meta'));
  }
  if (project.original) links.append(external('Original HTML source', project.original.source));
  if (demo && project.releaseSourceLabel) links.append(external(project.releaseSourceLabel, demo.source));
  links.append(external(project.name + ' GitHub repository', repoLink(project.id)));
  content.append(links);
  if (demo && previews[project.id]) content.append(projectPreview(previews[project.id]));
  content.append(node('h3', 'How it works'), node('p', project.method),
    node('p', [project.fileImport, earlierScope(project)].filter(Boolean).join(' '), 'technical'),
    button('All projects', () => navigate({ type: 'portfolio' })));
  if (demo || verifiedLive(project)) renderComparePicker(project);
}

function projectPreview(preview) {
  const image = node('img', undefined, 'project-preview');
  image.src = new URL(preview.path, import.meta.url).href;
  image.alt = preview.alt;
  image.width = 576;
  image.height = 360;
  image.loading = 'lazy';
  image.decoding = 'async';
  return image;
}

function showcaseSection(label, entries, layout) {
  const section = node('section', undefined, 'showcase-section');
  const menu = node('div', undefined, 'scene-list showcase-list showcase-' + layout);
  for (const project of entries) {
    const demo = verifiedEarlier(project);
    const item = node('article', undefined, 'showcase-entry');
    const target = byId[project.id] ? { type: 'project', id: project.id }
      : { type: 'earlier-project', legacyId: project.id };
    const control = button('', () => navigate(target));
    const archive = archivedRepositories.has(project.repository ?? project.id) ? ' · Archived' : '';
    control.append(node('strong', project.name), node('span', project.area + archive));
    item.dataset.search = normalize([project.name, project.area, project.summary, ...project.stack,
      ...(project.aliases ?? []), project.concepts ?? ''].join(' '));
    const preview = demo && previews[project.id];
    if (preview) item.append(projectPreview(preview));
    item.append(control, node('p', preview?.result ?? caseStudies[project.id]?.title ?? project.summary));
    if (demo) {
      const actions = node('div', undefined, 'showcase-launches');
      actions.append(...demoLinks(project, demo));
      item.append(actions);
    }
    menu.append(item);
  }
  section.append(node('h3', label), menu);
  return section;
}

function projectSearch(sections) {
  const bar = node('div', undefined, 'project-search');
  const field = node('input');
  field.type = 'search';
  field.placeholder = 'Name, technology or topic';
  field.setAttribute('aria-label', 'Search projects');
  const records = sections.map(section => [...section.querySelectorAll('[data-search]')]);
  const status = node('p', `${records.flat().length} projects`);
  status.setAttribute('role', 'status');
  field.addEventListener('input', () => {
    const terms = normalize(field.value).split(' ').filter(Boolean);
    let count = 0;
    for (const [index, items] of records.entries()) {
      let visible = 0;
      for (const item of items) {
        item.hidden = !terms.every(term => item.dataset.search.includes(term));
        if (!item.hidden) visible++;
      }
      sections[index].hidden = !visible;
      count += visible;
    }
    status.textContent = count ? `${count} ${count === 1 ? 'project' : 'projects'}` : 'No matching projects';
  });
  bar.append(field, status);
  return bar;
}

function render(action) {
  content.replaceChildren();
  content.scrollTop = 0;
  if (action.id) { renderDetail(action); return; }
  switch (action.type) {
    case 'profile':
      heading('Professional profile', publicProfile.person.name);
      content.append(node('p', profileResponse?.text ?? ownerOverview()));
      if (profileResponse?.evidence?.length) {
        content.append(node('p', profileResponse.evidence.map(source => source.label).join(' · '), 'technical'));
      }
      for (const citation of profileResponse?.citations ?? []) {
        content.append(external(citation.label, citation.url));
      }
      if (profileResponse?.text !== academicOverview()) {
        const details = node('details');
        details.append(node('summary', 'Academic overview'), node('p', academicOverview()));
        content.append(details);
      }
      content.append(external('GitHub profile', 'https://github.com/' + owner));
      break;
    case 'comparison':
      renderComparison(action.ids);
      break;
    case 'portfolio': {
      heading('', 'All projects');
      const demos = earlierProjects.filter(verifiedEarlier);
      const sections = [];
      if (demos.length) sections.push(showcaseSection('Earlier project demos', demos, 'demos'));
      sections.push(showcaseSection('Flagships in development', projects, 'index'));
      const other = earlierProjects.filter(project => !demos.includes(project));
      sections.push(showcaseSection('More projects', [...other, selfProject], 'index'));
      const discovered = node('ul', undefined, 'repository-list');
      for (const record of additionalPublicSources()) discovered.append(repositoryItem(record));
      if (discovered.childElementCount) {
        const section = node('section', undefined, 'showcase-section');
        section.append(node('h3', 'Further public repositories'), discovered);
        sections.push(section);
      }
      content.append(projectSearch(sections), ...sections);
      break;
    }
    case 'earlier': renderEarlier(false); break;
    case 'earlier-project': renderEarlierProject(earlierById[action.legacyId]); break;
    case 'release': renderEarlier(true); break;
    case 'github':
      heading('Public source', 'GitHub');
      content.append(external('Open Satyam Kumar’s GitHub profile', 'https://github.com/' + owner));
      break;
    case 'live':
      heading('Deployment registry', 'Live applications');
      for (const project of [selfProject, ...projects]) {
        const live = verifiedLive(project);
        if (live) content.append(external(project.name, live.url));
      }
      const links = node('ul');
      for (const project of earlierProjects) {
        const demo = verifiedEarlier(project);
        if (demo) {
          const item = node('li');
          item.append(...demoLinks(project, demo));
          links.append(item);
        }
      }
      if (links.childElementCount) content.append(node('h3', 'Earlier project demos'), links);
      if (projects.some(project => !verifiedLive(project))) {
        content.append(node('p', 'Flagship project deployment evidence is pending.'));
      }
      break;
    default: {
      heading('Repository collection', action.filter ? 'Projects using ' + action.filter : 'Flagship engineering');
      if (!action.filter) {
        content.append(lists(projects), button('Earlier projects', () => navigate({ type: 'earlier' })));
        break;
      }
      const matches = project => project.stack.some(item => normalize(item).includes(action.filter));
      const flags = projects.filter(matches);
      const older = earlierProjects.filter(matches);
      if (flags.length) content.append(node('h3', 'Flagship projects'), lists(flags));
      if (older.length) {
        const group = node('div', undefined, 'scene-list');
        for (const item of older) group.append(earlierRow(item));
        content.append(node('h3', 'Earlier projects'), group);
      }
      if (!flags.length && !older.length) content.append(node('p', 'No approved projects list that technology.'));
    }
  }
}

function validate(action) {
  if (!action || typeof action !== 'object') return null;
  if (action.type === 'comparison') {
    if (!Array.isArray(action.ids)) return null;
    const ids = [...new Set(action.ids)].filter(id => Object.hasOwn(byId, id) || Object.hasOwn(earlierById, id)).slice(0, 4);
    return ids.length > 1 ? { type: action.type, ids } : null;
  }
  if (action.type === 'earlier-project') {
    return Object.hasOwn(earlierById, action.legacyId) ? { type: action.type, legacyId: action.legacyId } : null;
  }
  if (localScenes.has(action.type)) return { type: action.type };
  const permitted = safeAction(action);
  if (permitted?.type === 'projects' && /^[a-z0-9.+-]{1,24}$/.test(action.filter ?? '')) permitted.filter = action.filter;
  return permitted;
}

function navigate(request, push = true) {
  const action = validate(request);
  if (!action) return;
  if (action.type === 'back') {
    const saved = views.pop();
    selected = saved?.selected;
    prior = saved?.prior;
    profileContext = saved?.profileContext;
    profileResponse = saved?.profileResponse;
    navigate(saved?.view ?? { type: 'home' }, false);
    return;
  }
  const different = JSON.stringify(action) !== JSON.stringify(view);
  if (different && push) {
    views.push({ view, selected, prior, profileContext, profileResponse });
    if (views.length > 18) views.shift();
  }
  const focus = action.id ?? action.legacyId;
  if (focus && focus !== selected) {
    prior = selected;
    selected = focus;
  }
  if (focus || action.type === 'portfolio' || (push && action.type === 'home')) profileContext = undefined;
  view = action;
  workspace.dataset.view = action.type;
  const showing = action.type !== 'home';
  machine.set('NAVIGATING');
  scene.hidden = !showing;
  workspace.dataset.layout = showing ? 'scene' : 'standby';
  if (showing) {
    render(action);
    title.focus({ preventScroll: true });
    if (different) cues.play('open');
  } else {
    if (different) cues.play('close');
    query.focus({ preventScroll: true });
  }
  settle();
}

const special = [
  [/^(?:show(?: me)? |list )?all (?:his |the )?projects[?!.]*$/u,
    'Here are the flagship and earlier projects in one view.', { type: 'portfolio' }],
  [/^(?:hi|hey|hello)[ !,.]*(?:ishu)?[!.]*$/u, 'Hello. How can I help you explore Satyam’s work?'],
  [/^(?:(?:return|go|back) to )?(?:standby|home)[!.]*$/u, 'Standing by.', { type: 'home' }],
  [/^(?:show(?: me)? |list )?(?:his |the )?(?:earlier|previous|older) (?:work|projects)[?!.]*$/u, 'Here is the earlier-work collection.', { type: 'earlier' }],
  [/^(?:show(?: me)? |what is )?(?:his |the )?(?:recent|newest|latest) projects?[?!.]*$/u, 'Here is the approved recent public work.', { type: 'release' }],
  [/^(?:which|what) (?:applications|apps|projects) (?:are live|can i try)(?: right now)?[?!.]*$/u, 'Here are the verified live application links.', { type: 'live' }],
  [/^(?:show(?: me)?|open) (?:his |satyam’s |satyam's )?(?:github|github profile)[?!.]*$/u, 'Here is Satyam’s public GitHub profile.', { type: 'github' }],
  [/^(?:what has (?:he|satyam) built|show(?: me)? (?:his |the )?(?:best |top )?(?:four |4 )?projects)[?!.]*$/u,
    'Here is the complete public collection.', { type: 'portfolio' }],
];

function ask(question) {
  const message = question.trim();
  if (!message) return;
  cues.unlock();
  speech.cancel();
  query.value = '';
  machine.set('UNDERSTANDING');
  const text = normalize(message);
  const matched = special.find(([pattern]) => pattern.test(text));
  const contextLive = byId[selected] && /^(?:launch|open|show)(?: me)? (?:the |its )?live (?:app|application|version)[?!.]*$/u.test(text);
  const comparePrior = byId[selected] && byId[prior] && /^compare (?:it|this)(?: project)? with (?:the other|the previous)(?: one| project)?[?!.]*$/u.test(text);
  const technology = /^which projects use ([a-z0-9.+-]{1,24})[?!.]*$/u.exec(text);
  let result;
  if (matched) result = { text: matched[1], action: matched[2] };
  else if (contextLive) result = { text: 'The project’s media and live panel lists verified options.', action: { type: 'demo', id: selected } };
  else if (comparePrior) result = { text: byId[selected].name + ' and ' + byId[prior].name + ' are ready to compare.',
    action: { type: 'comparison', ids: [selected, prior] } };
  else if (technology) result = { text: 'I filtered the approved projects by ' + technology[1] + '.',
    action: { type: 'projects', filter: technology[1] } };
  else {
    machine.set('RETRIEVING');
    result = interpret(message, { project: selected, profile: profileContext });
    if (result.profileContext) {
      profileResponse = result;
      result.action = { type: 'profile' };
    }
    if (result.intent === 'projects') {
      result.action = { type: 'portfolio' };
      if (!result.relatedProjects) result.text = 'Here is the complete public collection.';
    }
    if (result.intent === 'compare') result.action = { type: 'comparison',
      ids: result.comparisonIds ?? result.citations.map(item => item.url.split('/').at(-1)) };
  }
  machine.set('GENERATING');
  response.textContent = result.text;
  attribution.textContent = result.evidence?.map(source => source.label).join(' · ') ?? '';
  attribution.hidden = !attribution.textContent;
  history.unshift({ message, answer: result.text });
  if (history.length > 12) history.pop();
  showHistory();
  if (result.action) navigate(result.action);
  else settle();
  if (result.profileContext) profileContext = result.profileContext;
  say(result.text);
}

function showHistory() {
  const list = get('#history-items');
  list.replaceChildren(...history.map(({ message, answer }) => {
    const item = node('article');
    item.append(node('strong', message), node('p', answer));
    return item;
  }));
  if (!history.length) list.append(node('p', 'No messages in this session.'));
}

function drawer(id, show) {
  for (const name of ['settings', 'history']) {
    const visible = show && name === id;
    get('#' + name).hidden = !visible;
    get('#' + name + '-button').setAttribute('aria-expanded', String(visible));
  }
  (show ? get('#close-' + id) : get('#' + id + '-button')).focus();
}

function setVoice(enabled) {
  voiceOn = enabled;
  get('#spoken').checked = enabled && speech.canSpeak;
  speech.enable(enabled);
  get('#initialize').setAttribute('aria-pressed', String(enabled));
  get('#initialize span').textContent = enabled ? 'Mute voice' : 'Enable voice';
}

function interrupt() {
  speech.cancel();
  machine.set('INTERRUPTED');
  query.focus();
}

get('#initialize').addEventListener('click', () => {
  cues.unlock();
  if (voiceOn) { setVoice(false); return; }
  setVoice(true);
  response.textContent = introduction;
  const speakGreeting = () => say(introduction);
  if (get('#voice-choice').value || !speech.playRecording(studioGreeting, {
    volume: Number(get('#volume').value), fallback: speakGreeting,
  })) speakGreeting();
});
mic.addEventListener('click', () => {
  cues.unlock();
  if (speech.isListening()) {
    speech.listen(get('#language').value);
    return;
  }
  if (machine.current === 'SPEAKING') interrupt();
  if (speech.listen(get('#language').value)) startMeter();
});
get('#stop').addEventListener('click', interrupt);
get('#return').addEventListener('click', () => navigate({ type: 'back' }));
get('#ask').addEventListener('submit', event => { event.preventDefault(); ask(query.value); });
query.addEventListener('focus', () => {
  if (['STANDBY'].includes(machine.current)) settle();
});
for (const control of document.querySelectorAll('[data-query]')) control.addEventListener('click', () => ask(control.dataset.query));
for (const id of ['settings', 'history']) {
  get('#' + id + '-button').addEventListener('click', () => drawer(id, get('#' + id).hidden));
  get('#close-' + id).addEventListener('click', () => drawer(id, false));
}
get('#clear-chat').addEventListener('click', () => {
  history.length = 0;
  views.length = 0;
  selected = undefined;
  prior = undefined;
  profileContext = undefined;
  profileResponse = undefined;
  navigate({ type: 'home' }, false);
  response.textContent = introduction;
  attribution.hidden = true;
  showHistory();
});
get('#sound').addEventListener('change', () => { cues.unlock(); cues.play('initialize'); });
get('#low-motion').addEventListener('change', event => {
  workspace.dataset.lowMotion = String(event.target.checked);
  core.refresh();
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  for (const id of ['settings', 'history']) {
    if (!get('#' + id).hidden) { drawer(id, false); return; }
  }
  if (!get('#stop').hidden) { interrupt(); return; }
  if (view.type !== 'home') navigate({ type: 'back' });
});
for (const name of ['online', 'offline']) window.addEventListener(name, settle);
window.speechSynthesis?.addEventListener('voiceschanged', refreshVoices);
refreshVoices();
get('#initialize').disabled = !speech.canSpeak && !speech.canPlayRecording;
get('#spoken').disabled = !speech.canSpeak;
get('#voice-sample').disabled = !speech.canSpeak;
get('#voice-sample').addEventListener('click', () => {
  const chosen = voiceChoices().find(voice => voice.voiceURI === get('#voice-choice').value);
  const language = chosen?.lang ?? get('#language').value;
  const sample = language.toLowerCase().startsWith('hi') ?
    'नमस्ते। मैं ईशु हूँ। चलिए, एक प्रोजेक्ट देखते हैं।' : introduction;
  say(sample, { preview: true, language });
});
get('#voice-choice').addEventListener('change', event => {
  try { localStorage.setItem(voicePreference, event.target.value); } catch {}
  describeVoice();
});
get('#language').addEventListener('change', refreshVoices);
get('#spoken').addEventListener('change', event => setVoice(event.target.checked));
mic.disabled = !speech.canListen;
if (!speech.canListen) note.textContent = 'Voice input is unavailable in this browser. Type your question.';
showHistory();
settle();
