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

// Writes "LaTeX" in a skill with its proper logo.
const withLogo = (escaped: string) => escaped.replace(/\blatex\b/gi, '\\LaTeX{}');

export function toLatex(profile: Profile, figures: Figure[]): string {
  const e = escapeLatex;
  const list = (items: string[]) => (items.length ? ['\\begin{itemize}', ...items.map((i) => `  \\item ${i}`), '\\end{itemize}'] : []);
  // Schools are numbered under the author's name, as in the PDF.
  const schools = profile.affiliations.map((a) => [a.school, a.detail].filter((v) => v.trim()).map(e).join(' \\textperiodcentered{} ')).filter(Boolean);
  const author = [
    `${e(profile.name)}${schools.length ? `\\textsuperscript{${schools.map((_, i) => i + 1).join(',')}}` : ''}`,
    ...schools.map((school, i) => `\\small\\textsuperscript{${i + 1}}${school}`),
  ].join(' \\\\ ');
  const skills = profile.skills.map((skill) => withLogo(e(skill))).join(', ');
  const projects = profile.projects.filter((p) => p.name.trim() || p.summary.trim())
    .map((p) => [p.name.trim() && `\\textbf{${e(p.name)}}`, e(p.summary)].filter(Boolean).join(': '));
  const references = profile.references.filter((r) => r.text.trim());
  const captions = figures.map((f) => e(f.caption));

  return [
    '\\documentclass{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage{tikz}',
    '\\usepackage{graphicx}',
    // Tighter margins and spacing, so a short profile stays on one page.
    '\\usepackage[margin=0.85in, top=0.6in]{geometry}',
    '\\usepackage{enumitem}',
    // The same footer as the PDF: the link in the middle, "1 / 2" on the right.
    '\\usepackage{fancyhdr}',
    '\\usepackage{lastpage}',
    '\\usepackage[hidelinks]{hyperref}',
    '\\pagestyle{fancy}',
    '\\fancyhf{}',
    '\\renewcommand{\\headrulewidth}{0pt}',
    '\\cfoot{\\small Made with Scholarly \\textperiodcentered{} \\href{https://bescholarly.org}{bescholarly.org}}',
    '\\rfoot{\\small \\thepage{} / \\pageref*{LastPage}}',
    '\\setlist{nosep}',
    '\\makeatletter',
    '\\renewcommand\\section{\\@startsection{section}{1}{\\z@}{-1.6ex plus -.4ex}{0.8ex}{\\normalfont\\large\\bfseries}}',
    '\\makeatother',
    '\\title{',
    ...MARK,
    `\\\\[1em] ${e(titleOf(profile))}}`,
    `\\author{${author}}`,
    '\\date{\\today}',
    '\\begin{document}',
    '\\maketitle',
    '\\thispagestyle{fancy}', // \maketitle would otherwise drop the footer from page 1
    '\\vspace{-1.5em}',
    '\\begin{abstract}',
    e(profile.abstract),
    '\\end{abstract}',
    ...(profile.keywords.length ? [`\\noindent\\textbf{Keywords:} ${profile.keywords.map(e).join(', ')}`] : []),
    ...(skills || projects.length ? ['\\section{Skills, tools and projects}', skills, ...list(projects)] : []),
    // The pictures aren't part of this text file, so each figure says so and shows how to add it.
    ...(captions.length
      ? ['\\section{Figures}', ...captions.flatMap((caption, i) => [
          `% Upload your picture to Overleaf as figure${i + 1}.jpg, then remove the % on the next line.`,
          `% \\includegraphics[width=0.6\\linewidth]{figure${i + 1}.jpg}`,
          `\\noindent\\textbf{Figure ${i + 1}.} ${caption ? `${caption} ` : ''}\\textit{(Photo not included in this \\LaTeX{} file.)}\\par\\smallskip`,
        ])]
      : []),
    ...(references.length
      ? ['\\begin{thebibliography}{99}', '\\setlength{\\itemsep}{0pt}', ...references.map((r) => `  \\bibitem{${r.id}} ${r.kind === 'class' ? 'Coursework: ' : ''}${e(r.text)}`), '\\end{thebibliography}']
      : []),
    '\\end{document}',
    '',
  ].join('\n');
}
