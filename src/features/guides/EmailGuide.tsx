// The guide "How to email a professor about research": his story and advice, in his words, split into the sections the page shows.
import Link from 'next/link';
import type { GuideSource } from './GuideShell';
import styles from './Guide.module.css';

// A sentence group that lights up as it is read
const S = ({ children }: { children: React.ReactNode }) => <span data-lit>{children} </span>;

export const EMAIL_GUIDE_CONTENTS = [
  { id: 'wrong', title: 'What I got wrong' },
  { id: 'steps', title: 'What to do, step by step' },
  { id: 'safe', title: 'Staying safe' },
  { id: 'ai', title: 'Using AI honestly' },
  { id: 'worth-it', title: 'Why do it anyway' },
  { id: 'happened', title: 'What actually happened' },
];

// Pages the advice outside his own story was taken from (each was opened and read)
export const EMAIL_GUIDE_SOURCES: GuideSource[] = [
  { label: 'Cracking Cold Emails, Princeton Center for Undergraduate Research', href: 'https://pcur.princeton.edu/2025/04/cracking-cold-emails-reaching-out-to-professors-in-a-way-that-works', note: 'Read their work first, be specific, say who you are, make a clear ask, and avoid generic emails.' },
  { label: 'Research Experiences for High School Students, Stanford', href: 'https://ggg.stanford.edu/research-experiences-high-school-students', note: 'A short note that shows you know their work, a clear subject line, many requests go unanswered, and try community colleges and national labs. Its program dates and links are old.' },
  { label: 'Signs of dangerous online encounters, American Academy of Pediatrics', href: 'https://www.aap.org/en/patient-care/media-and-children/center-of-excellence-on-social-media-and-youth-mental-health/qa-portal/qa-portal-library/qa-portal-library-questions/signs-of-dangerous-online-encounters/', note: 'The warning signs and what to do about them.' },
];

export default function EmailGuide() {
  return (
    <>
      <section id="wrong" aria-labelledby="wrong-h">
        <h2 id="wrong-h" className={styles.h2}>What I got wrong</h2>
        <p><S>I found out about cold emailing before the summer of my sophomore year, and I thought it was great.</S><S>I figured it would be pretty easy: reach out to a few professors near me and find a good lab to do real research in.</S><S>It wasn’t that simple, and the parts that surprised me are what this guide is about.</S></p>
        <p data-lit>A lot of labs have age requirements, often 18 and up, and as a high schooler I didn’t meet them. For example, EHS (environmental health and safety) regulations, the safety rules that decide who is allowed to work in a lab, got in the way when I contacted FAU.</p>
        <p data-lit>The other surprise: I wanted to do physics research, but I hadn’t taken any physics classes yet. A physics professor at NSU explicitly told me:</p>
        <blockquote className={styles.quote} data-reveal>
          “I know you are anxious to work in these fields, but there is preliminary work to be done that cannot be circumvented.”
          <cite>A physics professor at NSU</cite>
        </blockquote>
        <p data-lit>I have taken physics classes since, and that changes what I can ask for.</p>
        <p className={styles.lesson} data-lit><strong>The lesson:</strong> before you write, ask what you can realistically offer and what the lab requires. Check what their faculty page says they’re looking for! For the UCF researcher, I believe I got that opportunity because on her page she said she was looking for students with a good knowledge of coding, so I explicitly talked about this in my email.</p>
      </section>

      <section id="steps" aria-labelledby="steps-h">
        <h2 id="steps-h" className={styles.h2}>What to do, step by step</h2>
        <p>These are principles, not text to copy. If you copy, the professor will notice, and your email will sound like everyone else’s.</p>
        <ol className={styles.steps} data-reveal>
          <li><span className={styles.num} aria-hidden="true">1</span><div><h3>Tell a parent or teacher</h3><p>Say who you plan to write, and ask one of them to read the email first. Use only the researcher’s public university address.</p></div></li>
          <li><span className={styles.num} aria-hidden="true">2</span><div><h3>Read before you write</h3><p>One paper or abstract, plus their lab page. Pick one specific thing that interested you.</p><p>I remember reading a paper by a professor at NSU that applied Newton’s bucket thought experiment to electromagnetism, and I became absolutely fascinated.</p></div></li>
          <li><span className={styles.num} aria-hidden="true">3</span><div><h3>Say who you are, honestly</h3><p>Include what you haven’t studied yet. Mention a summer program or dual enrollment if you have one. If you have a school or university email that is really yours, using it may boost your chances. Never use an address that isn’t yours.</p></div></li>
          <li><span className={styles.num} aria-hidden="true">4</span><div><h3>Make one small ask</h3><p>A short call, or whether the lab ever takes high schoolers.</p></div></li>
          <li><span className={styles.num} aria-hidden="true">5</span><div><h3>Say when you’re free</h3><p>Keep the whole email to about four short paragraphs.</p></div></li>
          <li><span className={styles.num} aria-hidden="true">6</span><div><h3>If nobody replies</h3><p>Send one polite follow-up after a week or two, then try someone else, including community colleges and national labs.</p></div></li>
        </ol>
        <p className={styles.next}><Link href="/researchers">Find a researcher near you on Scholarly</Link>, and see their recent papers to read before you write.</p>
      </section>

      <section id="safe" aria-labelledby="safe-h">
        <h2 id="safe-h" className={styles.h2}>Staying safe</h2>
        <p data-lit>You are a minor writing to an adult you don’t know, so take a few precautions.</p>
        <div className={styles.aside}>
          <ul>
            <li>Keep your first email to what the professor needs: your grade, your school’s name if you like, your interest. Leave out your home address, phone number, class schedule and social media accounts.</li>
            <li>Any meeting goes through the university. Ask what it requires for a minor working in a lab, and let a parent know the details.</li>
            <li>Stop and tell a parent or teacher if someone asks you to keep it secret, move to a private or disappearing-message app, accepts or sends gifts or money, or pressures you to meet alone. Save the messages. In the US you can report it to the NCMEC CyberTipline.</li>
            <li>Be careful with anyone who asks you to pay to be placed in a lab. Replying to an email is free.</li>
          </ul>
        </div>
      </section>

      <section id="ai" aria-labelledby="ai-h">
        <h2 id="ai-h" className={styles.h2}>Using AI to understand papers, honestly</h2>
        <p data-lit>To write a good email I had to read real research papers. Most of the time they were very hard to understand, and I used AI to help me get through them. There’s nothing wrong with that as a high schooler; we aren’t expected to know the inner workings of QCD. But you truly have to be interested. Professors can tell from an email.</p>
        <p data-lit>You don’t have to write “I understood this because of AI.” Say what you understand, and be open about what you used AI for. For example, ask it to explain the paper to you in high school terms, as if you were a kid. You can then learn those terms from the foundational papers on Scholarly.</p>
        <p data-lit>It’s also fine to say a paper is over your head, because it’s true. Just express your interest. That will probably help, but nobody can guarantee it.</p>
        <p data-lit>It was also hard to find papers that were free and not behind publisher paywalls. In the end I found out about arXiv and other preprint sites. Scholarly also offers a way to read these for free, no account required.</p>
      </section>

      <section id="worth-it" aria-labelledby="worth-h">
        <h2 id="worth-h" className={styles.h2}>Why you should do it anyway</h2>
        <p data-lit>My research with Dr. Matarese on early dark energy did not come from a cold email. It came from a free online summer program called The Copula Program, which matches outstanding high schoolers to professors. Even so, cold emailing was worth it. It taught me how to email, and it introduced me to the world of academia.</p>
        <p data-lit>It was hard, but it was definitely worth it. I sent over 15 emails in the span of a month. Reading that many papers gave me a little basic understanding of academia, and that is why Scholarly has foundational papers: there are things you need to understand before you get to the advanced, groundbreaking research professors are actually doing.</p>
      </section>

      <section id="happened" aria-labelledby="happened-h">
        <h2 id="happened-h" className={styles.h2}>What actually happened</h2>
        <p data-lit>A lot of professors didn’t respond, and most of the ones who did said no. I only got two yeses.</p>
        <p data-lit><strong>The first yes</strong> came with a condition: they needed to talk to a representative from my school. I got that representative to email them, and then they just ghosted me. That’s just how it happens.</p>
        <p data-lit><strong>The second yes</strong> turned into real work. Around me there wasn’t what I was looking for, but at UCF there was exactly that. I emailed them and said I was far away, in Miami, but would love to do some remote work, and they said yes. We worked on modeling exoplanets, I learned about the Picaso Python framework, and it was a great learning experience.</p>
        <p data-lit>It didn’t lead to the research I wanted, because then I got into the Copula program and All Star Code, so I had to drop out. But it was a great experience, and it’s very useful.</p>
        <p className={styles.lesson} data-lit><strong>The lesson:</strong> the best match may not be near you. Look beyond your area and ask honestly whether remote work is possible, as I did. It only cost the time to check a professor’s page, see what they were looking for, and reach out.</p>
        <p data-lit>Ultimately, I’m grateful I sent these emails because I got to immerse myself in academia in a way my school had never offered. It can be truly astonishing to see the difference between what we learn in school and what others are actually doing in real life, but it’s totally worth it.</p>
        <div className={styles.cta} data-reveal>
          <p>Ready to write yours? Find a researcher near you, then write the email in your own words, with a guide beside you.</p>
          <Link href="/researchers" className={styles.go}>Find a researcher near you</Link>
        </div>
      </section>
    </>
  );
}
