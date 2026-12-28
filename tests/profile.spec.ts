import { test, expect } from '@playwright/test';
import { escapeLatex, toLatex } from '../src/features/profile/latex';
import { isHandle, suggestHandle } from '../src/features/profile/handle';
import { allowNameTry } from '../src/features/profile/handleLookup';
import { cleanShared } from '../src/features/profile/shared';
import { claimPaper, declinePaper, emptyProfile, hasContactDetails, keyFor, paperToClaim, PROFILE_KEY, missingForPublish, publish, readFigures, readProfile, signature, type Profile } from '../src/storage/profile';

const memory = (value?: string) => ({ getItem: () => value ?? null, setItem: () => {} });
const filled = (): Profile => ({ ...emptyProfile(), field: 'Physics', name: 'Ada', goal: 'dark energy', abstract: 'I like the sky.' });

test('corrupt or malformed storage falls back to an empty paper', () => {
  expect(readProfile(memory('{nope'))).toEqual(emptyProfile());
  expect(readProfile(memory('{"skills":[1,"Python"],"projects":[null]}'))).toMatchObject({ skills: ['Python'], projects: [] });
  expect(readFigures(memory('[{"id":"a","image":"https://example.com/x.png"}]'))).toEqual([]);
});

test('publishing needs the title blanks and an abstract', () => {
  expect(missingForPublish(emptyProfile())).toEqual(['field', 'name', 'goal', 'abstract']);
  expect(missingForPublish(filled())).toEqual([]);
});

test('each publish is a new version and edits afterwards are noticed', () => {
  const first = publish(filled(), [], new Date('2026-01-01'));
  expect(first.published).toMatchObject({ version: 1 });
  expect(first.published?.signature).toBe(signature(first, []));
  expect(signature({ ...first, goal: 'black holes' }, [])).not.toBe(first.published?.signature);
  const second = publish(first, [], new Date('2026-02-01'));
  expect(second.published).toMatchObject({ version: 2, firstAt: first.published?.at });
});

test('emails and phone numbers are caught, ordinary numbers are not', () => {
  expect(hasContactDetails({ ...filled(), abstract: 'write me at ada@example.com' }, [])).toBe(true);
  expect(hasContactDetails({ ...filled(), abstract: 'call (555) 123-4567' }, [])).toBe(true);
  expect(hasContactDetails({ ...filled(), abstract: 'text 5552345678' }, [])).toBe(true);
  expect(hasContactDetails({ ...filled(), abstract: 'text +15552345678' }, [])).toBe(true);
  expect(hasContactDetails({ ...filled(), abstract: 'ISBN 0306406152' }, [])).toBe(false);
  expect(hasContactDetails({ ...filled(), abstract: 'arXiv:2401.01234, DOI 10.1103/PhysRevD.108.043520, class of 2027' }, [])).toBe(false);
});

test('LaTeX export escapes special characters', () => {
  expect(escapeLatex('50% & $x_1$ \\ {a}')).toBe('50\\% \\& \\$x\\_1\\$ \\textbackslash{} \\{a\\}');
  const tex = toLatex({ ...filled(), skills: ['C#'] }, []);
  expect(tex).toContain('\\\\[1em] Aspiring Physics Researcher: Ada researches dark energy}'); // closes \\title, under the mark
  expect(tex).toContain('C\\#');
  expect(tex).not.toContain('itemize');
});

test('only a complete, published paper without contact details can be shared', () => {
  expect(cleanShared({ profile: filled() })).toHaveProperty('problem');
  const done = publish(filled(), []);
  const shared = cleanShared({ profile: { ...done, secret: 'x' }, figures: [{ id: 'a', image: 'data:image/svg+xml;base64,AAAA' }] });
  expect(shared).not.toHaveProperty('problem');
  expect(shared).toMatchObject({ figures: [], profile: { name: 'Ada', published: { signature: '' } } });
  expect(JSON.stringify(shared)).not.toContain('secret');
  expect(cleanShared({ profile: { ...done, goal: 'ada@example.com' } })).toHaveProperty('problem');
});

test('each account has its own paper, and a signed-out one is only taken after asking', () => {
  const items = new Map<string, string>([[PROFILE_KEY, JSON.stringify(filled())]]);
  const storage = { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) };
  declinePaper(storage, 'b');
  expect(paperToClaim(storage, 'b')).toBeNull();
  expect(paperToClaim(storage, 'a')).toMatchObject({ name: 'Ada' });
  claimPaper(storage, 'a');
  expect(items.has(PROFILE_KEY)).toBe(false);
  expect(readProfile(storage, keyFor(PROFILE_KEY, 'a')).name).toBe('Ada');
  expect(paperToClaim(storage, 'c')).toBeNull();
});

test('LaTeX export numbers schools, writes the LaTeX logo and says a photo is missing', () => {
  const tex = toLatex(
    { ...filled(), affiliations: [{ id: 'a', school: 'East High', detail: '2027' }], skills: ['latex'] },
    [{ id: 'f', image: 'data:image/png;base64,', caption: '' }],
  );
  expect(tex).toContain('\\textsuperscript{1}East High \\textperiodcentered{} 2027');
  expect(tex).toContain('\\LaTeX{}');
  expect(tex).toContain('Photo not included');
  expect(tex).toContain('\\href{https://bescholarly.org}{bescholarly.org}');
});

test('link names follow the rules and the suggestion never needs a birthday', () => {
  expect(isHandle('Ada_L1')).toBe(true);
  for (const bad of ['ab', 'a'.repeat(31), 'ada lovelace', 'ada.l', 'josé', 'call5551234567', '555_123_4567', null]) expect(isHandle(bad)).toBe(false);
  expect(suggestHandle('Jeremías Branger', 0)).toBe('JeremiasB1000');
  expect(suggestHandle('', 8999)).toBe('Student9999');
  expect(isHandle(suggestHandle('a'.repeat(60) + ' b'))).toBe(true);
});

test('one visitor can only try so many link names, and others are not affected', () => {
  const tries = (ip: string, count: number) => Array.from({ length: count }, () => allowNameTry(ip)).filter(Boolean).length;
  expect(tries('203.0.113.1', 40)).toBe(30);
  expect(tries('203.0.113.2', 1)).toBe(1);
  // The hourly cap still holds after each new minute
  const realNow = Date.now;
  try {
    let total = 30;
    for (let minute = 1; minute <= 10; minute++) {
      Date.now = () => realNow() + minute * 61_000;
      total += tries('203.0.113.1', 40);
    }
    expect(total).toBe(200);
  } finally {
    Date.now = realNow;
  }
});

test('social handles and street addresses are caught, ordinary writing is not', () => {
  const caught = (abstract: string) => hasContactDetails({ ...filled(), abstract }, []);
  for (const text of ['find me @ada.ray', 'instagram.com/ada', 'snap: adaray', 'my discord username ada_r', 'IG: ada.ray', 'my snap is adaray', 'I live at 42 Maple Street', '7 N Oak Ave, apt 2']) expect(caught(text), text).toBe(true);
  for (const text of ['We study snap-through buckling', 'In 2024 Third Place at the fair', 'In 2023 Professor Dr. Ray helped', 'I measured 3 samples per road test', 'see github.com/ada/optics', 'linkedin.com/in/ada-ray', 'https://www.linkedin.com/in/adaray', 'power law x: 2.5', 'I tested 3 Hard Drive models', 'a 1 TB Solid State Drive', 'we mapped 40 Tennis Court surfaces', 'light @500nm', 'precision @100']) expect(caught(text), text).toBe(false);
});
