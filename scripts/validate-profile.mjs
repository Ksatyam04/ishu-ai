import { pathToFileURL } from 'node:url';
import { aggregate, publicProfile } from '../site/profile.mjs';

function requireValue(condition, at) {
  if (!condition) throw new Error('Invalid approved profile field: ' + at);
}

function shape(record, fields, at) {
  requireValue(record && typeof record === 'object' && !Array.isArray(record) &&
    Object.keys(record).length === fields.length && fields.every(field => Object.hasOwn(record, field)), at);
}

const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 360 &&
  !/[<>\u0000-\u001f]/u.test(value);
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const year = value => Number.isInteger(value) && value >= 1900 && value <= 2100;

function strings(list, at) {
  requireValue(Array.isArray(list) && list.every(text), at);
}

function unique(list) {
  return new Set(list).size === list.length;
}

function marks(list, at, graded) {
  requireValue(Array.isArray(list) && list.length > 0, at);
  for (const row of list) {
    shape(row, ['id', 'title', 'marks', 'grade', 'aliases'], at);
    requireValue(/^[a-z0-9-]+$/u.test(row.id) && text(row.title), at);
    requireValue(Number.isInteger(row.marks) && row.marks >= 0 && row.marks <= 100, at + '.marks');
    requireValue(graded ? /^[A-E][12]?$/u.test(row.grade) : row.grade === null, at + '.grade');
    strings(row.aliases, at + '.aliases');
  }
  requireValue(unique(list.map(row => row.id)), at + '.ids');
}

export function validateProfile(profile) {
  shape(profile, ['schemaVersion', 'updatedAt', 'approval', 'sources', 'person', 'schools', 'degree', 'internship', 'employment'], 'root');
  requireValue(profile.schemaVersion === 1 && date(profile.updatedAt), 'version');
  shape(profile.approval, ['scope', 'approved', 'approvedAt', 'source'], 'approval');
  requireValue(profile.approval.scope === 'public-professional-profile' && profile.approval.approved === true &&
    date(profile.approval.approvedAt) && profile.approval.approvedAt <= profile.updatedAt && text(profile.approval.source), 'approval');
  shape(profile.sources, ['school', 'degree', 'reported'], 'sources');
  for (const [id, source] of Object.entries(profile.sources)) {
    shape(source, ['type', 'label', 'status'], 'sources.' + id);
    requireValue(source.type === (id === 'reported' ? 'candidate-reported' : 'document-derived') &&
      text(source.label) && text(source.status), 'sources.' + id);
  }
  const { person, degree, employment, internship } = profile;
  shape(person, ['name', 'location', 'github', 'careerStage', 'availability', 'interests'], 'person');
  requireValue([person.name, person.location, person.careerStage].every(text) && /^[a-zA-Z0-9-]+$/u.test(person.github), 'person');
  shape(person.availability, ['value', 'reportedAt'], 'person.availability');
  requireValue(text(person.availability.value) && date(person.availability.reportedAt) &&
    person.availability.reportedAt <= profile.updatedAt, 'person.availability');
  strings(person.interests, 'person.interests');
  requireValue(Array.isArray(profile.schools) &&
    profile.schools.map(school => school.id).join(',') === 'class-10,class-12', 'schools');
  for (const school of profile.schools) {
    shape(school, ['id', 'title', 'board', 'school', 'year', 'result', 'source', 'defaultMethod', 'subjects', 'methods'], 'school');
    requireValue([school.title, school.board, school.school, school.result, school.defaultMethod].every(text) &&
      year(school.year) && school.source === 'school', school.id);
    marks(school.subjects, school.id, true);
    requireValue(Array.isArray(school.methods) && school.methods.length && unique(school.methods.map(method => method.id)), school.id + '.methods');
    for (const method of school.methods) {
      shape(method, method.top === undefined ? ['id', 'label', 'subjects'] : ['id', 'label', 'subjects', 'top'], 'method');
      requireValue(text(method.id) && text(method.label) && Array.isArray(method.subjects) &&
        method.subjects.length > 0 && unique(method.subjects) &&
        method.subjects.every(id => school.subjects.some(row => row.id === id)), 'method.subjects');
      requireValue(method.top === undefined || Number.isInteger(method.top) &&
        method.top >= 1 && method.top <= method.subjects.length, 'method.top');
    }
    requireValue(aggregate(school) !== null, school.id + '.defaultMethod');
  }
  shape(degree, ['id', 'source', 'title', 'branch', 'minor', 'institute', 'university', 'admissionYear', 'completed',
    'years', 'semesters', 'cgpa', 'scale', 'officialPercentage', 'division', 'credits', 'qualification', 'coursework', 'exposure'], 'degree');
  requireValue(degree.id === 'degree' && degree.source === 'degree' &&
    [degree.title, degree.branch, degree.minor, degree.institute, degree.university, degree.completed,
      degree.division, degree.qualification].every(text) && year(degree.admissionYear) &&
    Number.isInteger(degree.years) && degree.years > 0 && degree.semesters === degree.years * 2, 'degree');
  requireValue(Number.isFinite(degree.cgpa) && degree.scale === 10 && degree.cgpa >= 0 && degree.cgpa <= degree.scale &&
    Number.isFinite(degree.officialPercentage) && Math.abs(degree.officialPercentage - 10 * degree.cgpa) < .000001, 'degree.results');
  shape(degree.credits, ['programme', 'earned', 'minimum'], 'degree.credits');
  const { programme, earned, minimum } = degree.credits;
  requireValue([programme, earned, minimum].every(Number.isInteger) && programme >= earned && earned >= minimum && minimum > 0, 'degree.credits');
  marks(degree.coursework, 'degree.coursework', false);
  strings(degree.exposure, 'degree.exposure');
  shape(internship, ['source', 'company', 'role', 'start', 'end', 'duration'], 'internship');
  requireValue(internship.source === 'reported' && Object.values(internship).every(text), 'internship');
  shape(employment, ['source', 'company', 'role', 'location', 'start', 'end', 'duration', 'separation', 'exposure', 'projects'], 'employment');
  requireValue(employment.source === 'reported' &&
    [employment.company, employment.role, employment.location, employment.duration, employment.separation].every(text) &&
    date(employment.start) && date(employment.end) && employment.end >= employment.start, 'employment');
  strings(employment.exposure, 'employment.exposure');
  requireValue(Array.isArray(employment.projects) && employment.projects.length > 0, 'employment.projects');
  for (const row of employment.projects) {
    shape(row, ['name', 'scope'], 'employment.projects');
    requireValue(text(row.name) && text(row.scope), 'employment.projects');
  }
  return { schemaVersion: profile.schemaVersion, schools: profile.schools.length,
    scoredCourses: degree.coursework.length, reportedProjects: employment.projects.length };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(validateProfile(publicProfile)));
}
