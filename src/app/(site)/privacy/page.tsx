// The Privacy Policy. Every statement here describes what the code does today: update it when the data handling changes.
import { BUILT } from '../../../features/legal/facts';
import { publicPageMeta } from '../../../lib/seo/site';
import { aiEnabled } from '../../../lib/ai/claude';
import { PUBLIC_PROFILE } from '../../../lib/seo/public-profile';
import LegalPage, { Email, Operator, type Section } from '../../../features/legal/LegalPage';

export const metadata = publicPageMeta({ title: 'Privacy Policy', description: 'What information Scholarly collects from students and researchers, how it is used, and how to delete it.', path: '/privacy' });

// The AI wording follows whether AI is switched on where the site is built
const AI = aiEnabled();

const SECTIONS: Section[] = [
  {
    id: 'who',
    title: 'Who we are',
    body: (
      <>
        <p>Scholarly is run by <Operator />. It helps students and independent researchers find researchers and read research. In this policy, “we” means Scholarly and the person named here, who is responsible for your information.</p>
        <p>This policy is a notice about what we do with information. Questions or requests go to <Email />.</p>
      </>
    ),
  },
  {
    id: 'age',
    title: 'Age and parents',
    body: (
      <>
        <p>Scholarly is for people 13 and older. If you’re under 13, please don’t use it or send us any information. If you’re under 18, you need a parent or guardian’s permission to use Scholarly, and please read this with them.</p>
        {BUILT.ageCheck && <p>To make an account, we ask for your birth month and year to check that you’re 13 or older. We save only that you passed, not the date. If the answer is under 13, we don’t keep the account, and a cookie stops that browser from trying again for 24 hours.</p>}
        {BUILT.agreeStep && <p>At sign-up you tick a box to agree to the Terms and, if you’re under 18, to say that a parent or guardian says you can use Scholarly. We save that you ticked it and when. We don’t contact your parent or check their permission.</p>}
        {AI && <p>We follow the child-privacy laws that apply to us.</p>}
        <p>If you think a child under 13 has given us information, email <Email /> and we’ll delete it. A parent or guardian can also email us about their child’s information. We may need to check who is asking first.</p>
      </>
    ),
  },
  {
    id: 'what',
    title: 'What we collect',
    body: (
      <>
        <p>You can browse researchers and papers, and write an email draft, without an account. You need an account to have a researcher’s address filled in, or to copy or send the draft. While you’re signed out, your choices and work are kept in your browser, but your searches still reach our servers and some of the services listed below.</p>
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
          <li>Drafts of emails to researchers (subject and message), your notes on papers, including passages you add to them, and the passages you highlight. A researcher’s email address isn’t saved as part of a draft, but anything you type into the subject or message is.</li>
          <li>What you send us if you email us.</li>
          <li>If you tell us you sent an email to a researcher, or send it from Scholarly, a list entry with their name and university, the dates, where it stands, what you wrote and your follow-up. It has no email address.</li>
          <li>If you turn on follow-up reminder emails: whether they’re on (kept if you turn them off), and which researchers we’ve already reminded you about. Turn them off in “Your emails” on your Dashboard or with the link in any reminder.</li>
        </ul>
        <h3>What you do</h3>
        <ul>
          <li>Which papers you’ve read, so we can recommend others.</li>
          <li>A record of actions such as searching, opening a researcher’s profile, reading a paper, copying or opening an email draft or publishing your paper, with the date and research area. It tracks your progress on the home page. While you’re signed out it stays in your browser.</li>
                  {BUILT.searchLimits && <li>How many paper searches your account (or, if you are not logged in, your network) used each day, kept as scrambled codes (not your account or IP address) for 2 days, plus a total for everyone. This keeps one person from using up everyone’s daily allowance.</li>}
        </ul>
        <h3>Your location, only if you choose to give it</h3>
        {BUILT.safetyFixes
          ? <p>“Use my location” turns your coordinates into an area about 3 miles wide in your browser, before anything is sent. A ZIP code or city you type goes to our server, which matches it against its own list of places. With your account we keep the area, its place name and when you agreed. Words typed into paper and name searches can appear for a limited time in our host’s request logs. “Change” lets you pick another place or remove the saved one.</p>
          : <p>“Use my location” sends your browser’s exact coordinates to our server, which turns them into an area about 3 miles wide. A ZIP code or city you type also goes to our server, which matches it against its own list of places. With your account we keep the area, its place name and when you agreed, not the exact coordinates or ZIP code. Words typed into search boxes, including a ZIP code or city, can appear for a limited time in our host’s request logs. “Change” lets you pick another place or remove the saved one.</p>}
        <h3>Technical information</h3>
        <p>Like any website, our servers receive your IP address, browser type and the pages and searches you request.</p>
        {BUILT.guideClicks && <p>On our free guides, we count how many times each button that leads into Scholarly is clicked, per guide and per day. The count itself holds no account, IP address or device, so it doesn’t show who clicked.</p>}
      </>
    ),
  },
  {
    id: 'use',
    title: 'How we use it',
    body: (
      <ul>
        <li>To sign you in, keep your work the same on your devices and show your progress.</li>
        <li>To show researchers, research projects and papers that match your areas and location.</li>
        <li>To send account emails, such as confirming your address or resetting your password, and to answer you.</li>
        <li>To keep the site and the people using it safe, limit misuse, fix problems and meet legal duties.</li>
      </ul>
    ),
  },
  {
    id: 'where',
    title: 'Where it is kept and who can see it',
    body: (
      <>
        <p><strong>In your browser.</strong> Your choices, drafts, notes, profile paper and reading history are stored in this browser, even when you have an account. {BUILT.safetyFixes ? 'Signing out removes your account’s copy of your areas, note, drafts, paper, place and reading history once it has been saved to your account. Older versions of drafts, notes and papers that a newer one replaced are removed too. Work that isn’t saved yet and your progress stay' : 'Signing out does not erase them'}, and what you did while signed out can be added to the next account that signs in on this browser. On a shared computer, clear this site’s data and your browsing history when you’re done.</p>
        <p><strong>On our servers, if you’re signed in.</strong> A copy is saved to your account in a database run by Supabase, in the United States. Other users can’t read your saved work, apart from a paper you choose to share. The people who run and help build Scholarly can access the database, including drafts and unshared papers, to run, fix and protect the site. We may look at what you’ve saved or shared when it’s reported, when we’re looking into abuse or a safety problem, or when the law requires it.</p>
        <p>No website can promise perfect security. If something goes wrong with your information, we’ll tell you as the law requires.</p>
      </>
    ),
  },
  {
    id: 'sharing',
    title: 'Sharing your profile paper',
    body: (
      <>
        <p>Other users can’t see your profile paper until you create a share link. Then <strong>anyone with the link can read it</strong>, including your name, schools and pictures. We ask search engines not to list these pages{PUBLIC_PROFILE.indexed ? ', with one exception: the founder of Scholarly chose to make his own profile paper public, and search engines may list it' : ''}, but we can’t control what people do with what they’ve read.</p>
        <p>You can also pick a personal link like <code>/@YourName</code>. These can be guessed, so don’t use your birthday or anything private. Turning sharing off deletes the shared copy from our server. {BUILT.hashedHandles
          ? 'A name you stop using, including when you delete your account, is kept only as a scrambled code made from it, so it isn’t given to someone else.'
          : 'A name you’ve used, which may include your real name, stays on our list of used names, even if you change it or delete your account, so it isn’t given to someone else.'}</p>
        {BUILT.safetyFixes
          ? <p>We try to block sharing when the text holds an email address, phone number, social media name or street address. That check can miss things and can’t see inside pictures, so read your paper over before you share it. Shared pages say a student wrote them, that we haven’t checked them, and how to report them.</p>
          : <p>We try to block sharing when the text holds an email address or phone number. That check misses other things, such as social media names, street addresses and anything inside pictures, so read your paper over before you share it.</p>}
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
          <li><strong>Vercel</strong> (hosting): every request you make to the site, including your IP address.{BUILT.backups && ' It also stores our nightly backups.'}</li>
          <li><strong>OpenAlex</strong> (research data): our server sends it your research areas, search words and questions, researcher names you search for, IDs of papers you’ve read, and profile keywords used for recommendations. We don’t send your name, email or account.</li>
          <li><strong>NSF and NIH</strong> (public grant databases): our server sends a research area and a US state. When you’re signed in and open an email draft, it may also send NSF that researcher’s name, to find their public work address.</li>
          <li><strong>MapTiler</strong> (maps): when you open the map, your browser contacts it directly, so it receives your IP address and the map area you view.</li>
          <li><strong>Google</strong>: if you choose to sign in with Google{BUILT.gmailSend ? ', open a draft in Gmail or send an email through Gmail' : ' or open a draft in Gmail'}. Our mailbox is also Gmail, so it holds what you email us.</li>
          {BUILT.resend && <li><strong>Resend</strong> (email delivery): your email address and the account email being sent to you, such as a confirmation or password reset. If you turn on follow-up reminders, also the reminder, which names the researchers and universities you wrote to and when.</li>}
          <li><strong>Cloudflare</strong> (our domain name and email forwarding{BUILT.botCheck && ', and a security check when you sign up, log in or reset a password'}): it forwards email you send to <Email />, so it receives your address and message.{BUILT.botCheck && ' The check runs in your browser and sends Cloudflare your IP address and details about your browser to tell people from bots; Cloudflare’s own policy applies.'}</li>
          <li><strong>Anthropic</strong> (AI tools we use to build and fix the site): these tools can be given access to the database, so they may process information held there.{AI && ' It also provides the AI explanations, described under “AI features”.'}</li>
        </ul>
        <p>Paper files that open inside Scholarly are fetched by our server, which may keep a copy for up to a day, so the paper’s website usually sees our server rather than you. If you follow a link to another site, that site’s own policy applies.</p>
        <p>Typed questions are not saved to your account. Answers are held in our server’s memory for up to a day so the same question isn’t searched twice.</p>
        <p>We may also share information if the law requires it, or to protect someone’s safety. If Scholarly moves to a company or a new owner, your information may move with it, still under this policy, and we’ll tell you first.</p>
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
        <p>Scholarly doesn’t send email to researchers for you. You send your draft yourself, for example by copying it into your own mail app.</p>
        <p>If you use “Open in Gmail”, a new Gmail tab opens with the address in the To box, the subject and the message. They go from your browser to Google inside the link, which can stay in your browser history, and you press Send there. We don’t ask Google for any permission or read anything from your Gmail.</p>
      </>
    ),
  },
  {
    id: 'ai',
    title: 'AI features',
    body: AI ? (
      <>
        <p>Scholarly can summarize a paper and explain it, using Claude, an AI made by Anthropic. It isn’t a person, and it can be wrong. You need an account to use it.</p>
        <p><strong>What is sent.</strong> When you ask, our server sends Anthropic the paper’s text, any passage you highlighted, your question, up to 5 earlier questions and answers about that paper, and a scrambled code for your account. We don’t send your name or email, so please don’t type personal details into a question.</p>
        <p><strong>What Anthropic keeps.</strong> Anthropic keeps what it receives under its own terms. It says it usually deletes it within 30 days, and may keep it for up to 2 years (and its safety scores for up to 7) if it is flagged for breaking its rules, or longer if the law requires. See <a href="https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data" target="_blank" rel="noopener noreferrer">how long Anthropic keeps data</a>.</p>
        <p><strong>What we keep.</strong> We don’t save your questions or the answers. We save how many AI answers your account used each day, for 30 days or until you delete your account, and a total for everyone with no account attached. Paper summaries are saved without your name and shown to other students. Our server logs record how much text the AI handled and when a help or off-topic message was shown, without your account.</p>
        <p><strong>What your actions save.</strong> A short term you highlight and have explained is saved with your work, and is used for recommendations, so it can be sent to OpenAlex. Anything you add to your notes is saved with them.</p>
        <p><strong>If you seem to be in trouble.</strong> If what you type says you’re in danger or thinking of hurting yourself or someone else, you’ll see where to get help instead of an answer. Nobody is alerted, and we don’t keep what you typed.</p>
        <p><strong>Reporting an answer.</strong> “Report this answer” opens an email to <Email /> with the question and answer filled in. We receive it only if you send it.</p>
        <p><strong>Your own Anthropic key.</strong> If you add one, it is kept in this browser only. Your requests then go straight from your browser to Anthropic, not through our server, under your own agreement with Anthropic.</p>
      </>
    ) : <p>No AI features are switched on in Scholarly today. Before we turn one on, we’ll update this policy to say what it receives and who provides it.</p>,
  },
  {
    id: 'cookies',
    title: 'Cookies and browser storage',
    body: (
      <>
        <p><strong>Cookies.</strong> We use cookies to sign you in and keep you signed in{BUILT.ageCheck && ', and, after an under-13 answer to the age question, one that lasts 24 hours'}. We don’t use advertising or analytics cookies.</p>
        <p><strong>Browser storage.</strong> The site also saves your choices, work and progress in your browser’s local storage. It’s what lets you use Scholarly without an account.</p>
        <p>You can block or clear both in your browser’s settings. Without cookies you can’t stay signed in, and clearing storage erases anything not saved to an account. We don’t track you across other websites, so there is nothing for a “Do Not Track” signal to change.</p>
      </>
    ),
  },
  {
    id: 'keeping',
    title: 'How long we keep it',
    body: (
      <ul>
        <li>Your account, saved work and activity record: until you delete them or your account.</li>
        {AI && <li>The daily count of your AI answers: 30 days, or until you delete your account.</li>}
        <li>Emails you send us: as long as we need them to answer and to keep a record of safety or legal matters.</li>
        {BUILT.backups && <li>Our nightly backup of accounts and saved work, encrypted and without passwords: 7 days. Deleted information stays in it until that copy is removed.</li>}
        <li>Logs and backups held by the services above: for a limited time under their own settings, so deleted information can remain there for a while.</li>
        <li>Personal link names that have been used: kept, as described above.</li>
        <li>Copies in your browser: until {BUILT.safetyFixes && 'sign-out removes them or '}you clear them.</li>
        <li>If Scholarly closes, we’ll try to tell account holders first so you can save your work, then delete account information.</li>
      </ul>
    ),
  },
  {
    id: 'choices',
    title: 'Your choices and rights',
    body: (
      <>
        <ul>
          <li>Use Scholarly without an account, and never share your location.</li>
          <li>Edit or delete your profile paper, note and drafts, and turn a share link off at any time.</li>
          {BUILT.accountDeletion
            ? <li>Delete your account and the information saved to it with “Delete account” at the bottom of your Profile page. For safety, you need to have signed in within the last 10 minutes. It happens at once and also removes that account’s copy from the browser you’re using.</li>
            : <li>To delete your account and the information saved to it, email <Email /> from your account’s address.</li>}
          <li>Ask for a copy of your information, or ask us to correct or delete it, by emailing <Email />.</li>
        </ul>
        <p>We’ll reply as soon as we can, and within the time the law requires.</p>
        <h3>If you’re under 18</h3>
        <p>You can remove anything you’ve shared, for example by turning off your share link or deleting your paper, or you can ask us to remove it. Removing it can’t reach copies other people have already saved, downloaded or posted elsewhere.</p>
      </>
    ),
  },
  {
    id: 'europe',
    title: 'If you are in Europe or the UK',
    body: (
      <>
        <p>We use your information on these legal grounds: to provide what you ask for (your account{AI ? ', saved work and AI explanations' : ' and saved work'}); with your consent (your location, which you can withdraw by removing the saved place); for our legitimate interests (keeping the site safe and working, and showing public research information); and to meet legal duties.</p>
        <p>You can ask to see, correct, delete or get a copy of your information, ask us to limit how we use it, or object. You can also complain to your data protection authority. You don’t have to give us anything, but an account needs an email address.</p>
        <p>We don’t make automated decisions that have legal or similarly important effects on you. Our recommendations are only suggestions.</p>
      </>
    ),
  },
  {
    id: 'researchers',
    title: 'If you are a researcher',
    body: (
      <>
        <p>Scholarly shows researchers’ names, institutions, publications and grants taken from public sources: OpenAlex, NSF, NIH and sites that host open-access papers. We don’t publish a list of email addresses or add phone numbers. When a signed-in user opens an email draft to you, we may fill in your public work address, taken from an NSF grant record or from the affiliation line of your own paper. We look it up at that moment and don’t save it. Public text such as a grant summary may also contain contact details.</p>
        <p>If something about you is wrong, or you don’t want to appear, email <Email /> and ask us to correct or remove it. Records can also be corrected at the source.</p>
        {BUILT.safetyFixes && <p>If you ask to be removed, we hide you from researcher lists, name search, profiles and project links, and we don’t fill in your address. Your name can still appear in a paper’s list of authors.</p>}
      </>
    ),
  },
  {
    id: 'changes',
    title: 'Changes and where information goes',
    body: (
      <>
        <p>If we change this policy, we’ll update the date at the top. If a change affects how we use your information in an important way, we’ll tell you on the site or by email before it takes effect.</p>
        <p>Scholarly is run from the United States. Your information is processed there, and the services above may process it in other countries, where privacy laws can differ from yours.</p>
      </>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      summary={<p>The short version: we keep what you need to use Scholarly, we don’t sell it or show ads, we save only a rough location, and other users see your profile paper only if you share it.</p>}
      sections={SECTIONS}
    />
  );
}
