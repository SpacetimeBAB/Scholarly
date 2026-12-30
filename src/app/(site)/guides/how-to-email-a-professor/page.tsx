// Guide page: how to email a professor about research. Public, no account needed.
import { publicPageMeta } from '../../../../lib/seo/site';
import EmailGuide, { EMAIL_GUIDE_CONTENTS, EMAIL_GUIDE_SOURCES } from '../../../../features/guides/EmailGuide';
import GuideShell from '../../../../features/guides/GuideShell';
import { GUIDES, guidePath } from '../../../../features/guides/guides';

const guide = GUIDES.find((g) => g.slug === 'how-to-email-a-professor')!;

export const metadata = publicPageMeta({ title: guide.title, description: guide.answer, path: guidePath(guide.slug) });

export default function Page() {
  return <GuideShell guide={guide} contents={EMAIL_GUIDE_CONTENTS} sources={EMAIL_GUIDE_SOURCES}><EmailGuide /></GuideShell>;
}
