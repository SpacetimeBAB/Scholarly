// The guide "How to read a research paper for the first time": his advice, in his words, as the numbered sections of a handout.
import CountedLink from './CountedLink';
import { Cite, Row, SectionTitle, type GuideReference } from './GuideShell';
import styles from './Guide.module.css';

// The page the advice outside his own experience was taken from (it was opened and read)
export const READ_GUIDE_REFERENCES: GuideReference[] = [
  { author: 'Carey MA, Steiner KL, Petri WA Jr', year: '2020', accessed: '2026-12-30', title: 'Ten simple rules for reading a scientific paper', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7392212', note: 'PLoS Computational Biology 16(7): e1008032. Take notes on a later read, look up unfamiliar terms, read the first time without the pressure to understand everything, and when new to a field focus on the introduction and the conclusion. It also advises unpacking each figure and table, with no one right order.' },
];

const SLUG = 'how-to-read-a-research-paper';

export default function ReadGuide() {
  return (
    <>
      <section aria-labelledby="wrong" data-rule>
        <SectionTitle id="wrong" n={1}>What I got wrong</SectionTitle>
        <Row label="Lesson." note="You don’t have to understand every little thing. Understand the big ideas.">
          <p>The biggest mistake I made, and that I think a lot of people make, was getting caught up in the little stuff. A specific term, and you think, “what does that mean?” Then that leads down another rabbit hole, and that one leads down another, and it keeps going. By the time I went back to my original paper I was already super tired. These are hard things to process. It’s work.</p>
        </Row>
      </section>

      <section aria-labelledby="now" data-rule>
        <SectionTitle id="now" n={2}>What I do now</SectionTitle>
        <Row arrive={false}>
          <p data-arrive><b>Choosing your first paper.</b> For finding your first paper, I definitely say use Scholarly’s recommended papers or foundational papers, and make sure they’re actually foundational. Foundational papers help you understand what is going on at the base level. Other papers cite them and build off of them, so those can be really hard to understand if you don’t have that base.</p>
          <table className={styles.table}>
            <caption>Table 1. Six steps for reading a paper</caption>
            <thead><tr><th scope="col">No.</th><th scope="col">Step</th><th scope="col">What it means</th></tr></thead>
            <tbody>
              <tr data-arrive><td>1</td><th scope="row">Read the title, then the abstract</th><td>If you don’t get the title, it’s okay. Just read the abstract. If you still don’t get it, maybe find another paper.</td></tr>
              <tr data-arrive><td>2</td><th scope="row">Skip the figures at first</th><td>Figures can be really confusing a lot of the time, so skip them on your first read, then come back once you get the main idea. Unless a figure shows something specific, it’s usually explained in the caption under it. Experienced readers advise unpacking each figure and table, and say there’s no one right order to do it.<Cite n={1} /></td></tr>
              <tr data-arrive><td>3</td><th scope="row">Read around the equations, not into them</th><td>You don’t need to fully understand an equation. Every term has to be explained in the text, so look just under it. For example, it tells you that lambda means dark energy. Then it tells you what that means, and what that predicts.</td></tr>
              <tr data-arrive><td>4</td><th scope="row">Look up a word, but don’t spiral</th><td>If you don’t know a word, look it up,<Cite n={1} /> but it’s not a huge issue. A lot of the time the words you don’t know are very specific, niche things, like one particular test, and it doesn’t matter for you.</td></tr>
              <tr data-arrive><td>5</td><th scope="row">Take notes on the paper, in a notebook</th><td>Every time I read a paper I bring out a little notebook and write down everything that stands out to me. For example: “early dark energy works as a quintessence field.” Always write that down.<Cite n={1} /></td></tr>
              <tr data-arrive><td>6</td><th scope="row">Stop reading and start working</th><td>Once you have the big ideas, you have enough. See § 5.</td></tr>
            </tbody>
          </table>
          <p className={styles.next} data-arrive><CountedLink guide={SLUG} target="steps" href="/papers">Find a first paper on Scholarly</CountedLink>, with recommended and foundational papers to start from.</p>
        </Row>
        <Row label="Lesson." note="If you read a paper and don’t take notes, you’re going to forget it. Especially when the paper is deep and the subject is new to you.">
          <p><b>How long does one take?</b> It really depends, but you don’t need to read every single little page. The abstract and the first 3 pages are most of the time enough, and then the conclusion. Early on, it can take a long time to read one article front to back.<Cite n={1} /></p>
        </Row>
      </section>

      <section aria-labelledby="clicked" data-rule>
        <SectionTitle id="clicked" n={3}>When it clicked</SectionTitle>
        <Row>
          <p>It mostly clicked a while after I started. I was already working on my early dark energy research paper, and it just clicked, because you don’t need to understand every little thing that’s happening, just what’s useful to you. Other than that you don’t really care that much, unless you’re the one writing it. Then you do need to understand those terms, so you keep reading more and more.</p>
          <p>To be clear, if you’re just looking at cold emailing, the big ideas are enough. Later, if you’re researching to find things that fit with your own paper, you do have to understand them more. But by the time you start that research, you’ll have a lot more knowledge.</p>
        </Row>
      </section>

      <section aria-labelledby="ai" data-rule>
        <SectionTitle id="ai" n={4}>Using AI</SectionTitle>
        <Row>
          <p>For AI, what you need to ask is just: “Explain what this means. Explain it in smaller words.” A lot of the time that’s the only way.</p>
        </Row>
      </section>

      <section aria-labelledby="enough" data-rule>
        <SectionTitle id="enough" n={5}>How much is enough?</SectionTitle>
        <Row>
          <p>Knowing you’re done is hard. How much is enough? You really never know, because there’s always new things coming out. You need to know a lot, but just see what is useful. And then just start working. Start working. Don’t waste your life just reading papers after papers after papers.</p>
          <div className={styles.cta}>
            <p>Ready to start? Pick a recommended or foundational paper, read the abstract, and take your first notes.</p>
            <CountedLink guide={SLUG} target="end" href="/papers" className={styles.go}>Find a first paper</CountedLink>
          </div>
        </Row>
      </section>
    </>
  );
}
