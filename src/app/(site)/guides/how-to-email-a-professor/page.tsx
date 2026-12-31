// Guide page: how to email a professor about research. Public, no account needed.
import { publicPageMeta } from '../../../../lib/seo/site';
import EmailGuide, { EMAIL_GUIDE_REFERENCES } from '../../../../features/guides/EmailGuide';
import GuideShell from '../../../../features/guides/GuideShell';
import { GUIDES, guidePath } from '../../../../features/guides/guides';

const guide = GUIDES.find((g) => g.slug === 'how-to-email-a-professor')!;

export const metadata = publicPageMeta({ title: guide.title, description: guide.answer, path: guidePath(guide.slug) });

export default function Page() {
  return <GuideShell guide={guide} references={EMAIL_GUIDE_REFERENCES}><EmailGuide /></GuideShell>;
}
