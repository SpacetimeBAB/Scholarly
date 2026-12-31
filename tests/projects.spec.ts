import { test, expect } from '@playwright/test';
import { cleanAbstract, fromNih, fromNsf, fromNsfPublication, matchAuthor, pickPreprints, relevance, titleCase, unwrapLines } from '../src/lib/projects/map';
import { matchInstitutions, NAMED_IDS } from '../src/lib/projects/institutions';
import universities from '../data/openalex-institutions.json';

test('grant records never keep emails or phone numbers', () => {
  const grant = fromNsf({ id: '1', title: 'Dark matter', pdPIName: 'Ada Lee', coPDPI: ['Bo C Diaz bo@uni.edu'], awardeeName: 'Test University', abstractText: 'Write to ada@uni.edu or 305-555-0100.\r\n<br/>This award reflects NSF\'s statutory mission and more.' });
  expect(grant?.people).toEqual([{ name: 'Ada Lee', lead: true }, { name: 'Bo C Diaz', lead: false }]);
  expect(grant?.abstract).toBe('Write to or .');
  expect(cleanAbstract('Project Abstract/Summary\nWe study cells.')).toBe('We study cells.');
});

test('conferences, travel and training awards are not listed as research', () => {
  const base = { id: '1', pdPIName: 'Ada Lee', awardeeName: 'Test University' };
  expect(fromNsf({ ...base, title: 'Conference: Big Data 2027' })).toBeNull();
  expect(fromNsf({ ...base, title: 'NSF Student Travel Grant for a meeting' })).toBeNull();
  expect(fromNih({ appl_id: 2, core_project_num: 'T32GM000001', project_title: 'Training in genetics', organization: { org_name: 'X' }, principal_investigators: [{ first_name: 'A', last_name: 'B' }] })).toBeNull();
  expect(fromNih({ appl_id: 5, core_project_num: 'R25NS000001', project_title: 'Physician-Scientist Program', organization: { org_name: 'X' }, principal_investigators: [{ first_name: 'A', last_name: 'B' }] })).toBeNull();
});

test('NIH records put the contact lead first and fix capitals', () => {
  const grant = fromNih({ appl_id: 3, project_title: 'Gene study', organization: { org_name: 'UNIVERSITY OF MIAMI SCHOOL OF MEDICINE' }, principal_investigators: [{ first_name: 'Bo', last_name: 'Diaz' }, { first_name: 'Ada', last_name: 'Lee', is_contact_pi: true }] });
  expect(grant?.people[0]).toEqual({ name: 'Ada Lee', lead: true });
  expect(grant?.institution).toBe('University of Miami School of Medicine');
  expect(titleCase('McGill University')).toBe('McGill University');
  expect(titleCase('MIAMI VA HEALTH CARE SYSTEM')).toBe('Miami VA Health Care System');
});

test('a title match ranks above a passing mention', () => {
  expect(relevance({ title: 'Cosmology now', abstract: '' }, 'cosmology')).toBe(2);
  expect(relevance({ title: 'A cosmological constant', abstract: '' }, 'cosmology')).toBe(2);
  expect(relevance({ title: 'X', abstract: 'cosmology and cosmology' }, 'cosmology')).toBe(1);
  expect(relevance({ title: 'X', abstract: 'some cosmology' }, 'cosmology')).toBe(0);
});

test('a short area only matches as a whole word', () => {
  expect(relevance({ title: 'Brain training', abstract: 'brain training' }, 'ai')).toBe(0);
  expect(relevance({ title: 'AI for weather', abstract: '' }, 'ai')).toBe(2);
});

test('hard-wrapped NIH abstracts become paragraphs', () => {
  const grant = fromNih({ appl_id: 4, project_title: 'Cells', organization: { org_name: 'X' }, principal_investigators: [{ first_name: 'A', last_name: 'B' }], abstract_text: 'PROJECT SUMMARY\nWe study how cells\nrespond to stress, including Caspase-\nActivated DNase.\n Aim 1: measure it.\n\nLast part.' });
  expect(grant?.abstract.split('\n')).toEqual(['We study how cells respond to stress, including Caspase-Activated DNase.', 'Aim 1: measure it.', 'Last part.']);
  expect(unwrapLines('One line.')).toBe('One line.');
});

// An OpenAlex author record, at the grant's university (I1) unless said otherwise
const author = (id: string, name: string, works: number, at = 'I1', field = 'Genetics') => ({ id: `https://openalex.org/${id}`, display_name: name, works_count: works, last_known_institutions: [{ id: `https://openalex.org/${at}` }], topics: [{ subfield: { display_name: field } }] });

test('different middle initials are different people', () => {
  expect(matchAuthor('John A Smith', ['I1'], [author('A1', 'John B. Smith', 5)])).toEqual({ researcherId: null, matches: [] });
  expect(matchAuthor('John A Smith', ['I1'], [author('A2', 'John Smith', 5)]).researcherId).toBe('A2');
});

test('people are only linked to a profile when one record at the university clearly fits', () => {
  expect(matchAuthor('Kevin P Knudson', ['I1'], [author('A1', 'Kevin P. Knudson', 9)]).researcherId).toBe('A1');
  expect(matchAuthor('Kevin Knudson', ['I1'], [author('A2', 'Karl Knudson', 9)]).researcherId).toBeNull();
  // A tiny duplicate record is ignored
  expect(matchAuthor('Anthony Bloch', ['I1'], [author('A3', 'Anthony Bloch', 2), author('A4', 'Anthony Bloch', 415)]).researcherId).toBe('A4');
});

test('a shared name lists the choices at the university instead of guessing', () => {
  const two = matchAuthor('Thomas Wang', ['I1'], [author('A1', 'Thomas Wang', 270, 'I1', 'Radiology'), author('A2', 'Thomas Wang', 604, 'I1', 'Cardiology')]);
  expect(two).toEqual({ researcherId: null, matches: [{ id: 'A2', name: 'Thomas Wang', field: 'Cardiology', works: 604 }, { id: 'A1', name: 'Thomas Wang', field: 'Radiology', works: 270 }] });
  // A bigger record that now works elsewhere makes the local one uncertain, and is not offered
  const moved = matchAuthor('Wei Wang', ['I1'], [author('A3', 'Wei Wang', 826, 'I9'), author('A4', 'Wei Wang', 300)]);
  expect(moved.researcherId).toBeNull();
  expect(moved.matches.map((m) => m.id)).toEqual(['A4']);
  // The only record has moved away, or the search had more results than we read
  expect(matchAuthor('Ada Lee', ['I1'], [author('A5', 'Ada Lee', 50, 'I9')]).researcherId).toBeNull();
  expect(matchAuthor('Ada Lee', ['I1'], [author('A6', 'Ada Lee', 50)], true)).toMatchObject({ researcherId: null, matches: [{ id: 'A6' }] });
  // Never more than five
  expect(matchAuthor('Li Na', ['I1'], Array.from({ length: 8 }, (_, i) => author(`A${i + 10}`, 'Li Na', 100))).matches).toHaveLength(5);
});

const found = (name: string) => matchInstitutions(name, universities).map((u) => u.name);

test('grant spellings of a university are recognized', () => {
  expect(found('Regents of the University of Michigan - Ann Arbor')).toEqual(['University of Michigan']);
  expect(found('Regents of the University of Michigan - Dearborn')).toEqual(['University of Michigan–Dearborn']);
  expect(found('Univ of North Carolina Chapel Hill')).toEqual(['University of North Carolina at Chapel Hill']);
  expect(found('University of Illinois at Urbana-Champaign')).toEqual(['University of Illinois Urbana-Champaign']);
  expect(found('Washington University')).toEqual(['Washington University in St. Louis']);
  // A health science center we don't list is never taken for the undergraduate campus in the same city
  expect(found('Louisiana State Univ HSC Shreveport')).toEqual([]);
  expect(found('LSU Health Sciences Center')).toEqual([]);
  expect(found('State University of New York at Albany')).toEqual(['University at Albany, State University of New York']);
  expect(found('State University of New York College at Nowhere')).toEqual([]);
  expect(found('Texas Tech University Health Scis Center')).toEqual(['Texas Tech University Health Sciences Center']);
  expect(found('University of Miami School of Medicine')).toEqual(['University of Miami']);
  expect(found('Mayo Clinic Rochester')).toEqual([]);
  // Every listed id still exists after the university list is rebuilt
  const ids = new Set(universities.map((u) => u.id));
  expect(NAMED_IDS.filter((id) => !ids.has(id))).toEqual([]);
});

test('a name that could be several campuses never links a profile directly', () => {
  expect(found('University of Colorado').length).toBeGreaterThan(1);
  const only = matchAuthor('Ada Lee', ['I1', 'I2'], [author('A1', 'Ada Lee', 40, 'I2')]);
  expect(only).toMatchObject({ researcherId: null, matches: [{ id: 'A1' }] });
});

test('preprints: small teams near you, no reviews, at most two', () => {
  const nearby = new Map([['I1', { name: 'Test University', distanceKm: 10 }]]);
  const work = (id: string, title: string, cited: number, institution = 'I1') => ({ id: `https://openalex.org/${id}`, display_name: title, cited_by_count: cited, publication_date: '2026-03-02', authorships: [{ author: { display_name: 'Jane Doe' }, institutions: [{ id: `https://openalex.org/${institution}` }] }] });
  const picked = pickPreprints([work('W1', 'A review of cosmology', 90), work('W2', 'Dark energy fits in $3$ dimensions', 9), work('W3', 'Cosmology from lensing', 1), work('W4', 'Cosmology elsewhere', 50, 'I9'), work('W5', 'More data', 2)], 'cosmology', nearby, 2);
  expect(picked.map((p) => p.id)).toEqual(['W3', 'W2']);
  expect(picked[1].title).toBe('Dark energy fits in 3 dimensions');
  expect(picked[0]).toMatchObject({ author: 'Jane Doe', others: false, institution: 'Test University', date: 'Mar 2026' });
});

test('an NSF publication line gives its title, venue, year and DOI', () => {
  expect(fromNsfPublication('Physical Review D~2026~113~Han, Muxin~https://doi.org/10.1103/kbw3-m49g~Spinfoam path integral~N~1~1~OSTI~2026-05-11')).toMatchObject({ title: 'Spinfoam path integral', venue: 'Physical Review D', year: 2026, doi: '10.1103/kbw3-m49g' });
  expect(fromNsfPublication('N~2025~1~A~N~Untitled work')).toMatchObject({ venue: null, doi: null, url: null });
});
