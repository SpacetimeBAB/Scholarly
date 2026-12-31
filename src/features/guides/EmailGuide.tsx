// The guide "How to email a professor about research": his story and advice, in his words, as the numbered sections of a handout.
import CountedLink from './CountedLink';
import { Cite, Row, SectionTitle, type GuideReference } from './GuideShell';
import styles from './Guide.module.css';

// Pages the advice outside his own story was taken from (each was opened and read)
export const EMAIL_GUIDE_REFERENCES: GuideReference[] = [
  { author: 'Princeton Center for Undergraduate Research', year: '2025', accessed: '2026-12-30', title: 'Cracking Cold Emails: Reaching Out to Professors in a Way that Works', href: 'https://pcur.princeton.edu/2025/04/cracking-cold-emails-reaching-out-to-professors-in-a-way-that-works', note: 'Read their work first, be specific, say who you are, make a clear ask, and avoid generic emails.' },
  { author: 'Stanford', accessed: '2026-12-30', title: 'Research Experiences for High School Students', href: 'https://ggg.stanford.edu/research-experiences-high-school-students', note: 'Write a short note that shows you know their work, and try community colleges and national labs. Its program dates and links are old.' },
  { author: 'American Academy of Pediatrics', accessed: '2026-12-30', title: 'Signs of dangerous online encounters', href: 'https://www.aap.org/en/patient-care/media-and-children/center-of-excellence-on-social-media-and-youth-mental-health/qa-portal/qa-portal-library/qa-portal-library-questions/signs-of-dangerous-online-encounters/', note: 'The warning signs, and what to do about them.' },
];

const SLUG = 'how-to-email-a-professor';

export default function EmailGuide() {
  return (
    <>
      <section aria-labelledby="wrong" data-rule>
        <SectionTitle id="wrong" n={1}>What I got wrong</SectionTitle>
        <Row>
          <p>I found out about cold emailing before the summer of my sophomore year, and I thought it was great. I figured it would be pretty easy: reach out to a few professors near me and find a good lab to do real research in. It wasn’t that simple, and the parts that surprised me are what this guide is about.</p>
          <p>A lot of labs have age requirements, often 18 and up, and as a high schooler I didn’t meet them. For example, EHS (environmental health and safety) regulations, the safety rules that decide who is allowed to work in a lab, got in the way when I contacted FAU.</p>
        </Row>
        <Row label="Lesson." note="Before you write, ask what you can realistically offer and what the lab requires. Check what their faculty page says they’re looking for!">
          <p>The other surprise: I wanted to do physics research, but I hadn’t taken any physics classes yet. A physics professor at NSU explicitly told me:</p>
          <blockquote className={styles.quote}>
            <p>“I know you are anxious to work in these fields, but there is preliminary work to be done that cannot be circumvented.”</p>
            <footer>A physics professor at NSU</footer>
          </blockquote>
          <p>I have taken physics classes since, and that changes what I can ask for.</p>
        </Row>
      </section>

      <section aria-labelledby="steps" data-rule>
        <SectionTitle id="steps" n={2}>What to do, step by step</SectionTitle>
        <Row arrive={false}>
          <p data-arrive>These are principles, not text to copy. If you copy, the professor will notice, and your email will sound like everyone else’s.</p>
          <table className={styles.table}>
            <caption>Table 1. Six steps for a first email</caption>
            <thead><tr><th scope="col">No.</th><th scope="col">Step</th><th scope="col">What it means</th></tr></thead>
            <tbody>
              <tr data-arrive><td>1</td><th scope="row">Tell a parent or teacher</th><td>Say who you plan to write, and ask one of them to read the email first. Use only the researcher’s public university address.</td></tr>
              <tr data-arrive><td>2</td><th scope="row">Read before you write</th><td>One paper or abstract, plus their lab page. Pick one specific thing that interested you.<Cite n={1} /> I remember reading a paper by a professor at NSU that applied Newton’s bucket thought experiment to electromagnetism, and I became absolutely fascinated.</td></tr>
              <tr data-arrive><td>3</td><th scope="row">Say who you are, honestly</th><td>Include what you haven’t studied yet.<Cite n={1} /> Mention a summer program or dual enrollment if you have one. If you have a school or university email that is really yours, using it may boost your chances. Never use an address that isn’t yours.</td></tr>
              <tr data-arrive><td>4</td><th scope="row">Make one small ask</th><td>A short call, or whether the lab ever takes high schoolers.<Cite n={1} /></td></tr>
              <tr data-arrive><td>5</td><th scope="row">Say when you’re free</th><td>Keep the whole email to about four short paragraphs.</td></tr>
              <tr data-arrive><td>6</td><th scope="row">If nobody replies</th><td>Send one polite follow-up after a week or two, then try someone else. Community colleges and national labs are worth trying too.<Cite n={2} /></td></tr>
            </tbody>
          </table>
          <p className={styles.next} data-arrive><CountedLink guide={SLUG} target="steps" href="/researchers">Find a researcher near you on Scholarly</CountedLink>, and see their recent papers to read before you write.</p>
        </Row>
      </section>

      <section aria-labelledby="safe" data-rule>
        <SectionTitle id="safe" n={3}>Staying safe</SectionTitle>
        <Row>
          <p>You are a minor writing to an adult you don’t know, so take a few precautions.</p>
          <ul>
            <li>Keep your first email to what the professor needs: your grade, your school’s name if you like, your interest. Leave out your home address, phone number, class schedule and social media accounts.</li>
            <li>Any meeting goes through the university. Ask what it requires for a minor working in a lab, and let a parent know the details.</li>
            <li>Stop and tell a parent or teacher if someone asks you to keep it secret, move to a private or disappearing-message app, accepts or sends gifts or money, or pressures you to meet alone. Save the messages. In the US you can report it to the NCMEC CyberTipline.<Cite n={3} /></li>
            <li>Be careful with anyone who asks you to pay to be placed in a lab. Replying to an email is free.</li>
          </ul>
        </Row>
      </section>

      <section aria-labelledby="ai" data-rule>
        <SectionTitle id="ai" n={4}>Using AI to understand papers, honestly</SectionTitle>
        <Row>
          <p>To write a good email I had to read real research papers. Most of the time they were very hard to understand, and I used AI to help me get through them. There’s nothing wrong with that as a high schooler; we aren’t expected to know the inner workings of QCD. But you truly have to be interested. Professors can tell from an email.</p>
          <p>You don’t have to write “I understood this because of AI.” Say what you understand, and be open about what you used AI for. For example, ask it to explain the paper to you in high school terms, as if you were a kid. You can then learn those terms from the foundational papers on Scholarly.</p>
          <p>It’s also fine to say a paper is over your head, because it’s true. Just express your interest. That will probably help, but nobody can guarantee it.</p>
          <p>It was also hard to find papers that were free and not behind publisher paywalls. In the end I found out about arXiv and other preprint sites. Scholarly also offers a way to read these for free, no account required.</p>
        </Row>
      </section>

      <section aria-labelledby="worth-it" data-rule>
        <SectionTitle id="worth-it" n={5}>Why you should do it anyway</SectionTitle>
        <Row>
          <p>My research with Dr. Matarese on early dark energy did not come from a cold email. It came from a free online summer program called The Copula Program, which matches outstanding high schoolers to professors. Even so, cold emailing was worth it. It taught me how to email, and it introduced me to the world of academia.</p>
          <p>It was hard, but it was definitely worth it. I sent over 15 emails in the span of a month. Reading that many papers gave me a little basic understanding of academia, and that is why Scholarly has foundational papers: there are things you need to understand before you get to the advanced, groundbreaking research professors are actually doing.</p>
        </Row>
      </section>

      <section aria-labelledby="happened" data-rule>
        <SectionTitle id="happened" n={6}>What actually happened</SectionTitle>
        <Row>
          <p>A lot of professors didn’t respond, and most of the ones who did said no. I only got two yeses.</p>
          <p>The first yes came with a condition: they needed to talk to a representative from my school. I got that representative to email them, and then they just ghosted me. That’s just how it happens.</p>
        </Row>
        <Row label="Lesson." note="The best match may not be near you. Look beyond your area and ask honestly whether remote work is possible, as I did. It only cost the time to check a professor’s page, see what they were looking for, and reach out.">
          <p>The second yes turned into real work. Around me there wasn’t what I was looking for, but at UCF there was exactly that. I emailed them and said I was far away, in Miami, but would love to do some remote work, and they said yes. For the UCF researcher, I believe I got that opportunity because on her page she said she was looking for students with a good knowledge of coding, so I explicitly talked about this in my email.</p>
          <p>We worked on modeling exoplanets, I learned about the PICASO Python framework, and it was a great learning experience. It didn’t lead to the research I wanted, because then I got into the Copula program and All Star Code, so I had to step back. But it was a great experience, and it was very useful.</p>
        </Row>
        <Row>
          <p>Ultimately, I’m grateful I sent these emails because I got to immerse myself in academia in a way my school had never offered. It can be truly astonishing to see the difference between what we learn in school and what others are actually doing in real life, but it’s totally worth it.</p>
          <div className={styles.cta}>
            <p>Ready to write yours? Find a researcher near you, then write the email in your own words, with a guide beside you.</p>
            <CountedLink guide={SLUG} target="end" href="/researchers" className={styles.go}>Find a researcher near you</CountedLink>
          </div>
        </Row>
      </section>
    </>
  );
}
