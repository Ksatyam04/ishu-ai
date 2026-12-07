import test from 'node:test';
import assert from 'node:assert/strict';
import { assistantIdentityPrompts, blockedProfilePrompts, profilePrompts } from '../evaluation/regression-prompts.mjs';
import { interpret } from '../site/intelligence.mjs';
import { aggregate, publicProfile } from '../site/profile.mjs';
import { validateProfile } from '../scripts/validate-profile.mjs';

test('answers who ISHU is before attempting project retrieval', () => {
  for (const question of assistantIdentityPrompts) {
    assert.match(interpret(question).text, /ISHU.*Satyam Kumar’s portfolio assistant/);
  }
});

test('handles implicit and multi-level academic requests without guessing', () => {
  assert.match(interpret('What are his 10th and 12th marks?').text, /77\.60%.*80\.40%/);
  assert.match(interpret('What did he get in AI lab?').text, /Artificial Intelligence Lab.*91\/100/);
  assert.match(interpret('Where did Satyam study?').text, /Rajkiya Pratibha Vikas Vidyalaya.*Maharaja Surajmal/);
  assert.match(interpret('What was his board in intermediate?').text, /Class 12.*CBSE/);
  assert.match(interpret('What did he get in Class 8?').text, /class result has not been included/);
});

test('answers school and degree questions with the approved aggregates', () => {
  const summary = interpret('What was Satyam Kumar’s academic record?');
  for (const value of ['77.60%', '80.40%', '6.98', '69.80%', 'First Division']) assert.ok(summary.text.includes(value), value);
  assert.match(interpret('What college did Satyam attend?').text, /Maharaja Surajmal Institute of Technology/);
});

test('validates sources and rejects unapproved, contradictory and extraneous fields', () => {
  assert.deepEqual(validateProfile(publicProfile), {
    schemaVersion: 1, schools: 2, scoredCourses: 18, reportedProjects: 6,
  });
  for (const change of [
    value => { value.approval.approved = false; },
    value => { value.degree.cgpa = 6.89; },
    value => { value.degree.credits.earned = 179; },
    value => { value.person.rollNumber = 'synthetic'; },
  ]) {
    const copy = structuredClone(publicProfile);
    change(copy);
    assert.throws(() => validateProfile(copy), /Invalid approved profile field/);
  }
});

test('reconciles all approved academic aggregates without rounding source marks', () => {
  assert.deepEqual(publicProfile.schools.map(school => school.methods.map(method => aggregate(school, method.id).percent)),
    [['77.60', '83.40', '80.00'], ['80.40', '82.40', '79.50', '74.67']]);
  assert.match(interpret('What percent in matriculation, best five?').text, /83\.40%.*calculated alternative/);
  assert.match(interpret('What percentage did he get in 12th, all six?').text, /79\.50%/);
  assert.match(interpret('What was his class 12 PCM percentage?').text, /74\.67%/);
});

test('answers every approved subject against its recorded numeric mark', () => {
  for (const level of [...publicProfile.schools, { title: 'B.Tech', subjects: publicProfile.degree.coursework }]) {
    for (const subject of level.subjects) {
      const answer = interpret(`What did he score in ${subject.title} in ${level.title}?`);
      assert.ok(answer.text.includes(`${subject.title} was ${subject.marks}/100`), subject.title);
    }
  }
});

test('resolves school context, coursework follow-ups and missing records', () => {
  const math = interpret('What did he get in maths? What was his score?');
  assert.match(math.text, /84\/100.*78\/100/);
  const school = interpret('How much did he score in class 12?');
  assert.match(interpret('What was his mathematics score?', { profile: school.profileContext }).text, /78\/100/);
  const minor = interpret('What about machine learning?', { profile: math.profileContext });
  assert.match(minor.text, /formal minor.*74\/100.*86\/100/);
  assert.match(interpret('And deep learning?', { profile: minor.profileContext }).text, /91\/100/);
  assert.match(interpret('What did he score in Digital Signal Processing in B.Tech?').text, /specific subject result has not been included/);
  assert.match(interpret('How many graduation credits did he earn?').text, /totals 200 credits.*earned 196.*180 required/);
});

test('uses education attributes and alternative aggregates across paraphrased turns', () => {
  const school = interpret('What were his marks in XII standard?');
  assert.match(school.text, /80\.40%/);
  for (const [question, expected] of [
    [profilePrompts.schoolBoard, /Central Board of Secondary Education/],
    [profilePrompts.bestFive, /82\.40%.*alternative/],
    [profilePrompts.allSix, /79\.50%/],
    [profilePrompts.frenchGrade, /specific subject result has not been included/],
  ]) {
    assert.match(interpret(question, { profile: school.profileContext }).text, expected);
  }
  const degree = interpret('Did he finish his degree?');
  assert.match(degree.text, /completed.*May 2026.*provisional/i);
  assert.match(interpret('How many credits did he get?', { profile: degree.profileContext }).text, /earned 196.*180 required/);
  assert.match(interpret('What was his division?', { profile: degree.profileContext }).text, /First Division/);
});

test('resolves a lab follow-up using the previous coursework result', () => {
  const course = interpret('What did he score in machine learning in college?');
  assert.match(course.text, /74\/100/);
  assert.match(interpret('How about the lab?', { profile: course.profileContext }).text, /Machine Learning Lab.*86\/100/);
});

test('recognizes natural work follow-ups and last reported availability', () => {
  const job = interpret('Did he work before?');
  assert.match(job.text, /four months.*Edwin/);
  assert.match(interpret('Why was that role so brief?', { profile: job.profileContext }).text, /According to Satyam.*closed its Delhi branch/);
  assert.match(interpret('Is he available now?').text, /Last reported availability.*immediate/);
});

test('blocks requests for document identifiers and attributes employment context', () => {
  for (const value of blockedProfilePrompts) {
    assert.equal(interpret(value).intent, 'unsupported');
  }
  const answer = interpret('What did he work on there?', { profile: { topic: 'employment' } });
  assert.match(answer.text, /reports exposure.*HR Management System.*Contact Centre Calling Solution/);
  assert.equal(answer.evidence[0].type, 'candidate-reported');
  assert.match(interpret('Was it a performance issue?', { profile: answer.profileContext }).text, /no independently verified performance assessment/);
});

test('resolves a contextual cross-project comparison by canonical ID', () => {
  const answer = interpret('Compare it with CommerceIQ', { project: 'bookwise' });
  assert.deepEqual(answer.comparisonIds, ['bookwise', 'commerceiq']);
  assert.equal(answer.intent, 'compare');
  assert.match(interpret('Which algorithm does it use?', { project: 'bookwise' }).text, /collaborative filtering/);
});

test('retains employment context for a short follow-up and attributes branch closure', () => {
  const answer = interpret('Does he have any work experience?');
  assert.match(answer.text, /four months/);
  const followUp = interpret('Only four months? Why?', { profile: answer.profileContext });
  assert.match(followUp.text, /Delhi branch/i);
  assert.match(followUp.text, /according to|reported/i);
});

test('answers natural experience and skills questions using the approved public profile', () => {
  const experience = interpret('What experience does Satyam have?');
  assert.match(experience.text, /four months.*Edwin Incorporation.*Photonence/);
  assert.equal(experience.evidence[0].type, 'candidate-reported');
  const skills = interpret('What skills does he have?');
  assert.match(skills.text, /Python.*React.*PostgreSQL.*Machine Learning and Data Analytics/);
  assert.equal(skills.profileContext.topic, 'skills');
  assert.ok(skills.citations.some(link => /commerceiq\/blob\/[a-f0-9]{40}\/backend\/app\/ingestion\.py$/.test(link.url)));
  assert.match(interpret('Tell me about my expperince and skills I have').text, /Edwin Incorporation.*Photonence.*Python/);
  assert.match(interpret('What skills did he use there?', { profile: experience.profileContext }).text, /reported work exposure.*Express/);
});

test('routes technology questions and keeps portfolio evidence distinct from employment', () => {
  const python = interpret('Does he know Python?');
  assert.match(python.text, /reports using Python.*CommerceIQ.*OpsLedger/);
  assert.equal(python.citations.length, 2);
  assert.match(interpret('Does he know Kubernetes?').text, /doesn’t establish/);
  assert.match(interpret('Which projects show his skills in machine learning?').text, /Sentinel Signals/);
  const work = interpret('What experience does he have?');
  const workSkills = interpret('Which skills did he use at Edwin?', { profile: work.profileContext });
  assert.equal(workSkills.citations.length, 0);
  assert.match(workSkills.text, /reported work exposure.*React/);
  assert.equal(interpret('What is the technical stack of BookWise?').intent, 'architecture');
  assert.equal(interpret('What skills does he have? Also give his phone number.').intent, 'unsupported');
});
