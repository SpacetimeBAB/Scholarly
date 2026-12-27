import { test, expect } from '@playwright/test';
import { cleanAbstract, fromNih, fromNsf, matchAuthor, matchInstitution, relevance, titleCase } from '../src/lib/projects/map';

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

test('people are only linked to a profile when the name clearly matches', () => {
  const index = [{ name: 'University of Miami' }, { name: 'University of California' }, { name: 'University of California, Berkeley' }];
  expect(matchInstitution('University of Miami School of Medicine', index)?.name).toBe('University of Miami');
  expect(matchInstitution('University of California, Berkeley', index)?.name).toBe('University of California, Berkeley');
  expect(matchInstitution('Miami Dade College', index)).toBeNull();
  expect(matchAuthor('Kevin P Knudson', [{ id: 'https://openalex.org/A1', display_name: 'Kevin P. Knudson', works_count: 9 }])).toBe('A1');
  expect(matchAuthor('Kevin Knudson', [{ id: 'A2', display_name: 'Karl Knudson' }])).toBeNull();
});
