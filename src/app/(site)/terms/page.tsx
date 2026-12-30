// The Terms of Service: the rules for using Scholarly.
import Link from 'next/link';
import { publicPageMeta } from '../../../lib/seo/site';
import { BUILT, OPERATOR } from '../../../features/legal/facts';
import LegalPage, { Email, Fact, Operator, type Section } from '../../../features/legal/LegalPage';

export const metadata = publicPageMeta({ title: 'Terms of Service', description: 'The rules for using Scholarly, written to be read by students.', path: '/terms' });

const SECTIONS: Section[] = [
  {
    id: 'agreement',
    title: 'The agreement',
    body: (
      <>
        <p>Scholarly is run by <Operator />. These terms are an agreement between you and them, and “we” means Scholarly and the person named here. {BUILT.agreeStep ? 'You agree to them when you tick the box at sign-up, or by using Scholarly without an account.' : 'By using Scholarly you agree to them.'} If you don’t agree, please don’t use it.</p>
        <p>Our <Link href="/privacy">Privacy Policy</Link> explains what we do with information. It is a notice, not part of this agreement.</p>
      </>
    ),
  },
  {
    id: 'who-can-use',
    title: 'Who can use Scholarly',
    body: (
      <>
        <p>You must be at least 13. If you’re under 18, you need a parent or guardian’s permission to use Scholarly, and they should read these terms too.</p>
        <p>If you make an account, give accurate information, keep your password to yourself and tell us if someone else gets in. One account is for one person.</p>
      </>
    ),
  },
  {
    id: 'service',
    title: 'What Scholarly does',
    body: (
      <>
        <p>Scholarly is a tool that helps you find researchers and research projects, read papers, write a profile paper and draft messages. Core features are free.</p>
        <p>We are not part of anything between you and a researcher or anyone else you find: messages, calls, meetings, mentorships, internships, jobs or other arrangements. We don’t employ, supervise, screen or control them, and they don’t act for us. Researchers listed here haven’t signed up, agreed to take students or endorsed Scholarly. We don’t promise a mentor, a reply or a place on a project.</p>
        <p>You decide whom to contact, what to send and whether to meet. A disagreement with someone you contact is between you and them.</p>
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
          <li>Stop and tell an adult if anyone asks you to keep the conversation secret or makes you uncomfortable.</li>
        </ul>
        <p>You can report a problem to <Email />. We are not an emergency service and may not see a message right away. If someone is in danger, call 911 or your local emergency number.</p>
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
        <li>Don’t use a name, link or paper to impersonate or embarrass anyone.</li>
        <li>Use a researcher’s email address only to write to them yourself about research. Don’t collect addresses, pass them on or add them to mailing lists.</li>
        <li>Don’t scrape the site, get around its limits, attack it or try to reach other people’s accounts.</li>
      </ul>
    ),
  },
  {
    id: 'your-work',
    title: 'Your work',
    body: (
      <>
        <p>What you write and upload stays yours. You let us store it, copy it and show it only as needed to run and protect Scholarly, including showing your profile paper to anyone who has a share link you turned on.</p>
        <p>You are responsible for what you write, upload, share and send. We don’t check it all before it’s shared, but we may review it, turn off a share link or remove content that breaks these terms or the law, or puts someone at risk.</p>
        {BUILT.gmailSend && <p>Emails you send through your Gmail are yours: you choose the recipient and you’re responsible for what you send.</p>}
      </>
    ),
  },
  {
    id: 'research',
    title: 'Research information and papers',
    body: (
      <>
        <p>Information about researchers, projects and papers comes from outside sources: OpenAlex, NSF, NIH and sites that host open-access papers. It can be incomplete, out of date, wrong or attached to the wrong person, and a match is only a suggestion. Check important details yourself.</p>
        <p>AI summaries and explanations are written by a computer, not a person. They can be wrong or leave things out, so check them against the paper before you rely on them.</p>
        <p>Papers belong to their authors and publishers. Follow each paper’s license when you use or share it.</p>
        <p>If something on Scholarly uses your work without permission, or gets you wrong, email <Email /> with what it is, where it appears, why it is yours or wrong, and how to reach you. We’ll look into it and remove or correct what we should.</p>
      </>
    ),
  },
  {
    id: 'ending',
    title: 'Ending your use',
    body: (
      <>
        <p>You can stop using Scholarly at any time. {BUILT.accountDeletion ? 'You can delete your account at the bottom of your Profile page.' : <>To delete your account, email <Email />.</>}</p>
        <p>We may limit or close an account that breaks these terms, puts others at risk or repeatedly infringes copyright. We may also change or shut down parts of Scholarly. Save your own copy of anything you can’t afford to lose.</p>
      </>
    ),
  },
  {
    id: 'liability',
    title: 'No warranties and limits on liability',
    body: (
      <>
        <p>Scholarly is provided “as is” and “as available”. As far as the law allows, we make no warranties, including that it will always work, that its information is accurate, or that anyone you find through it is who they seem or is safe to deal with.</p>
        <p>As far as the law allows, we aren’t responsible for:</p>
        <ul>
          <li>what researchers, other users or anyone else says or does, online or in person;</li>
          <li>anything that comes out of a contact, meeting or arrangement you make;</li>
          <li>mistakes in information from outside sources, or what outside services and websites do;</li>
          <li>lost work, lost opportunities, or other indirect or unexpected losses.</li>
        </ul>
        <p>As far as the law allows, our total responsibility for all claims about Scholarly is limited to US $50.</p>
        <p>If you’re 18 or older and someone makes a claim against us because you broke these terms or the law, you agree to cover our losses and reasonable legal costs from that claim.</p>
        <p>Nothing here limits responsibility the law doesn’t let us limit, or takes away protections you can’t give up, including ones you have because of your age or where you live. If part of these terms can’t be enforced, the rest still applies.</p>
      </>
    ),
  },
  {
    id: 'other',
    title: 'Law, changes and contact',
    body: (
      <>
        <p>The laws of <Fact value={OPERATOR.state} missing="state" />, United States, apply to these terms, and disputes go to the courts there, unless the law where you live gives you the right to use its own law or courts.</p>
        <p>If we update these terms, we’ll change the date at the top. We’ll tell you about important changes on the site or by email before they take effect. If you don’t accept them, stop using Scholarly; using it after they take effect means you accept them.</p>
        <p>Contact us at <Email />.</p>
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      summary={<p>The short version: be 13 or older (with a parent’s permission if you’re under 18), be honest and kind, stay safe when you contact people, and check what you find. Scholarly helps you find people but isn’t part of what happens between you. Your work stays yours.</p>}
      sections={SECTIONS}
    />
  );
}
