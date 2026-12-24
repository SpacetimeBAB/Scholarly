// Turns the profile into a .tex file the student can paste into Overleaf.
import type { Figure, Profile } from '../../storage/profile';

const SPECIAL: Record<string, string> = {
  '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', $: '\\$', '&': '\\&', '#': '\\#', '%': '\\%', _: '\\_',
  '~': '\\textasciitilde{}', '^': '\\textasciicircum{}',
};
export const escapeLatex = (value: string) => value.trim().replace(/[\\{}$&#%_~^]/g, (c) => SPECIAL[c]);

export function titleOf(profile: Profile): string {
  return `Aspiring ${profile.field.trim() || '…'} Researcher: ${profile.name.trim() || '…'} researches ${profile.goal.trim() || '…'}`;
}

// Draws the black-and-white Scholarly mark with TikZ, so there is no picture file to upload.
// It sits inside \title: \maketitle starts a new page, which would strand anything placed before it.
const MARK = [
  '\\begin{tikzpicture}[x=0.55pt, y=-0.55pt, line width=1.98pt, line cap=round]',
  '  \\draw (55.1,25.4) arc[start angle=-15.9, end angle=283.9, radius=24];',
  '  \\draw (21.5,42.5) .. controls (24.83,29.83) and (31.13,23) .. (40.4,22);',
  '  \\fill (21.5,42.5) circle[radius=4.8];',
  '  \\draw[line width=1.87pt] (44.5,21.5) circle[radius=4.2];',
  '\\end{tikzpicture}',
];

export function toLatex(profile: Profile, figures: Figure[]): string {
  const e = escapeLatex;
  const list = (items: string[]) => (items.length ? ['\\begin{itemize}', ...items.map((i) => `  \\item ${i}`), '\\end{itemize}'] : []);
  const schools = profile.affiliations.map((a) => [a.school, a.detail].filter((v) => v.trim()).map(e).join(', ')).filter(Boolean);
  const skills = profile.skills.map(e).join(', ');
  const projects = profile.projects.filter((p) => p.name.trim() || p.summary.trim())
    .map((p) => [p.name.trim() && `\\textbf{${e(p.name)}}`, e(p.summary)].filter(Boolean).join(': '));
  const references = profile.references.filter((r) => r.text.trim());
  const captions = figures.map((f) => e(f.caption));

  return [
    '\\documentclass{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage{tikz}',
    '\\title{',
    ...MARK,
    `\\\\[1em] ${e(titleOf(profile))}}`,
    `\\author{${[e(profile.name), ...schools].filter(Boolean).join(' \\\\ ')}}`,
    '\\date{\\today}',
    '\\begin{document}',
    '\\maketitle',
    '\\begin{abstract}',
    e(profile.abstract),
    '\\end{abstract}',
    ...(profile.keywords.length ? [`\\noindent\\textbf{Keywords:} ${profile.keywords.map(e).join(', ')}`] : []),
    ...(skills || projects.length ? ['\\section{Skills, tools and projects}', skills, ...list(projects)] : []),
    ...(captions.length ? ['\\section{Figures}', '% Upload your pictures to Overleaf, then add them here.', ...list(captions.map((c) => c || 'Untitled figure'))] : []),
    ...(references.length
      ? ['\\begin{thebibliography}{9}', ...references.map((r) => `  \\bibitem{${r.id}} ${r.kind === 'class' ? 'Coursework: ' : ''}${e(r.text)}`), '\\end{thebibliography}']
      : []),
    '\\end{document}',
    '',
  ].join('\n');
}
