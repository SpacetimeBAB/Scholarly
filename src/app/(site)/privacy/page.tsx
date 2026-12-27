// The Privacy Policy. Every statement here describes what the code does today: update it when the data handling changes.
import { BUILT } from '../../../features/legal/facts';
import LegalPage, { Email, Operator, type Section } from '../../../features/legal/LegalPage';

export const metadata = { title: 'Privacy Policy · Scholarly' };

const SECTIONS: Section[] = [
  {
    id: 'who',
    title: 'Who we are',
    body: (
      <>
        <p>Scholarly is run by <Operator />. It helps students and independent researchers find researchers and read research. In this policy, “we” means Scholarly and the people named here.</p>
        <p>Questions or requests about your information go to <Email />.</p>
      </>
    ),
  },
  {
    id: 'age',
    title: 'Age',
    body: (
      <>
        <p>Scholarly is for people 13 and older. If you’re under 13, please don’t use it or send us any information. If you’re under 18, read this with a parent or guardian.</p>
        {BUILT.ageCheck && <p>To make an account, we ask for your birth month and year to check that you’re 13 or older. We save only that you passed, not the date. If the answer is under 13, we don’t keep the account, and a cookie stops that browser from trying again for 24 hours.</p>}
        <p>If you think a child under 13 has given us information, email <Email /> and we’ll delete it.</p>
      </>
    ),
  },
  {
    id: 'what',
    title: 'What we collect',
    body: (
      <>
        <p>You can browse researchers and papers without an account. What you choose while signed out stays in your browser, apart from what a search needs (see “Who else receives information”).</p>
        <h3>Your account</h3>
        <ul>
          <li>Your email address and a password. The password is stored scrambled, so we can’t read it.</li>
          <li>If you sign in with Google: your name, email address and profile picture from Google.</li>
          <li>Records of sign-ins, which can include your IP address and browser type.</li>
        </ul>
        <h3>What you write and pick</h3>
        <ul>
          <li>Your research areas and the optional note about what interests you.</li>
          <li>Your profile paper: name, schools, goal, abstract, keywords, skills, projects, classes and reading, and any pictures you add.</li>
          <li>Drafts of emails to researchers (the subject and message, never their email address) and your notes on papers.</li>
          <li>Phrases you highlight in a paper to ask about, if explanations are available.</li>
        </ul>
        <h3>What you do</h3>
        <ul>
          <li>Which papers you’ve read, so we can recommend others.</li>
          <li>A record of actions such as searching, opening a researcher’s profile, copying or opening an email draft or publishing your paper, with the date and research area. It reveals words on the home page.</li>
        </ul>
        <h3>Your rough location, only if you choose to give it</h3>
        <p>You can share your location or type a ZIP code or city. We turn it into an area about 3 miles wide and keep that area, its place name and when you agreed. We never save your exact coordinates or ZIP code with your account. What you type into the place search can appear for a short time in our host’s request logs. “Change” lets you pick another place or remove the saved one.</p>
        <h3>Technical information</h3>
        <p>Like any website, our servers receive your IP address, browser type and the pages and searches you request. We use this to run the site, fix problems and limit abuse.</p>
      </>
    ),
  },
  {
    id: 'use',
    title: 'How we use it',
    body: (
      <ul>
        <li>To sign you in and keep your work the same on your devices.</li>
        <li>To show researchers, research projects and papers that match your areas and rough location.</li>
        <li>To send account emails, such as confirming your address or resetting your password.</li>
        <li>To keep the site safe, limit misuse and fix problems.</li>
      </ul>
    ),
  },
  {
    id: 'where',
    title: 'Where it is kept',
    body: (
      <>
        <p><strong>In your browser.</strong> Your choices, drafts, notes, profile paper and reading history are stored in this browser, even when you have an account. Signing out does not erase them. On a shared computer, clear this site’s data in your browser’s settings when you’re done.</p>
        <p><strong>On our servers, if you’re signed in.</strong> A copy is saved to your account in a database run by Supabase, in the United States. The database is set up so that each account can read only its own saved work, apart from a paper you choose to share. The person who runs Scholarly has access to the database in order to run and fix the site.</p>
        <p>No website can promise perfect security. If something goes wrong with your information, we’ll tell you as the law requires.</p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Sharing your profile paper',
    body: (
      <>
        <p>Your profile paper is private until you create a share link. Then <strong>anyone with the link can read it</strong>, including your name, schools and pictures. We ask search engines not to list these pages, but we can’t control what people do with what they’ve read.</p>
        <p>You can also pick a personal link like <code>/@YourName</code>. These can be guessed, so don’t use your birthday or anything private. Turning sharing off deletes the shared copy from our server. A name you’ve used stays reserved, even if you change it or delete your account, so an old link can never show someone else.</p>
        <p>We block sharing when the paper’s text holds what looks like an email address or phone number. Check your pictures yourself.</p>
      </>
    ),
  },
  {
    id: 'others',
    title: 'Who else receives information',
    body: (
      <>
        <p>We don’t sell your information, show ads or use it for advertising. These services help run Scholarly:</p>
        <ul>
          <li><strong>Supabase</strong> (database and sign-in): your account and saved work.{!BUILT.resend && ' It also sends our account emails.'}</li>
          <li><strong>Vercel</strong> (hosting): every request you make to the site, including your IP address.</li>
          <li><strong>OpenAlex</strong> (research data): our server sends it your research areas, search words and questions, researcher names you search for, IDs of papers you’ve read, and profile keywords or highlighted terms used for recommendations. We don’t send your name, email or account.</li>
          <li><strong>NSF and NIH</strong> (public grant databases): our server sends a research area and a US state.</li>
          <li><strong>MapTiler</strong> (maps): when you open the map, your browser contacts it directly, so it receives your IP address and the map area you view.</li>
          <li><strong>Google</strong>: only if you choose to sign in with Google{BUILT.gmailSend ? ', open a draft in Gmail or send an email through Gmail' : ', or open a draft in Gmail'}.</li>
          {BUILT.resend && <li><strong>Resend</strong> (email delivery): your email address and the account email being sent to you, such as a confirmation or password reset.</li>}
          <li><strong>Cloudflare</strong> (our domain name and email forwarding): it forwards email you send to <Email />, so it receives your address and message.</li>
        </ul>
        <p>Paper files that open inside Scholarly are fetched by our server, so the paper’s website doesn’t see you. If you follow a link to another site, that site’s own policy applies.</p>
        <p>Typed questions are not saved to your account. Answers are held in our server’s memory for up to a day so the same question isn’t searched twice.</p>
        <p>We may also share information if the law requires it, or to protect someone’s safety.</p>
      </>
    ),
  },
  {
    id: 'email',
    title: 'Emailing researchers',
    body: BUILT.gmailSend ? (
      <>
        <p>You can send a draft from your own Gmail. We ask Google only for permission to send email as you. We can’t read your mail or contacts.</p>
        <p>The permission stays in your browser’s memory and is not saved. The recipient’s address, subject and message go from your browser straight to Google, not through our server. We don’t save the recipient’s address. Your draft is saved as described above, with a record that you drafted or sent an email to that researcher.</p>
        <p>Scholarly’s use and transfer of information received from Google APIs to any other app will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements. We don’t use it for ads or to train AI, and no person reads it.</p>
      </>
    ) : (
      <>
        <p>Scholarly doesn’t send email for you. You send your draft yourself, for example by copying it into your own mail app.</p>
        <p>If you use “Open in Gmail”, a new Gmail tab opens with the address you typed, the subject and the message. They go from your browser to Google inside the link, and you press Send there. We don’t ask Google for any permission or read anything from your Gmail.</p>
        <p>We never save the researcher’s email address. Your subject and message are saved as drafts, as described above.</p>
      </>
    ),
  },
  {
    id: 'ai',
    title: 'AI features',
    body: <p>Scholarly has no AI features switched on. Before we turn one on, we’ll update this policy to say what it receives and who provides it. Search by question finds real papers and does not write answers.</p>,
  },
  {
    id: 'cookies',
    title: 'Cookies and browser storage',
    body: (
      <>
        <p><strong>Cookies.</strong> We set cookies to sign you in and keep you signed in{BUILT.ageCheck && ', and, after an under-13 answer to the age question, one that lasts 24 hours'}. We don’t use advertising or analytics cookies, so there’s no cookie pop-up to click through.</p>
        <p><strong>Browser storage.</strong> The site also saves your choices and work in your browser’s local storage, such as your research areas, drafts, profile paper, and which home page words you’ve seen. It’s what lets you use Scholarly without an account.</p>
        <p>You can block or clear both in your browser’s settings. Without cookies you can’t stay signed in, and clearing storage erases anything not saved to an account. We don’t track you across other websites, so there is nothing for a “Do Not Track” signal to change.</p>
      </>
    ),
  },
  {
    id: 'choices',
    title: 'Your choices and deleting your information',
    body: (
      <>
        <ul>
          <li>Use Scholarly without an account, and never share your location.</li>
          <li>Edit or delete your profile paper, note and drafts, and turn a share link off at any time.</li>
          {BUILT.accountDeletion
            ? <li>Delete your account and the information saved to it with “Delete account” at the bottom of your Profile page. It happens at once and also removes that account’s copy from the browser you’re using.</li>
            : <li>To delete your account and the information saved to it, email <Email /> from your account’s address.</li>}
          <li>Ask for a copy of your information, or ask us to correct it, by emailing <Email />.</li>
        </ul>
        <p>We’ll reply within 30 days. We keep account information until you delete it or your account. Deleting doesn’t clear copies in your other browsers, or work you did while signed out. Short-term logs expire on their own, and a used personal link name stays reserved as described above.</p>
      </>
    ),
  },
  {
    id: 'researchers',
    title: 'If you are a researcher',
    body: (
      <>
        <p>Scholarly shows researchers’ names, institutions, publications and grants taken from public sources: OpenAlex, NSF and NIH. We don’t publish email addresses or phone numbers.</p>
        <p>If something about you is wrong, or you don’t want to appear, email <Email />. Records can also be corrected at the source.</p>
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    body: <p>If we change this policy, we’ll update the date at the top. If a change affects how we use your information in an important way, we’ll tell you on the site or by email first. Scholarly is run from the United States, and your information is processed there.</p>,
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary={<p>The short version: we keep what you need to use Scholarly, we don’t sell it or show ads, your location is only ever rough, and your profile paper is private unless you share it.</p>}
      sections={SECTIONS}
    />
  );
}
