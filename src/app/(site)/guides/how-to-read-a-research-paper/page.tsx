// Guide page: how to read a research paper for the first time. Public, no account needed.
import { publicPageMeta } from '../../../../lib/seo/site';
import ReadGuide, { READ_GUIDE_REFERENCES } from '../../../../features/guides/ReadGuide';
import GuideShell from '../../../../features/guides/GuideShell';
import { GUIDES, guidePath } from '../../../../features/guides/guides';

const guide = GUIDES.find((g) => g.slug === 'how-to-read-a-research-paper')!;

export const metadata = publicPageMeta({ title: guide.title, description: guide.answer, path: guidePath(guide.slug) });

export default function Page() {
  return <GuideShell guide={guide} references={READ_GUIDE_REFERENCES}><ReadGuide /></GuideShell>;
}
