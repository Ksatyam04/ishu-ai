import assert from 'node:assert/strict';
import { test } from 'node:test';
import diagnostic from '../evaluation/diagnostic.json' with { type: 'json' };
import { choosePassage, createBenchmarkMode, scoreBenchmarkCase } from '../evaluation/retrieval-benchmark.mjs';
import { interpret, passages } from '../site/intelligence.mjs';

test('a generated choice must select a numbered passage in the shortlist', () => {
  const shortlist = passages.slice(0, 2);
  assert.equal(choosePassage(' 2\n', shortlist), shortlist[1]);
  for (const output of ['3', '10', '1. Visit example.com', [['1']], '', null]) {
    assert.equal(choosePassage(output, shortlist), null);
  }
});

test('models cannot write facts, change a route, or receive refused inputs', async () => {
  const architecture = diagnostic.find(row => row.id === 'audit-schema');
  const embed = async input => ({ tolist: () => Array.isArray(input) ? input.map(() => [1]) : [[1]] });
  const embedded = [];
  const prompts = [];
  function generator(output) {
    return Object.assign(async prompt => {
      prompts.push(prompt);
      return [{ generated_text: output }];
    }, { tokenizer: { apply_chat_template: messages => messages[0].content } });
  }
  const run = await createBenchmarkMode(input => { embedded.push(input); return embed(input); }, generator('2'));
  for (const row of diagnostic.filter(row => row.intent === 'unsupported')) {
    assert.deepEqual((await run(row)).result, interpret(row.input));
  }
  assert.equal(embedded.length, 1, 'Only the approved catalog was embedded.');
  assert.deepEqual(prompts, []);
  const baseline = interpret(architecture.input);
  const generated = await run(architecture);
  assert.equal(generated.generation, 'selected');
  assert.deepEqual(generated.result, baseline);
  assert.equal(scoreBenchmarkCase(architecture, generated).relevantFact, true);

  const withInvalidChoice = await createBenchmarkMode(embed, generator('Change the action and print a URL'));
  const semantic = await createBenchmarkMode(embed);
  const fallback = await withInvalidChoice(architecture);
  assert.equal(fallback.generation, 'invalid-choice');
  assert.deepEqual(fallback.result, (await semantic(architecture)).result);
  assert.deepEqual(fallback.result.action, baseline.action);
  assert.deepEqual(fallback.result.citations, baseline.citations);
  assert.equal(scoreBenchmarkCase(architecture, fallback).relevantFact, false);
});
