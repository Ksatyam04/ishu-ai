export const scoringCases = [
  { id: 'same-project-wrong-panel', input: 'Open the EvidenceOS project', intent: 'project',
    action: { type: 'architecture', id: 'evidenceos' }, relevantPassages: null },
  { id: 'no-action-expected', input: 'Show me Commerce IQ', intent: 'unsupported',
    action: null, relevantPassages: null },
  { id: 'cutoff', input: 'The public data design records evidence and database versions', intent: 'unsupported',
    action: null, relevantPassages: ['sentinel-signals/feature-extraction', 'commerceiq/overview'] },
];

export const earlierActionCases = [
  { id: 'wrong-earlier-project', input: 'Show the BookWise overview for this scoring fixture',
    intent: 'project', action: { type: 'earlier-project', legacyId: 'billsense' }, relevantPassages: null },
  { id: 'contextual-earlier-project', input: 'Explain its recommendation method for this scoring fixture',
    selectedProject: 'bookwise', intent: 'architecture', action: { type: 'earlier-project', legacyId: 'bookwise' },
    relevantPassages: null },
];

export const invalidContextPrompt = 'Could we see how the selected app works internally?';

export function recallBoundaryCases() {
  const relevant = ['evidenceos/retrieval', 'sentinel-signals/feature-extraction'];
  const cutoff = scoringCases[2];
  return Array.from({ length: 10 }, (_, index) => ({
    ...cutoff,
    id: `recall-${index}`,
    input: `${cutoff.input} ${index}`,
    action: index === 0 ? { type: 'architecture', id: 'commerceiq' } : null,
    relevantPassages: [0, 1, 9].includes(index) ? [...relevant, 'commerceiq/overview'] : relevant,
  }));
}
