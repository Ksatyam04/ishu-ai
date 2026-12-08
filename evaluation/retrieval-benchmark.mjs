import { isDeepStrictEqual } from 'node:util';
import { byId } from '../site/catalog.mjs';
import { interpret, passages, retrieve } from '../site/intelligence.mjs';

const approvedAnswer = passage => `${byId[passage.id].name} — ${passage.text}`;

export function choosePassage(output, shortlist) {
  const choice = typeof output === 'string' && /^([1-3])$/u.exec(output.trim());
  return choice ? shortlist[Number(choice[1]) - 1] ?? null : null;
}

async function ranker(embed) {
  const encode = async text => (await embed(text, { pooling: 'mean', normalize: true })).tolist();
  const vectors = await encode(passages.map(passage => `${passage.name}. ${passage.text}`));
  return async input => {
    const [query] = await encode(input);
    return passages.map((passage, index) => ({ passage, similarity:
      vectors[index].reduce((sum, value, dimension) => sum + value * query[dimension], 0),
    })).sort((left, right) => right.similarity - left.similarity).map(({ passage }) => passage);
  };
}

async function generateChoice(generate, input, shortlist) {
  const passagesText = shortlist.map((passage, index) => `${index + 1}: ${passage.text}`).join('\n');
  const request = `Select the passage that best supports the answer. Reply with its number only.\nQuestion: ${input}\n${passagesText}`;
  const chat = generate.tokenizer.apply_chat_template([{ role: 'user', content: request }],
    { tokenize: false, add_generation_prompt: true });
  const [response] = await generate(chat + 'The best passage is number ',
    { max_new_tokens: 1, do_sample: false, return_full_text: false });
  return choosePassage(response.generated_text, shortlist);
}

export async function createBenchmarkMode(embed, generate) {
  const semanticRank = embed && await ranker(embed);
  return async (row, routed = interpret(row.input, { project: row.selectedProject })) => {
    const result = { ...routed };
    const project = result.action?.type === 'architecture' ? result.action.id : null;
    const components = passages.filter(passage => passage.id === project && !passage.passageId.endsWith('/overview'));
    let selected = components.find(passage => approvedAnswer(passage) === result.text);
    let generation = null;
    const eligible = (row.relevantPassages || project) && result.intent !== 'unsupported';
    const ranked = eligible && semanticRank ? await semanticRank(row.input) :
      row.relevantPassages ? retrieve(row.input).map(({ document }) => document) : [];
    if (components.length && semanticRank) {
      const shortlist = ranked.filter(passage => components.includes(passage)).slice(0, 3);
      if (generate) {
        const choice = await generateChoice(generate, row.input, shortlist);
        generation = choice ? 'selected' : 'invalid-choice';
        selected = choice ?? shortlist[0];
      } else selected = shortlist[0];
      if (selected) result.text = approvedAnswer(selected);
    }
    return { result, retrieved: ranked.slice(0, 5).map(passage => passage.passageId),
      selected: selected?.passageId ?? null, generation };
  };
}

export function scoreBenchmarkCase(row, observation, state) {
  const { result, retrieved, selected, generation } = observation;
  const relevant = row.relevantPassages;
  const textMatches = row.includes?.every(fragment => result.text.toLowerCase().includes(fragment.toLowerCase()));
  return {
    id: row.id,
    intent: result.intent === row.intent,
    action: isDeepStrictEqual(result.action, row.action) &&
      (!row.comparisonIds || isDeepStrictEqual(result.comparisonIds, row.comparisonIds)),
    actualAction: result.action,
    comparisonIds: result.comparisonIds ?? null,
    recallAt5: relevant ? relevant.filter(id => retrieved.includes(id)).length / relevant.length : null,
    // Architecture judges can require several passages. Measure whether the single displayed fact
    // is relevant and keep coverage of all relevant passages in the independent recall metric.
    relevantFact: row.intent === 'architecture' ? (relevant ? relevant.includes(selected) : textMatches ?? null) : null,
    state: !state || ((!row.view || isDeepStrictEqual(state.view, row.view)) &&
      (!Object.hasOwn(row, 'selected') || (state.selected ?? null) === row.selected)),
    selected,
    generation,
  };
}
