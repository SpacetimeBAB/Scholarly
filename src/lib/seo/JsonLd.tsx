// Describes Scholarly to search engines in their own format (schema.org). Only facts that are true and visible on the site.
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from './site';

const GRAPH = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/images/favi/android-chrome-512x512.png`,
      email: 'help@bescholarly.org',
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: 'en',
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
  ],
};

export default function JsonLd() {
  // "<" is escaped so the data can never close the script tag early
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(GRAPH).replace(/</g, '\\u003c') }} />;
}
