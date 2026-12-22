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
    `\\title{${e(titleOf(profile))}}`,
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
