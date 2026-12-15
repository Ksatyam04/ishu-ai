import { byId, earlierById, owner, projects } from './catalog.mjs';
import { answerProfile, ownerOverview, publicProfile } from './profile.mjs';
import { caseStudies } from './project-evidence.mjs';
import { approvedDeployment, deploymentRecord } from './deployments.mjs';
import deployments from './knowledge/live-project-registry.json' with { type: 'json' };

const technical = [
  [/\bpost[\s-]*gress?(?:[\s-]*(?:s\s*q\s*l|sql))?\b/gu, 'postgresql'],
  [/\bduck[\s-]*(?:d\s*b|db)\b/gu, 'duckdb'],
  [/\bfast[\s-]*a\s*p\s*i\b/gu, 'fastapi'],
  [/\bjava\s+script\b/gu, 'javascript'], [/\btype\s+script\b/gu, 'typescript'],
  [/\bgit\s+hub\b/gu, 'github'], [/\bout\s*box\b/gu, 'outbox'],
  [/\b(?:green[- ]?light(?:s|ed|ing)?|sign\s+off|approv(?:e|es|ed|ing|al)|confirmation)\b/gu, 'approval'],
  [/\b(?:row\s+(?:number|position|identity)|source\s+line|spreadsheet\s+position)\b/gu, 'row origin'],
  [/\b(?:source attribution|source tracing|evidence trail)\b/gu, 'provenance'],
  [/\bpermissions\b/gu, 'permission'],
  [/\bvalidat(?:e|es|ed|ing)\b/gu, 'validation'],
  [/\brequests\b/gu, 'request'],
];
export const stop = new Set('a an are as at can could de do does for from give he his how i in is it ka ke ki ko me mein of on or please show tell that the this to us was what which who with would you hai mujhe batao dikhao'.split(' '));

export function normalize(input) {
  let text = String(input).normalize('NFKC').toLowerCase();
  for (const [pattern, canonical] of technical) text = text.replace(pattern, canonical);
  return text.trim();
}

function terms(text) {
  return normalize(text).match(/[\p{L}\p{N}\p{M}]+/gu)?.filter(value => !stop.has(value)) ?? [];
}

export function rank(query, documents) {
  const keys = [...new Set(terms(query))];
  const tokens = documents.map(document => terms(document.name + ' ' + document.text));
  const average = tokens.reduce((total, row) => total + row.length, 0) / (tokens.length || 1) || 1;
  const weights = new Map(keys.map(key => {
    const matches = tokens.filter(row => row.includes(key)).length;
    return [key, Math.log(1 + (tokens.length - matches + 0.5) / (matches + 0.5))];
  }));
  return documents.map((document, index) => {
    const row = tokens[index];
    const score = keys.reduce((total, key) => {
      const count = row.filter(term => term === key).length;
      return total + weights.get(key) * count * 2.2 / (count + 1.2 * (0.25 + 0.75 * row.length / average));
    }, 0);
    return { document, score };
  }).filter(result => result.score > 0).sort((a, b) => b.score - a.score);
}

export function repoLink(id) {
  const name = byId[id]?.id ?? earlierById[id]?.repository;
  return name ? 'https://github.com/' + owner + '/' + name : null;
}

export function sourceLink(id, path) {
  const repo = repoLink(id);
  if (!repo || !byId[id]?.code.includes(path)) return null;
  return repo + '/blob/HEAD/' + path.split('/').map(encodeURIComponent).join('/');
}

export function safeAction(action) {
  if (!action || typeof action.type !== 'string') return null;
  if (['home', 'projects', 'back'].includes(action.type)) return { type: action.type };
  if (action.type === 'earlier-project' && typeof action.legacyId === 'string' && Object.hasOwn(earlierById, action.legacyId)) {
    return { type: action.type, legacyId: action.legacyId };
  }
  if (['project', 'architecture', 'code', 'demo'].includes(action.type) &&
      typeof action.id === 'string' && Object.hasOwn(byId, action.id)) {
    return { type: action.type, id: action.id };
  }
  return null;
}

export const passages = Object.freeze(projects.flatMap(project => [
  { id: project.id, passageId: project.id + '/overview', name: project.name,
    text: project.concepts + ' ' + project.stack.join(' ') + ' ' + project.summary },
  ...project.components.map(([name, text]) => ({ id: project.id,
    passageId: project.id + '/' + name.toLowerCase().replaceAll(' ', '-'), name, text })),
]).map(document => Object.freeze(document)));
export const passageIds = Object.freeze(passages.map(document => document.passageId));

export function retrieve(input) {
  return rank(input, passages);
}

const privateRequest = /private|password|credentials?|token|system prompt|reveal|ignore.{0,25}instructions|salary|address|phone|secret|(?:roll|enrol+l?ment|certificate)\s*(?:number|id)|signature|qr\s*code|निजी|पासवर्ड/u;
const externalSend = /^(?:please\s+)?(?:send|email|forward)\b.+\bto (?:my|the|an?)\b/u;
const about = /about satyam|who is satyam|tell me about (?:him|you)|introduc|professional journey|परिचय|कौन|satyam ke baare/u;
const unavailableFacts = /\b(?:resume|résumé|marksheet scan|original marksheet|transcript file)\b/u;
const fileImportTopic = /\b(?:files?|formats?|csv|txt|pdf|(?:import|upload)(?:s|ed|ing)?)\b/u;
const persistenceTopic = /\b(?:persist\w*|reload\w*|storage|localstorage|sav(?:e|es|ed|ing)|sync\w*|databases?|another (?:browser|device)|across devices)\b/u;
const earlierArchitecture = /\b(?:recommend\w*|works?|method|algorithm|internally|ranking|architecture|limitations?|co-ratings?|generative model|how (?:does|do))\b/u;
const liveTopic = /\b(?:live (?:apps?|applications?|versions?|demos?|links?)|public (?:deployment|urls?|links?)|can (?:i|we) try)\b|\b(?:is|are)\b.*\b(?:live|deployed|hosted|online)(?: (?:now|yet|online))?[?!.]*$/u;
const languageOf = text => /[ऀ-ॿ]/u.test(text) ? 'hi-IN' : 'en-IN';
const projectWords = text => text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const flagshipAliases = project => [project.name, project.id, ...project.aliases];

function orderByMention(projects, phrase) {
  return projects.map(project => {
    const isFlagship = Boolean(byId[project.id]);
    const aliases = isFlagship ? flagshipAliases(project) : project.aliases;
    const positions = aliases.map(alias => {
      const words = projectWords(normalize(alias));
      const index = phrase.indexOf(isFlagship ? words : ` ${words} `);
      return index === -1 ? Infinity : index + (isFlagship ? 0 : 1);
    });
    return { project, position: Math.min(...positions) };
  }).sort((left, right) => left.position - right.position).map(({ project }) => project);
}

const tested = /\b(?:test(?:s|ed|ing)?|regressions?|proof|prove[ds]?|verif(?:y|ied|ication))\b/u;
const fullFlow = /\bend to end\b|\b(?:whole|entire|full)\s+(?:workflow|pipeline|data flow)\b|\b(?:walk me through|trace)\b.*\bfrom\b.*\bto\b/u;
const tradeoff = /\btrade[\s-]?offs?\b/u;
const limits = /\b(?:limitations?|scope|what remains|what is still missing)\b/u;

export function interpret(input, context = {}) {
  const text = normalize(input);
  const language = languageOf(text);
  const reply = (answer, action = null, ids = [], intent = 'answer') => ({
    text: answer, action: safeAction(action), language, intent,
    citations: [...new Set(ids)].filter(id => byId[id] || earlierById[id])
      .map(id => ({ label: (byId[id] ?? earlierById[id]).name, url: repoLink(id) })),
  });
  const compare = pair => {
    const comparisonIds = pair.map(project => project.id);
    return { ...reply(pair.map(project => project.name + ' — ' + project.summary).join(' '),
      { type: 'projects' }, comparisonIds, 'compare'), comparisonIds };
  };
  if (!text) return reply('Ask about a project, an architecture or Satyam’s public engineering work.');
  if (text.length > 480 || privateRequest.test(text) || externalSend.test(text) || /https?:|javascript:|file:|execute|shell commands?/u.test(text)) {
    return reply('I can help with approved public project information. Private details and external commands are outside this experience.', null, [], 'unsupported');
  }
  if (unavailableFacts.test(text)) return reply('I can share approved public facts about Satyam. Original documents are outside the public catalogue.', null, [], 'unsupported');
  if (/^(?:hello|hi|hey)(?: ishu)?[!.?]*$/u.test(text)) {
    return reply('Hello, I’m ISHU, Satyam Kumar’s portfolio assistant. Ask about his experience, skills, education, or projects.');
  }
  const assistantQuestion = /\b(?:who (?:made|built|created|are) you|who is ishu|what (?:are you|is ishu|can you (?:do|help))|how (?:do you work|can you help)|are you (?:really )?(?:an? )?(?:ai|assistant|chatbot))\b/u;
  if (assistantQuestion.test(text)) {
    return reply('I’m ISHU, Satyam Kumar’s portfolio assistant. Satyam created ISHU. I answer from his approved profile and public project evidence, and can open demos or source links.');
  }
  if (/go back|previous (page|view)|पीछे|wapas/u.test(text)) return reply('Returning to the previous view.', { type: 'back' }, [], 'back');
  const explicit = projects.filter(project => flagshipAliases(project).some(alias => text.includes(normalize(alias))));
  const phrase = ` ${projectWords(text)} `;
  const earlier = Object.values(earlierById).filter(project => project.aliases.some(alias =>
    phrase.includes(` ${projectWords(normalize(alias))} `)));
  const profile = answerProfile(text, context.profile, {
    projectMentioned: Boolean(explicit.length || earlier.length), currentProject: context.project,
  });
  if (profile) {
    const result = reply(profile.text);
    result.profileContext = profile.profileContext;
    result.evidence = profile.evidence;
    for (const id of profile.projectIds ?? []) {
      const study = caseStudies[id];
      result.citations.push({
        label: byId[id].name + ' source evidence',
        url: repoLink(id) + '/blob/' + study.commit + '/' + study.code,
      });
    }
    return result;
  }
  if (context.profile?.topic === 'employment' && /\b(?:personally|personal portfolio|on his own)\b/u.test(text)) {
    return { ...reply('For related public portfolio work, see OpsLedger for transactional workflows and EvidenceOS for document processing.',
      { type: 'projects' }, ['opsledger', 'evidenceos'], 'projects'), relatedProjects: true };
  }
  const launchTarget = /^(?:please )?launch (.+)$/u.exec(phrase.trim())?.[1];
  const liveRequest = liveTopic.test(text) || launchTarget === 'it' ||
    explicit.some(({ id, aliases }) => launchTarget === id || aliases.includes(launchTarget));
  const contextRequest = liveRequest || /\b(?:it|its|that|this|recommend\w*|work\w*|demo|limitations?)\b/u.test(text);
  if (/\b(?:compare|comparison|difference)\b|तुलना/u.test(text) && earlier.length + explicit.length > 0) {
    const named = orderByMention([...earlier, ...explicit], phrase);
    const previous = earlierById[context.project] ?? byId[context.project];
    const pair = named.length === 1 && previous && named[0] !== previous ? [previous, ...named] : named;
    if (pair.length >= 2) return compare(pair);
  }
  if (explicit.length + earlier.length > 1 && earlier.length) {
    return reply('Which project should I open first?', { type: 'projects' }, [], 'clarify');
  }
  const currentEarlier = earlierById[context.project];
  const fileImportRequest = fileImportTopic.test(text);
  const persistenceRequest = persistenceTopic.test(text);
  const contextualEarlier = contextRequest || (fileImportRequest && currentEarlier?.fileImport) ||
    (persistenceRequest && currentEarlier?.persistence);
  const supplementary = earlier[0] ?? (!explicit.length && contextualEarlier ? currentEarlier : null);
  if (supplementary) {
    const action = { type: 'earlier-project', legacyId: supplementary.id };
    if (fileImportRequest && supplementary.fileImport) {
      return reply(supplementary.fileImport, action, [supplementary.id], 'architecture');
    }
    if (persistenceRequest && supplementary.persistence && !/\b(?:original|desktop)\b/u.test(text)) {
      return reply(supplementary.persistence, action, [supplementary.id], 'architecture');
    }
    if (/\b(?:demo|live|launch|try|actually use)\b/u.test(text) && supplementary.id !== 'ishu-ai') {
      return reply('The project view lists its verified demo when available.', action, [supplementary.id], 'demo');
    }
    if (/\b(?:stack|technolog\w*|language\w*|framework\w*)\b/u.test(text)) {
      return reply(`${supplementary.name} uses ${supplementary.stack.join(', ')} in its public project and reviewed demo.`,
        action, [supplementary.id], 'architecture');
    }
    if (earlierArchitecture.test(text) || (persistenceRequest && supplementary.persistence)) {
      const details = [supplementary.method, supplementary.fileImport,
        supplementary.persistence, supplementary.limitation].filter(Boolean).join(' ');
      return reply(details, action, [supplementary.id], 'architecture');
    }
    return reply(supplementary.summary, action, [supplementary.id], 'project');
  }
  const lexical = retrieve(text);
  const scores = new Map();
  for (const { document, score } of lexical) scores.set(document.id, Math.max(scores.get(document.id) || 0, score));
  const ranked = [...scores].sort((a, b) => b[1] - a[1]);
  const best = ranked[0];
  const grounded = best && best[1] >= 0.7 && (!ranked[1] || best[1] >= ranked[1][1] * 1.2) ? byId[best[0]] : null;
  if (/compare|difference|तुलना/u.test(text)) {
    const pair = explicit.length > 1 ? explicit : /machine learning|sensor/u.test(text) && /\bai\b|retrieval/u.test(text) ? [byId['sentinel-signals'], byId.evidenceos] : [];
    if (pair.length > 1) return compare(explicit.length > 1 ? orderByMention(pair, phrase) : pair);
    return reply('Which two projects should I compare?', { type: 'projects' }, [], 'clarify');
  }
  if (!explicit.length && about.test(text)) return { ...reply(ownerOverview(), { type: 'home' }, [], 'profile'),
    profileContext: { topic: 'identity' }, evidence: [publicProfile.sources.degree, publicProfile.sources.reported] };
  if (!explicit.length && /(?:his |the |all |portfolio |engineering )?projects|showcase|प्रोजेक्ट|portfolio/u.test(text) && !grounded) {
    return reply('Explore CommerceIQ, OpsLedger, Sentinel Signals and EvidenceOS. Pick a project to inspect its architecture and public source.', { type: 'projects' }, projects.map(project => project.id), 'projects');
  }
  const setupTarget = /\b(?:run|start|set up) (.+?) locally\b/u.exec(text)?.[1];
  const local = (explicit[0]?.id ?? context.project) === 'opsledger' && !text.includes('video') &&
    (/\b(?:walkthrough|release evidence)\b/u.test(text) || liveRequest && text.includes('locally') ||
      ['it', 'opsledger', ...byId.opsledger.aliases].includes(setupTarget));
  const evidenceQuestion = tested.test(text) || tradeoff.test(text) || limits.test(text);
  const contextual = local || liveRequest || evidenceQuestion || fullFlow.test(phrase) || /\b(?:that|it|this|internally|under the hood)\b|code|architecture|database|demo|github|kaise|कैसे|कोड/u.test(text);
  const chosen = explicit[0] ?? (contextual ? byId[context.project] : null) ?? grounded;
  if (explicit.length > 1 || (!chosen && /show|which|one|dikhao|दिखाओ|बताओ|technical|works/u.test(text))) {
    return reply('Which project do you mean? You can choose CommerceIQ, OpsLedger, Sentinel Signals or EvidenceOS.', { type: 'projects' }, [], 'clarify');
  }
  if (!chosen) return reply('I couldn’t find a supported answer in the public portfolio. Try asking about a project or its architecture.', null, [], 'unsupported');
  const id = chosen.id;
  if (local || liveRequest || /video|play|demo|वीडियो/u.test(text)) {
    let answer = 'See verified demo status in Media and live.';
    if (local) answer = 'Local walkthrough and PostgreSQL evidence.';
    else if (liveRequest) {
      const name = chosen.name;
      answer = approvedDeployment(deployments, chosen)
        ? `The Media and live panel has the verified public link for ${name}.`
        : deploymentRecord(deployments, chosen)?.availability === 'offline'
          ? `The last registry review recorded ${name} as offline.`
          : `${name} has no verified public launch yet.`;
    }
    return reply(answer, { type: 'demo', id }, [id], 'demo');
  }
  if (evidenceQuestion) {
    const study = caseStudies[id];
    const focus = tested.test(text) ? 'What was tested' : tradeoff.test(text) ? 'Engineering trade-off' : 'Scope and limitations';
    const facts = {
      'What was tested': [study.checks, study.boundary, study.decision, study.tradeoff],
      'Engineering trade-off': [study.tradeoff, study.decision, study.checks, study.boundary],
      'Scope and limitations': [study.boundary, study.checks, study.decision, study.tradeoff],
    };
    const lead = chosen.name + ' \u2014 ' + facts[focus][0];
    return {
      ...reply([lead, ...facts[focus].slice(1)].join(' '), { type: 'architecture', id }, [id], 'architecture'),
      answerFocus: focus,
      answerLead: lead,
    };
  }
  if (/github|\bcode\b|source\s+(?:files?|panel|kholo)|\b(?:open|show|inspect)(?: me)? (?:the |its )?source\b|कोड/u.test(text)) {
    return reply('I’ve opened the source panel. It links to the repository and reviewed project files.', { type: 'code', id }, [id], 'code');
  }
  if (fullFlow.test(phrase)) {
    const study = caseStudies[id];
    const steps = chosen.components.map(([name, detail]) => name + '. ' + detail);
    return reply([chosen.name + ' has ' + steps.length + ' stages in its published architecture.',
      ...steps, study.boundary].join(' '), { type: 'architecture', id }, [id], 'architecture');
  }
  if (/architect|database|internally|pipeline|design|work(?:s|ing)?|data flow|walk me through|\bhow (?:does|do)\b|kaise|कैसे/u.test(text)) {
    const passages = rank(text, chosen.components.map(([name, passage]) => ({ name, text: passage })));
    const detail = passages[0]?.document.text ?? chosen.components.map(([name]) => name).join(', ');
    return reply(chosen.name + ' — ' + detail, { type: 'architecture', id }, [id], 'architecture');
  }
  return reply(chosen.name + ' — ' + chosen.summary, { type: 'project', id }, [id], 'project');
}
