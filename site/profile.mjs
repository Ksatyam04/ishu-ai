import profile from './knowledge/public-profile.json' with { type: 'json' };

export const publicProfile = profile;

export function aggregate(school, methodId = school.defaultMethod) {
  const method = school.methods.find(row => row.id === methodId);
  if (!method) return null;
  const scores = method.subjects.map(id => school.subjects.find(subject => subject.id === id).marks);
  if (method.top) {
    scores.sort((a, b) => b - a);
    scores.length = method.top;
  }
  const total = scores.reduce((sum, score) => sum + score, 0);
  const maximum = scores.length * 100;
  return { total, maximum, percent: (100 * total / maximum).toFixed(2), basis: method.label };
}

const tokens = text => ' ' + text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim() + ' ';
const includes = (haystack, needle) => haystack.includes(tokens(needle));
const schoolScopes = [
  ['class-10', /\b(?:class|grade|standard|std)\s*(?:10(?:th)?|x)\b|\b(?:10th|tenth|matriculation|x\s+standard)\b|दसवीं/u],
  ['class-12', /\b(?:class|grade|standard|std)\s*(?:12(?:th)?|xii)\b|\b(?:12th|twelfth|higher secondary|intermediate|xii\s+standard)\b|बारहवीं/u],
  ['degree', /\b(?:b\s*\.?\s*tech|college|university|cgpa|gpa|undergraduate|graduat\w*|degree)\b|स्नातक/u],
];
const marksQuery = /\b(?:marks?|scores?|grade|scor(?:e|ed)|result|percentage|percent|out of|kitne number)\b|अंक|प्रतिशत|नंबर/u;
const recordQuery = /\b(?:academics?|education|schooling|qualifications?|marksheets?|academic record|academic background)\b|पढ़ाई|शैक्षणिक/u;
const workQuery = /\b(?:employment|employers?|worked|work experience|professional experience|months? of experience|jobs?|edwin|laid off|laid him off|layoff|unemployed|branch closure|did (?:he|satyam) (?:ever )?work|has (?:he|satyam) (?:ever )?worked)\b|नौकरी/u;
const experienceQuery = /\bexp{1,2}er(?:ience|iance|ince)\b|अनुभव/u;
const skillsQuery = /\b(?:skills?|skillset|competenc(?:y|ies)|tech(?:nical)? stack|technical strengths?|technical background|programming languages|(?:tools|technologies) (?:does|did) (?:he|satyam) (?:use|know))\b|कौशल|स्किल/u;
const personQuery = /\b(?:satyam|he|his|i|me|my|you|your)\b/u;
const technologyQuestion = /\b(?:(?:(?:does|did) (?:he|satyam)|do (?:you|i)) (?:know|use|work with)|(?:has (?:he|satyam)|have (?:you|i)) (?:used|worked with)|(?:experience|skills?|background)(?: (?:does (?:he|satyam)|do (?:you|i)) have)? (?:with|in))\s+(.+?)[?.!]*$/u;
const workFocus = /\b(?:work|employment|professional|job|edwin|there|on the job)\b/u;
const personalProjects = /\b(?:portfolio|personally|personal projects?|built himself)\b/u;

const projectProof = {
  commerceiq: 'CommerceIQ traces CSV records to their original rows and reconciles values',
  opsledger: 'OpsLedger tests stable request identity for safe retries',
  'sentinel-signals': 'Sentinel Signals validates sensor archives before modeling',
  evidenceos: 'EvidenceOS ties extracted document text to its source',
};
const proofAreas = [
  [/\b(?:python|data engineering|data analy(?:sis|tics|sts?)|pipelines?|ingestion|csv|reconciliation)\b/u, ['commerceiq']],
  [/\b(?:python|backend|back end|transactions?|retries|api)\b/u, ['opsledger']],
  [/\b(?:machine learning|ml|data science|sensors?|modeling|modelling)\b/u, ['sentinel-signals']],
  [/\b(?:ai|artificial intelligence|document processing|information retrieval|provenance)\b/u, ['evidenceos']],
];
const skillAliases = { javascript: ['js'], typescript: ['ts'], postgresql: ['postgres', 'postgres sql'], 'node.js': ['node', 'nodejs'], 'rest apis': ['rest api'] };
const whyQuery = /\b(?:why|kyon|kyun|left|leave|leaving|ended|end so early|separation|terminated|layoff|laid off|unemployed|performance|only (?:four|4) months)\b|क्यों/u;
const pcmQuery = /\bpcm\b|पीसीएम|physics[, ]+chemistry (?:and |&) ?math/u;
const aggregateQuery = /\b(?:best[\s-]*(?:5|five)|all[\s-]*(?:6|six)|six[\s-]*subjects?|overall|aggregate)\b/u;
const academicDetail = /\b(?:board|credits?|division|(?:degree|programme) requirements|semester|provisional|certificate)\b/u;
const breakdownQuery = /\b(?:subject[\s-]wise|all subjects|per subject|subjects and marks)\b/u;

const idx = [...profile.schools, { id: 'degree', title: 'B.Tech', subjects: profile.degree.coursework }]
  .flatMap(level => level.subjects.map(row => ({
    ...row, level: level.id, scopeTitle: level.title,
    tokens: [row.title, ...row.aliases].map(alias => ({ value: tokens(alias), length: tokens(alias).trim().split(' ').length })),
  })));
const formatMark = row => `${row.title} was ${row.marks}/100${row.grade ? `, grade ${row.grade}` : ''}`;
const degree = profile.degree;

export function academicOverview() {
  const schools = profile.schools.map(school => {
    const score = aggregate(school);
    return `${school.title} in ${school.year} was ${score.percent}% across the ${score.basis}.`;
  });
  return schools.join(' ') + ` His B.Tech final CGPA was ${degree.cgpa.toFixed(2)}/${degree.scale}, equivalent to ${degree.officialPercentage.toFixed(2)}%, ${degree.division} Division. His formal minor was ${degree.minor}.`;
}

export function ownerOverview() {
  const { person, employment, internship } = profile;
  return `${person.name} is an ${person.careerStage.toLowerCase()} based in ${person.location}. He completed a B.Tech in ${degree.branch} with a formal minor in ${degree.minor}. He reports ${employment.duration} of software development employment and a prior internship as a ${internship.role}.`;
}

function courseMatches(query, level) {
  const phrase = tokens(query);
  const scored = idx.filter(row => !level || row.level === level).map(row => ({
    row, score: Math.max(0, ...row.tokens.filter(alias => phrase.includes(alias.value)).map(alias => alias.length)),
  })).filter(entry => entry.score);
  const best = Math.max(0, ...scored.map(item => item.score));
  return scored.filter(item => item.score === best).map(item => item.row);
}

function card(text, topic, sourceIds, level, subject) {
  return { text, profileContext: { topic, level, subject }, evidence: sourceIds.map(id => profile.sources[id]) };
}

function skillAnswer(text, { experience, atWork, technology }) {
  const { employment: job } = profile;
  const field = technology ? tokens(technology) : '';
  const matched = technology ? job.exposure.flatMap(skill =>
    [skill, ...(skillAliases[skill.toLowerCase()] ?? [])].filter(alias => includes(field, alias))
      .map(alias => ({ skill, length: tokens(alias).length }))) : [];
  const known = matched.sort((left, right) => right.length - left.length)[0]?.skill;
  const applied = proofAreas.filter(([pattern]) => pattern.test(technology ?? text)).flatMap(([, ids]) => ids);
  const projectIds = atWork ? [] : [...new Set(applied)];
  if (!technology && !atWork && !projectIds.length) projectIds.push(...Object.keys(projectProof));

  const answers = [];
  if (experience && !technology) answers.push(workAnswer('employment overview'));
  if (known) answers.push('Satyam reports using ' + known + ' during his software development work.');
  else if (technology && !projectIds.length) {
    answers.push('The approved public record doesn’t establish experience with that technology.');
  } else if (!technology) {
    if (atWork) answers.push('His reported work exposure includes ' + job.exposure.join(', ') + '.');
    else {
      const stack = job.exposure.filter(skill => /^(?:Python|JavaScript|TypeScript|React|Node\.js|MySQL|PostgreSQL|REST APIs)$/u.test(skill));
      answers.push('His reported software development experience includes ' + stack.join(', ') + '.',
        'His formal B.Tech minor was ' + degree.minor + '.');
    }
  }
  if (projectIds.length) answers.push('Public project evidence: ' + projectIds.map(id => projectProof[id]).join('; ') + '.');
  const sources = [];
  if (!technology || known || !projectIds.length) sources.push('reported');
  if (!atWork && !technology) sources.push('degree');
  return { ...card(answers.join(' '), atWork ? 'employment' : 'skills', sources), projectIds };
}

function schoolAnswer(school, text) {
  const schoolNote = `He passed ${school.title} in ${school.year} through ${school.board} at ${school.school}.`;
  if (/\b(?:school|board|year|when|which institution|where)\b/u.test(text) && !marksQuery.test(text)) return schoolNote;
  if (breakdownQuery.test(text)) {
    return `${school.title} results are ${school.subjects.map(formatMark).join('; ')}.`;
  }
  const method = /\bbest[\s-]*(?:5|five)\b/u.test(text) ? 'best-five'
    : /\b(?:all[\s-]*(?:6|six)|six[\s-]*subject)\b/u.test(text) ? 'all-six'
      : pcmQuery.test(text) ? 'pcm' : school.defaultMethod;
  const score = aggregate(school, method);
  if (!score) return `The ${school.title} public record has no approved ${method.toUpperCase()} aggregate.`;
  const calculated = `${school.title} was ${score.percent}% (${score.total}/${score.maximum}) across the ${score.basis}.`;
  if (method === 'best-five') return calculated + ' This is a calculated alternative aggregate.';
  return calculated + (!marksQuery.test(text) || /\bboard\b/u.test(text) ? ' ' + schoolNote : '');
}

function degreeAnswer(text) {
  if (/\bcredit/u.test(text)) return `The programme totals ${degree.credits.programme} credits. He earned ${degree.credits.earned}, with ${degree.credits.minimum} required. ${degree.qualification}`;
  if (/\b(?:institute|university|college|where)\b/u.test(text) && !/\b(?:cgpa|gpa|percentage)\b/u.test(text)) {
    return `Satyam completed his B.Tech at ${degree.institute}, affiliated with ${degree.university}.`;
  }
  if (/\b(?:when|what year|duration|semesters?|admission|certificate|provisional|pass\w*|finish\w*|complet\w*|graduated)\b/u.test(text) &&
      !marksQuery.test(text) && !/\bdivision\b/u.test(text)) {
    return `He entered in ${degree.admissionYear} and completed the ${degree.years}-year, ${degree.semesters}-semester programme in ${degree.completed}. ${degree.qualification}`;
  }
  const result = `His final B.Tech CGPA was ${degree.cgpa.toFixed(2)}/${degree.scale}, with an official equivalent of ${degree.officialPercentage.toFixed(2)}% and ${degree.division} Division.`;
  return /\b(?:marks?|percent|cgpa|gpa|score|division|result)\b/u.test(text)
    ? result
    : `${degree.title} in ${degree.branch} at ${degree.institute}. His formal minor was ${degree.minor}. ${result}`;
}

function workAnswer(text) {
  const { employment: job, internship } = profile;
  const month = value => new Intl.DateTimeFormat('en-GB', {
    month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(value));
  if (whyQuery.test(text)) {
    const reason = `According to Satyam, his employment at ${job.company} ended in ${month(job.end)}. ${job.separation} He describes it as a company-initiated separation.`;
    return /performance/u.test(text) ? reason + ' The approved record contains no independently verified performance assessment.' : reason;
  }
  if (/\b(?:work(?:ed)? on|projects?|there|assignments?|responsibilities)\b/u.test(text) && !/\b(?:portfolio|personally|personal project|similar)\b/u.test(text)) {
    const summary = job.projects.map(row => `${row.name} (${row.scope.toLowerCase()})`).join(', ');
    return `He reports exposure to these projects at ${job.company}: ${summary}.`;
  }
  if (/\b(?:stack|technolog\w*|skills?|technical exposure|tools?)\b/u.test(text)) {
    return 'His reported work exposure includes ' + job.exposure.join(', ') + '.';
  }
  if (/\binternship|photonence|intern\b/u.test(text) && !/\b(?:job|employment|work experience)\b/u.test(text)) {
    return `Satyam reports working as a ${internship.role} at ${internship.company} from ${internship.start} to ${internship.end}, for ${internship.duration}.`;
  }
  if (/\b(?:dates?|when|join|joining|start|end)\b/u.test(text)) {
    const humanDate = date => new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));
    return `He reports joining ${job.company} as a ${job.role} on ${humanDate(job.start)} in ${job.location}. His reported last day was ${humanDate(job.end)}.`;
  }
  return `Satyam reports ${job.duration} as a ${job.role} at ${job.company} in ${job.location}, from ${month(job.start)} to ${month(job.end)}. He also reports ${internship.duration} as a ${internship.role} at ${internship.company} from ${internship.start} to ${internship.end}.`;
}

export function answerProfile(text, context = {}, { projectMentioned = false, currentProject } = {}) {
  const levels = schoolScopes.filter(([, match]) => match.test(text)).map(([key]) => key);
  const level = levels.length === 1 ? levels[0] : undefined;
  const academic = recordQuery.test(text) || levels.length || marksQuery.test(text)
    || /\b(?:minor|speciali[sz]ation|coursework|branch of study)\b/u.test(text);
  const owner = personQuery.test(text);
  const skills = skillsQuery.test(text);
  const experience = experienceQuery.test(text) && !/\buser experience\b/u.test(text);
  const requestedTechnology = (owner || experience || skills) && technologyQuestion.exec(text)?.[1];
  const technology = requestedTechnology && !/^(?:there\b|(?:at|on|during)\s)/u.test(requestedTechnology)
    ? requestedTechnology : undefined;
  const projectFollowUp = currentProject && /\b(?:it|its|this project|that project)\b/u.test(text);
  const atWork = !personalProjects.test(text) && (workFocus.test(text) || context.topic === 'employment');
  const workplaceOnly = atWork && (!experience || Boolean(technology));
  if (!academic && !projectFollowUp && (!projectMentioned || owner || atWork) &&
      (skills || technology) && (!atWork || !whyQuery.test(text))) {
    return skillAnswer(text, { experience, atWork: workplaceOnly, technology });
  }
  if (projectMentioned && !academic) return null;
  if (levels.length > 1 && (marksQuery.test(text) || recordQuery.test(text) || /\bresults\b/u.test(text))) {
    const scores = levels.map(id => id === 'degree' ? degreeAnswer('cgpa')
      : schoolAnswer(profile.schools.find(school => school.id === id), text));
    return card(scores.join(' '), 'academic', [...new Set(levels.map(id => id === 'degree' ? 'degree' : 'school'))]);
  }
  if (!level && /\bwhere\b.*\b(?:study|studied|went to school)\b/u.test(text)) {
    const school = profile.schools[0];
    return card(`Satyam attended ${school.school} for Class 10 and Class 12. He completed his B.Tech at ${degree.institute}, affiliated with ${degree.university}.`,
      'academic', ['school', 'degree']);
  }
  if (!level && /\b(?:class|grade|standard|std)\s*(?:[1-9]|11)(?:st|nd|rd|th)?\b/u.test(text)) {
    return card('The approved public profile includes Class 10, Class 12 and B.Tech results. That class result has not been included.', 'academic', ['school', 'degree']);
  }
  if (/\bwhy\b.*\b(?:software|engineering)\b.*\belectronics\b|\bwhy\b.*\belectronics\b.*\bsoftware\b/u.test(text)) {
    return card(`His degree in ${degree.branch} included a formal minor in ${degree.minor}. He reports later working in software development and now showcases software projects in this portfolio. His personal reasons for choosing that direction are outside the approved record.`, 'academic', ['degree', 'reported'], 'degree');
  }
  if (/\b(?:availability|available (?:to start|now|for work)|immediate joiner|when can he start)\b/u.test(text)) {
    return card(`Last reported availability on ${profile.person.availability.reportedAt}: ${profile.person.availability.value.toLowerCase()}.`, 'identity', ['reported']);
  }
  if (/\b(?:where .* based|location|which city)\b/u.test(text)) {
    return card(`${profile.person.name} is based in ${profile.person.location}.`, 'identity', ['reported']);
  }
  if (/\b(?:interests|interested in|areas of interest)\b/u.test(text) && !level) {
    return card(`His stated interests include ${profile.person.interests.join(', ')}.`, 'identity', ['reported']);
  }
  const continuingAcademic = context.topic === 'academic' && !workQuery.test(text);
  const subjects = courseMatches(text, level);
  const labFollowUp = continuingAcademic && !subjects.length && !level && context.subject &&
    /\b(?:lab|laboratory|practical)\b/u.test(text);
  if (labFollowUp) {
    const labId = context.subject.replace(/-lab$/, '') + '-lab';
    const row = idx.find(subject => subject.level === 'degree' && subject.id === labId);
    if (row) subjects.push(row);
    else return card('The specific lab result has not been included in the approved public profile.', 'academic', ['degree'], context.level, context.subject);
  }
  const namedCourse = subjects.some(row => row.level === 'degree');
  const implicitMarks = subjects.length && /\b(?:what did (?:he|satyam) get|how did (?:he|satyam) do|how much did (?:he|satyam) get)\b/u.test(text);
  const work = (workQuery.test(text) || (experience && !projectFollowUp) ||
    /\b(?:photonence|internship|intern)\b/u.test(text)) && !((marksQuery.test(text) || implicitMarks) && namedCourse);
  const workFollowUp = context.topic === 'employment' && !academic &&
    /\b(?:why|months|there|did he work on|did he do|performance|tech stack|responsibilities)\b/u.test(text);
  if ((work || workFollowUp) && !/\b(?:portfolio|personally|personal project|built himself)\b/u.test(text)) {
    return card(workAnswer(text), 'employment', ['reported']);
  }
  const aggregateRequest = aggregateQuery.test(text) || pcmQuery.test(text);
  const explicitBreakdown = breakdownQuery.test(text);
  if (!academic && !implicitMarks && !(continuingAcademic && (subjects.length || aggregateRequest || explicitBreakdown || academicDetail.test(text)))) return null;

  if (/\b(?:coursework|subjects studied|academic exposure)\b/u.test(text) && !marksQuery.test(text)) {
    return card(`His formal minor covered ${degree.minor}. Coursework also included ${degree.exposure.join(', ')}.`, 'academic', ['degree'], 'degree');
  }
  if (/\b(?:minor|speciali[sz]ation)\b/u.test(text) && !/\b(?:project|score|marks?)\b/u.test(text)) {
    const detail = subjects.length ? ' His results include ' + subjects.map(formatMark).join(' and ') + '.' : '';
    return card(`Yes. His formal B.Tech minor specialization was ${degree.minor}.${detail}`, 'academic', ['degree'], 'degree');
  }
  if (subjects.length && !aggregateRequest && !explicitBreakdown &&
      (!level || marksQuery.test(text) || implicitMarks || level === 'degree' || continuingAcademic)) {
    const preferred = !level && context.level && subjects.some(row => row.level === context.level)
      ? subjects.filter(row => row.level === context.level) : subjects;
    const render = preferred.map(row => `${row.scopeTitle} ${formatMark(row)}`);
    if (preferred.length === 1 && preferred[0].level === 'degree' && !/-lab$/.test(preferred[0].id) && continuingAcademic && !marksQuery.test(text)) {
      const lab = idx.find(row => row.level === 'degree' && row.id === preferred[0].id + '-lab');
      if (lab) render.push(formatMark(lab));
    }
    if (preferred.some(row => row.id === 'ml') && continuingAcademic && !marksQuery.test(text)) {
      render.unshift('His formal minor was ' + degree.minor);
    }
    return card(render.join('; ') + '.', 'academic', [...new Set(preferred.map(row => row.level === 'degree' ? 'degree' : 'school'))],
      preferred.every(row => row.level === preferred[0].level) ? preferred[0].level : undefined,
      preferred.length === 1 && preferred[0].level === 'degree' ? preferred[0].id : undefined);
  }
  const scope = level ?? (continuingAcademic ? context.level : undefined);
  const school = profile.schools.find(row => row.id === scope);
  const subjectQuery = schoolScopes.reduce((remaining, [, marker]) => remaining.replace(marker, ''), text);
  const unnamedResult = /\b(?:his|satyam['’]s)\s+(?:overall |final |total )?(?:grade|marks?|score|percentage)\b/u;
  const requestedSubject = /\b(?:grade|marks?|scor(?:e|ed))\s+(?:in|for|at)\s+\p{L}/u.test(subjectQuery) ||
    (/\b(?:his|satyam['’]s)\s+\p{L}+(?:[\s-]+\p{L}+){0,3}\s+(?:grade|marks?|score)\b/u.test(subjectQuery) && !unnamedResult.test(subjectQuery));
  if (requestedSubject && !explicitBreakdown && !aggregateRequest) {
    return card('The specific subject result has not been included in the approved public profile.', 'academic',
      scope === 'degree' ? ['degree'] : ['school'], scope);
  }
  if (school) return card(schoolAnswer(school, text), 'academic', ['school'], school.id);
  if (scope === 'degree') return card(degreeAnswer(text), 'academic', ['degree'], 'degree');
  if (aggregateRequest) {
    return card('Which result do you mean: Class 10, Class 12, or B.Tech?', 'academic', ['school', 'degree']);
  }
  return card(academicOverview(), 'academic', ['school', 'degree']);
}
