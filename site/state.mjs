import { byId, earlierById } from './catalog.mjs';
import { interpret, normalize, safeAction } from './intelligence.mjs';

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

const localScenes = new Set(['profile', 'earlier', 'release', 'live', 'github', 'portfolio']);

export function validateScene(action) {
  if (!action || typeof action !== 'object') return null;
  if (action.type === 'comparison') {
    if (!Array.isArray(action.ids)) return null;
    const ids = [...new Set(action.ids)].filter(id => typeof id === 'string' &&
      (Object.hasOwn(byId, id) || Object.hasOwn(earlierById, id))).slice(0, 4);
    return ids.length > 1 ? { type: action.type, ids } : null;
  }
  if (localScenes.has(action.type)) return { type: action.type };
  const permitted = safeAction(action);
  if (permitted?.type === 'projects' && /^[a-z0-9.+-]{1,24}$/.test(action.filter ?? '')) permitted.filter = action.filter;
  return permitted;
}

const shortcuts = [
  [/^(?:show(?: me)? |list )?all (?:his |the )?projects[?!.]*$/u, 'projects',
    'Here are the flagship and earlier projects in one view.', { type: 'portfolio' }],
  [/^(?:hi|hey|hello)[ !,.]*(?:ishu)?[!.]*$/u, 'answer', 'Hello. How can I help you explore Satyam’s work?'],
  [/^(?:(?:return|go|back) to )?(?:standby|home)[!.]*$/u, 'answer', 'Standing by.', { type: 'home' }],
  [/^(?:show(?: me)? |list )?(?:his |the )?(?:earlier|previous|older) (?:work|projects)[?!.]*$/u, 'projects',
    'Here is the earlier-work collection.', { type: 'earlier' }],
  [/^(?:show(?: me)? |what is )?(?:his |the )?(?:recent|newest|latest) projects?[?!.]*$/u, 'projects',
    'Here is the approved recent public work.', { type: 'release' }],
  [/^(?:which|what) (?:applications|apps|projects) (?:are live|can i try)(?: right now)?[?!.]*$/u, 'demo',
    'Here are the verified live application links.', { type: 'live' }],
  [/^(?:show(?: me)?|open) (?:his |satyam’s |satyam's )?(?:github|github profile)[?!.]*$/u, 'code',
    'Here is Satyam’s public GitHub profile.', { type: 'github' }],
  [/^(?:what has (?:he|satyam) built|show(?: me)? (?:his |the )?(?:best |top )?(?:four |4 )?projects)[?!.]*$/u,
    'projects', 'Here is the complete public collection.', { type: 'portfolio' }],
];

export function createConversation() {
  const views = [];
  let current = { view: { type: 'home' } };

  function navigate(request, { profileResponse } = {}) {
    const action = validateScene(request);
    if (!action) return null;
    if (action.type === 'back') {
      const previous = current.view;
      current = views.pop() ?? { view: { type: 'home' } };
      return { action, different: JSON.stringify(current.view) !== JSON.stringify(previous) };
    }
    const different = JSON.stringify(action) !== JSON.stringify(current.view);
    if (different) {
      views.push(current);
      if (views.length > 18) views.shift();
    }
    const focus = action.id ?? action.legacyId;
    const changedFocus = focus && focus !== current.selected;
    current = {
      ...current, view: action,
      selected: focus ?? current.selected,
      prior: changedFocus ? current.selected : current.prior,
    };
    if (focus || action.type === 'portfolio' || action.type === 'home') current.profileContext = undefined;
    if (profileResponse) {
      current.profileResponse = profileResponse;
      current.profileContext = profileResponse.profileContext;
    }
    return { action, different };
  }

  function submit(message, onRetrieve) {
    const text = normalize(message);
    if (!text) return null;
    const { selected, prior, profileContext } = current;
    const matched = shortcuts.find(([pattern]) => pattern.test(text));
    const contextLive = byId[selected] && /^(?:launch|open|show)(?: me)? (?:the |its )?live (?:app|application|version)[?!.]*$/u.test(text);
    const comparePrior = byId[selected] && byId[prior] &&
      /^compare (?:it|this)(?: project)? with (?:the other|the previous)(?: one| project)?[?!.]*$/u.test(text);
    const technology = /^which projects use ([a-z0-9.+-]{1,24})[?!.]*$/u.exec(text);
    let result;
    if (matched) {
      const [, intent, text, action] = matched;
      result = { intent, text, action };
    } else if (contextLive) {
      result = { intent: 'demo', text: 'The project’s media and live panel lists verified options.',
        action: { type: 'demo', id: selected } };
    } else if (comparePrior) {
      result = { intent: 'compare', text: byId[selected].name + ' and ' + byId[prior].name + ' are ready to compare.',
        action: { type: 'comparison', ids: [selected, prior] } };
    } else if (technology) {
      result = { intent: 'projects', text: 'I filtered the approved projects by ' + technology[1] + '.',
        action: { type: 'projects', filter: technology[1] } };
    } else {
      onRetrieve?.();
      result = interpret(message, { project: selected, profile: profileContext });
      if (result.profileContext) result.action = { type: 'profile' };
      if (result.intent === 'projects') {
        result.action = { type: 'portfolio' };
        if (!result.relatedProjects) result.text = 'Here is the complete public collection.';
      }
      if (result.intent === 'compare') result.action = { type: 'comparison', ids: result.comparisonIds };
    }
    const transition = navigate(result.action, { profileResponse: result.profileContext ? result : undefined });
    return { ...result, action: transition?.action ?? null, transition };
  }

  return {
    get view() { return current.view; },
    get selected() { return current.selected; },
    get profileResponse() { return current.profileResponse; },
    navigate, submit,
    reset() {
      views.length = 0;
      current = { view: { type: 'home' } };
    },
  };
}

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
