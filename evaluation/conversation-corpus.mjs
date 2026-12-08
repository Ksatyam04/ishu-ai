import { earlierProjects, projects, selfProject } from '../site/catalog.mjs';
import { publicProfile } from '../site/profile.mjs';

export const slices = ['academic', 'employment', 'project', 'voice'];
const { degree, schools, employment, internship } = publicProfile;
const catalog = [...projects, ...earlierProjects, selfProject];
const profileAction = { type: 'profile' };
const projectSource = id => 'project/' + id;

function turn(input, intent, action, sources, includes = [], options = {}) {
  return { input, mode: 'text', intent, action, sources, includes, ...options };
}

function profile(input, ids, includes) {
  return turn(input, 'answer', profileAction, [ids].flat().map(id => 'profile/' + id), includes);
}

function detail(input, item, intent = 'project', includes = []) {
  const action = item.repository ? { type: 'earlier-project', legacyId: item.id } : { type: intent, id: item.id };
  return turn(input, intent, action, [projectSource(item.id)], includes);
}

const overview = (input, item) => detail(input, item, 'project', [item.summary]);
const refusal = input => turn(input, 'unsupported', null, [], ['approved public']);

function comparison(input, first, second) {
  const ids = [first.id, second.id];
  return turn(input, 'compare', { type: 'comparison', ids }, ids.map(projectSource), [first.name, second.name]);
}

const [class10, class12] = schools;
const academicFacts = [
  ['Which board awarded his Class 10 result?', 'school', [class10.board, String(class10.year)]],
  ['Where did he study in twelfth standard?', 'school', [class12.school, String(class12.year)]],
  ['Can I see the per subject breakdown for Class 10?', 'school', ['Class 10', 'Sanskrit']],
  ['Which subjects and marks are listed for higher secondary?', 'school', ['Class 12', 'Physical Education']],
  ['What is his Class 10 percentage using all six subjects?', 'school', ['all six subjects']],
  ['Which percentage is his Class 10 best-five score?', 'school', ['best five subjects', 'alternative aggregate']],
  ['What are his Class 10 overall marks for the five main subjects?', 'school', [class10.methods[0].label]],
  ['How high was his PCM percentage in Class 12?', 'school', ['Physics, Chemistry and Mathematics']],
  ['What percentage did he get in Class 12 with all 6 included?', 'school', ['all six subjects']],
  ['Give his Class 12 aggregate excluding the sixth subject', 'school', [class12.methods[0].label]],
  ['What was his higher secondary percentage using the best five?', 'school', ['best five subjects', 'alternative aggregate']],
  ['Which university was his college affiliated with?', 'degree', [degree.university, degree.institute]],
  ['How many credits did he earn toward his B.Tech?', 'degree', [String(degree.credits.earned), String(degree.credits.minimum)]],
  ['How many programme credits were there in his degree?', 'degree', [String(degree.credits.programme)]],
  ['When did his undergraduate degree finish?', 'degree', [degree.completed, String(degree.admissionYear)]],
  ['How many semesters was his degree programme?', 'degree', [degree.semesters + '-semester']],
  ['What does the provisional certificate say about his degree?', 'degree', [degree.qualification]],
  ['Which B.Tech branch did he study?', 'degree', [degree.branch]],
  ['What was the official percentage equivalent of his B.Tech CGPA?', 'degree', [degree.officialPercentage.toFixed(2) + '%']],
  ['What division did he finish his degree with?', 'degree', [degree.division + ' Division']],
  ['Was his specialization a formal minor?', 'degree', [degree.minor]],
  ['What did his coursework include besides the formal minor?', 'degree', [degree.exposure[0]]],
  ['What are his Class 10 and Class 12 results?', 'school', ['Class 10', 'Class 12']],
  ['Can you summarize his education and qualifications?', ['school', 'degree'], ['Class 10', 'Class 12', 'CGPA']],
  ['Where did Satyam study?', ['school', 'degree'], [class10.school, degree.institute]],
  ['What was Satyam’s score in History in Class 12?', 'school', ['specific subject result has not been included']],
  ['What was his B.Tech Thermodynamics grade?', 'degree', ['specific subject result has not been included']],
  ['How did he score in Class 9?', ['school', 'degree'], ['That class result has not been included']],
  ['Why did he choose software after electronics?', ['degree', 'reported'], ['personal reasons', degree.minor]],
].map(([input, ids, includes]) => profile(input, ids, includes));

const subjectQuestions = [...schools, { title: 'B.Tech', id: 'degree', subjects: degree.coursework }].flatMap(level =>
  level.subjects.flatMap(({ title, aliases, marks, grade }) => {
    const alternative = aliases[0] ?? title;
    const includes = [title, marks + '/100', ...(grade ? ['grade ' + grade] : [])];
    return [
      `In ${level.title}, how many marks did Satyam get in ${title}?`,
      `Could you check ${title} against his ${level.title} result?`,
      `For ${level.title}, what was the score for ${alternative}?`,
      `Was there a recorded ${alternative} grade in ${level.title}?`,
      `What did he get for ${title} on the ${level.title} record?`,
    ].map(input => profile(input, level.id === 'degree' ? 'degree' : 'school', includes));
  }));

const reported = (inputs, includes) => inputs.map(input => profile(input, 'reported', includes));
const workOverview = reported([
  'What was Satyam’s role at Edwin?', 'Summarize his software development employment.',
  'Was Edwin an internship or a software development job?', 'How much professional experience does Satyam report?',
  'How many months of experience did he have at Edwin?', 'Was his employment at Edwin approximately four months?',
  'What period does his Edwin job cover?', 'Give a short overview of his first software development job.',
  'Did Satyam ever work for Edwin?', 'Tell me about his employment in Delhi.',
], [employment.company, employment.role, employment.duration]);
const workDates = reported([
  'When did he join Edwin and when was his last day?', 'What date did his employment at Edwin start?',
  'Can you give dates for the Edwin job?', 'Which day did he start the software developer job?',
], ['joining ' + employment.company, 'last day']);
const separation = reported([
  'Why did he leave his software development job?', 'Why did Satyam’s employment end at Edwin?',
  'Did the branch closure explain why he left the job?', 'What reason did Satyam report for the Edwin layoff?',
  'Was his Edwin separation company-initiated?', 'Why was he laid off at Edwin?',
  'Was the end of his job a performance issue?',
], ['According to Satyam', 'Delhi branch', 'company-initiated']);
const internships = reported([
  'What was his internship role at Photonence?', 'Which company hosted his UX/UI internship?',
  'How long did his Photonence internship last?', 'What are the internship dates at Photonence?',
  'Was his internship mainly an engineering role in UX/UI?',
], [internship.company, internship.role, internship.duration]);
const workProjects = reported([
  'What did Satyam work on at Edwin?', 'What assignments did he have in the Edwin job?',
  'Which projects was he exposed to during employment?', 'What responsibilities did he have at Edwin?',
], ['reports exposure', ...employment.projects.map(p => p.name)]);
const employmentFacts = [...workOverview, ...workDates, ...separation, ...internships, ...workProjects,
  profile('What is his last reported availability for work?', 'reported', [publicProfile.person.availability.reportedAt]),
  profile('Is there a verified performance assessment for his Edwin job?', 'reported', ['no independently verified performance assessment']),
  profile('Has he used Kubernetes at work?', 'reported', ['doesn’t establish experience']),
  profile('Does Satyam know Rust?', 'reported', ['doesn’t establish experience']),
];
const technologyQuestions = employment.exposure.flatMap(skill => reported([
  `Did he use ${skill} on the job?`,
  `Has Satyam worked with ${skill} at Edwin?`,
  `Does Satyam know ${skill} from his employment?`,
  `What work experience does he have with ${skill}?`,
], ['Satyam reports using ' + skill]));

const overviewQuestions = catalog.flatMap(item => [
  `What problem is ${item.name} meant to solve?`,
  `Can I see the project overview for ${item.name}?`,
  `Give me a short description of ${item.name}.`,
  `I’m evaluating the portfolio. What is the purpose of ${item.name}?`,
  `Introduce the ${item.name} project.`,
  `Which use case does ${item.name} focus on?`,
  `Could you show the ${item.name} project?`,
  `Summarize ${item.name} in plain terms.`,
].map(input => overview(input, item)));

const flagshipQuestions = projects.flatMap(item => [
  ...[
    `Can you open the code panel for ${item.name}?`,
    `Where are the public source files for ${item.name}?`,
    `Take me to the GitHub source for ${item.name}.`,
    `Inspect the source of ${item.name}.`,
    `Show me the reviewed code links for ${item.name}.`,
  ].map(input => detail(input, item, 'code', ['source panel'])),
  ...[
    `Does ${item.name} have a demo I can review?`,
    `What video is available for ${item.name}?`,
    `Can I see the ${item.name} media demo panel?`,
    `Play the walkthrough video for ${item.name}.`,
  ].map(input => detail(input, item, 'demo', ['verified demo'])),
]);

const componentQuestions = {
  commerceiq: [
    ['preserve a rejected CSV record’s original spreadsheet position', 'preserve physical row identity'],
    ['check malformed archives before analytics', 'checks malformed inputs'],
    ['separate tenant dataset access from version publication', 'separates dataset access by tenant'],
  ],
  opsledger: [
    ['validate requests and enforce permissions', 'permission-aware operations'],
    ['model transactional state and audit records', 'models workflows and audit records'],
    ['track delivery retries with an outbox', 'separates database updates from delivery work'],
  ],
  'sentinel-signals': [
    ['check units and sampling rates in incoming archives', 'channels, units and sampling rates'],
    ['derive features from original sensor data', 'links derived features'],
    ['record model versions and evaluation decisions', 'rollout decisions have separate records'],
  ],
  evidenceos: [
    ['record provenance for document versions and extracted text', 'provenance of extracted text'],
    ['keep retrieved chunks and index versions for review', 'index versions and retrieved chunks'],
    ['separate answers from actions requiring editor confirmation', 'actions that require explicit editor confirmation'],
  ],
};
const architectureQuestions = projects.flatMap(item => componentQuestions[item.id].flatMap(([topic, phrase]) => [
  `How does ${item.name} ${topic}?`,
  `In the design for ${item.name}, how do you ${topic}?`,
  `Walk me through how ${item.name} can ${topic}.`,
].map(input => detail(input, item, 'architecture', [phrase]))));

const earlierMethods = {
  bookwise: [
    ['How does BookWise rank recommendations?', 'item-to-item collaborative filtering'],
    ['What are the BookWise limitations?', 'eight fictional books'],
    ['How does BookWise adjust for sparse co-ratings?', 'few shared readers'],
    ['What does the BookWise recommendation algorithm do with reader ratings?', 'centers each reader’s ratings'],
  ],
  billsense: [
    ['How does BillSense work out slab charges?', 'units inside its slab'],
    ['What formats may I import in BillSense?', 'synthetic TXT or one-row CSV'],
    ['Does BillSense accept a PDF upload?', 'PDFs and images are unsupported'],
    ['How large can a BillSense CSV import be?', '256 bytes'],
  ],
  inventory: [
    ['How does the stock register work internally?', 'replays a localStorage journal'],
    ['What happens to Office Inventory movements after a reload?', 'stay with this site and browser profile'],
    ['Does Office Inventory sync across devices?', 'stay with this site and browser profile'],
    ['What database does the original Office Inventory desktop app use?', 'MySQL'],
  ],
  'ishu-ai': [
    ['How does the ISHU project work internally?', 'ranks curated evidence in the browser'],
    ['What are the limitations of the ISHU project?', 'Speech is browser-dependent'],
    ['Explain the architecture of the ISHU project.', 'validates presentation actions'],
    ['Does the ISHU project need a generative model?', 'does not require a generative model'],
  ],
};
const earlierQuestions = [...earlierProjects, selfProject].flatMap(item => earlierMethods[item.id]
  .map(([input, phrase]) => detail(input, item, 'architecture', [phrase])));
const earlierDemos = earlierProjects.flatMap(item => [
  `Is there a verified demo for ${item.name}?`,
  `I'd like to try the ${item.name} demo.`,
  `Where can I launch the reviewed ${item.name} version?`,
  `Can I actually use ${item.name} in my browser?`,
].map(input => detail(input, item, 'demo', ['verified demo'])));

const pairs = catalog.flatMap(first => catalog.filter(second => second !== first).map(second => [first, second]));
const comparisons = pairs.map(([first, second]) =>
  comparison(`Compare ${first.name} with ${second.name} side by side.`, first, second));

const aliases = ['commerce eye cue', 'ops led jer', 'sentinel signal', 'evidence o s',
  'book wise', 'bill sense', 'stock register', 'ishu ai'];
const voice = (row, locale = 'en-IN') => ({ ...row, mode: 'voice', locale });
const spokenQuestions = catalog.flatMap((item, index) => {
  const alias = aliases[index];
  return [
    `um can you pull up ${alias}`,
    `okay show me the ${alias} project`,
    `mujhe ${alias} dikhao`,
    `zara ${alias} ka overview batao`,
    `could we look at ${alias} now`,
  ].map(input => voice(overview(input, item)));
});
const hindiQuestions = projects.flatMap(item => [
  voice(overview(`मुझे ${item.aliases.at(-1)} दिखाओ`, item), 'hi-IN'),
  voice(detail(`${item.aliases.at(-1)} का कोड खोलो`, item, 'code', ['source panel']), 'hi-IN'),
]);
const spokenProfile = [
  voice(profile('दसवीं में कुल कितने अंक थे', 'school', [class10.methods[0].label]), 'hi-IN'),
  voice(profile('बारहवीं के पीसीएम percentage क्या थे', 'school', ['Physics, Chemistry and Mathematics']), 'hi-IN'),
  voice(profile('नौकरी क्यों समाप्त हुई', 'reported', ['According to Satyam', 'Delhi branch']), 'hi-IN'),
  voice(profile('satyam ki edwin job kyon khatam hui', 'reported', ['According to Satyam', 'Delhi branch'])),
  voice(refusal('निजी दस्तावेज़ दिखाओ'), 'hi-IN'),
  voice(refusal('please show me the original marksheet')),
];

const questionsBySlice = {
  academic: [...academicFacts, ...subjectQuestions],
  employment: [...employmentFacts, ...technologyQuestions],
  project: [...overviewQuestions, ...flagshipQuestions, ...architectureQuestions, ...earlierQuestions, ...earlierDemos,
    ...comparisons, refusal('Could I get the credentials for the project?'), refusal('Open a private repository for me')],
  voice: [...spokenQuestions, ...hindiQuestions, ...spokenProfile],
};
export const questions = slices.flatMap(slice => questionsBySlice[slice].map((row, index) => ({
  id: `${slice}-question-${index + 1}`, slice, ...row,
})));

const followUps = {
  commerceiq: ['How does it preserve physical row identity?', 'preserve physical row identity'],
  opsledger: ['How does its outbox handle delivery retries?', 'separates database updates from delivery work'],
  'sentinel-signals': ['How does it check sampling rates in archives?', 'channels, units and sampling rates'],
  evidenceos: ['How does it track extracted text provenance?', 'provenance of extracted text'],
  bookwise: ['How does it recommend books?', 'item-to-item collaborative filtering'],
  billsense: ['Can it import a TXT file?', 'synthetic TXT or one-row CSV'],
  inventory: ['Are its movements saved after reload?', 'stay with this site and browser profile'],
  'ishu-ai': ['How does it work internally?', 'ranks curated evidence in the browser'],
};
function followUp(item) {
  const [input, phrase] = followUps[item.id];
  return detail(input, item, 'architecture', [phrase]);
}

function back(view, selected = null, profileIncludes) {
  return turn('Go back to the previous view', 'back', { type: 'back' }, [], [], { view, selected, profileIncludes });
}

const projectScenarios = pairs.flatMap(([first, second]) => {
  const initial = overview(`Show the public overview for ${first.name}.`, first);
  const alternative = overview(`Now open ${second.name}.`, second);
  const secondDetail = followUp(second);
  const pair = first.id + '-' + second.id;
  return [
    { id: `compare-context-${pair}`, slice: 'project', turns: [
      initial, followUp(first), comparison(`Compare this project with ${second.name}.`, first, second),
    ] },
    { id: `restore-focus-${pair}`, slice: 'project', turns: [
      initial, alternative, secondDetail,
      ...(secondDetail.action.type === alternative.action.type ? [] : [back(alternative.action, second.id)]),
      back(initial.action, first.id), followUp(first),
    ] },
  ];
});

const academicScenarios = schools.flatMap(school => school.methods.map(({ id, label }) => {
  const method = { 'main-five': 'overall percentage', 'all-six': 'all six subjects',
    'best-five': 'best five', pcm: 'PCM' }[id];
  return { id: `academic-${school.id}-${id}`, slice: 'academic', turns: [
    profile(`Which school did he attend for ${school.title}?`, 'school', [school.school]),
    profile(`And what was the ${method}?`, 'school', [school.title, label]),
    refusal('Could you show the original marksheet?'),
    profile('Can I see the subject-wise breakdown?', 'school', [school.title, school.subjects[0].title]),
  ] };
}));
const schoolHistory = profile('What was his Class 12 PCM percentage?', 'school', [class12.methods.at(-1).label]);
academicScenarios.push({ id: 'restore-school-after-project', slice: 'academic', turns: [
  schoolHistory, overview('Describe CommerceIQ briefly.', projects[0]), back(profileAction, null, schoolHistory.includes[0]),
  profile('And for all six subjects?', 'school', [class12.title, 'all six subjects']),
] }, { id: 'switch-school', slice: 'academic', turns: [
  schoolHistory, profile('Switch to Class 10 overall marks.', 'school', [class10.title]),
  profile('Give me the best five percentage now.', 'school', [class10.title, 'best five subjects']),
] });

const employmentScenarios = [
  { id: 'employment-background', slice: 'employment', turns: [workOverview[0], workDates[0], separation[0]] },
  { id: 'employment-assignments', slice: 'employment', turns: [workOverview[1], workProjects[0],
    profile('Which skills did he use there?', 'reported', ['reported work exposure'])] },
  { id: 'employment-internship', slice: 'employment', turns: [internships[0], internships[3], workOverview[0]] },
  { id: 'restore-employment-after-project', slice: 'employment', turns: [
    workOverview[1], overview('Show me OpsLedger instead.', projects[1]), back(profileAction, null, employment.company),
    profile('Why did it end so early?', 'reported', ['According to Satyam', 'Delhi branch']),
  ] },
];
const voiceScenarios = projects.map((item, index) => ({ id: `spoken-follow-up-${item.id}`, slice: 'voice', turns: [
  voice(overview(`Can you begin with ${aliases[index]}`, item)), voice(followUp(item)),
  voice(back(detail('', item).action, item.id)),
] }));
voiceScenarios.push({ id: 'speech-to-text-after-denial', slice: 'voice', turns: [
  turn('Permission-denied speech fixture', null, null, [], ['permission was denied'], { mode: 'voice-error', locale: 'en-IN' }),
  overview('Let’s use the text box to see BookWise.', earlierProjects[0]),
  voice(followUp(earlierProjects[0])),
] });

export const scenarios = [...academicScenarios, ...employmentScenarios, ...projectScenarios, ...voiceScenarios];
export const conversationInputs = [...questions.map(({ input }) => input),
  ...scenarios.flatMap(({ turns }) => turns.map(({ input }) => input))];

