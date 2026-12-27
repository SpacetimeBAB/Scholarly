// The Terms of Service: the rules for using Scholarly.
import Link from 'next/link';
import { BUILT, OPERATOR } from '../../../features/legal/facts';
import LegalPage, { Email, Fact, type Section } from '../../../features/legal/LegalPage';

export const metadata = { title: 'Terms of Service · Scholarly' };

const SECTIONS: Section[] = [
  {
    id: 'agreement',
    title: 'The agreement',
    body: <p>These terms are an agreement between you and <Fact value={OPERATOR.name} missing="operator's full name" />, who runs Scholarly, together with <Fact value={OPERATOR.guardian} missing="parent or guardian's full name" /> as parent or guardian. In these terms, “we” means Scholarly and the two of them. By using Scholarly you agree to them and to the <Link href="/privacy">Privacy Policy</Link>. If you don’t agree, please don’t use it.</p>,
  },
  {
    id: 'who-can-use',
    title: 'Who can use Scholarly',
    body: (
      <>
        <p>You must be at least 13. If you’re under 18, you need a parent or guardian’s permission, and they should read these terms too.</p>
        <p>If you make an account, give accurate information, keep your password to yourself and tell us if someone else gets in. One account is for one person.</p>
      </>
    ),
  },
  {
    id: 'service',
    title: 'What Scholarly does',
    body: (
      <>
        <p>Scholarly helps you find researchers and research projects, read papers, write a profile paper and draft messages to researchers. It’s free.</p>
        <p>It does not promise a mentor, an internship, a reply or a place on a project. Researchers listed here haven’t signed up, agreed to take students or endorsed Scholarly, unless we say so on their profile.</p>
      </>
    ),
  },
  {
    id: 'safety',
    title: 'Staying safe when you reach out',
    body: (
      <>
        <p>We don’t check the identity or background of anyone you contact. If you’re under 18:</p>
        <ul>
          <li>Tell a parent, guardian or teacher before you contact a researcher.</li>
          <li>Have one of them join any first call or meeting, and never meet someone alone in private.</li>
          <li>Don’t send your home address, passwords, payment details or ID documents.</li>
          <li>Stop and tell an adult if anyone asks you to keep the conversation secret or makes you uncomfortable. Then tell us at <Email />.</li>
        </ul>
      </>
    ),
  },
  {
    id: 'rules',
    title: 'Rules',
    body: (
      <ul>
        <li>Be honest. Don’t pretend to be someone else or claim work you didn’t do.</li>
        <li>Don’t send spam, mass messages or anything harassing, hateful, sexual, threatening or illegal.</li>
        <li>Don’t post other people’s private information, or pictures and writing you don’t have the right to use.</li>
        <li>Don’t scrape the site, get around its limits, attack it or try to reach other people’s accounts.</li>
      </ul>
    ),
  },
  {
    id: 'your-work',
    title: 'Your work',
    body: (
      <>
        <p>What you write and upload stays yours. You let us store it, copy it and show it only as needed to run Scholarly for you, including showing your profile paper to anyone who has a share link you turned on.</p>
        <p>We may turn off a share link or remove content that breaks these terms or the law.</p>
        {BUILT.gmailSend && <p>Emails you send through your Gmail are yours: you choose the recipient and you’re responsible for what you send.</p>}
      </>
    ),
  },
  {
    id: 'research',
    title: 'Research information and papers',
    body: (
      <>
        <p>Information about researchers, projects and papers comes from outside sources such as OpenAlex, NSF, NIH and paper archives. It can be incomplete, out of date or wrong, and a match is only a suggestion. Check important details yourself.</p>
        <p>Papers belong to their authors and publishers. Follow each paper’s license when you use or share it. If you believe something on Scholarly breaks your copyright or gets you wrong, email <Email /> and we’ll look into it.</p>
      </>
    ),
  },
  {
    id: 'ending',
    title: 'Ending your use',
    body: (
      <>
        <p>You can stop using Scholarly at any time. {BUILT.accountDeletion ? 'You can delete your account at the bottom of your Profile page.' : <>To delete your account, email <Email />.</>}</p>
        <p>We may limit or close an account that breaks these terms or puts others at risk. We may also change or shut down parts of Scholarly. Save your own copy of anything you can’t afford to lose.</p>
      </>
    ),
  },
  {
    id: 'liability',
    title: 'No warranties and limits on liability',
    body: (
      <>
        <p>Scholarly is provided “as is” and “as available”. As far as the law allows, we make no warranties, including that it will always work, be error free or be right for a particular purpose.</p>
        <p>As far as the law allows, we aren’t responsible for indirect or unexpected losses, or for what researchers, other users or outside services do. Our total responsibility for any claim about Scholarly is limited to US $50. Nothing here removes rights or protections the law doesn’t let you give up.</p>
      </>
    ),
  },
  {
    id: 'other',
    title: 'Law, changes and contact',
    body: (
      <>
        <p>The laws of <Fact value={OPERATOR.state} missing="state" />, United States, apply to these terms.</p>
        <p>We may update these terms. We’ll change the date at the top and tell you about important changes. If you keep using Scholarly after that, you accept the new terms.</p>
        <p>Contact us at <Email />.</p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary={<p>The short version: be 13 or older, be honest and kind, stay safe when you contact people, and check what you find. Your work stays yours.</p>}
      sections={SECTIONS}
    />
  );
}
