import { test, expect } from '@playwright/test';
import { arxivLink, mapWork, reconstructAbstract, validatePaperLink } from '../src/lib/papers/mapper';

test.describe('paper mapper', () => {
  test('maps safe links and abstracts', () => {
    expect(arxivLink({ locations: [{ landing_page_url: 'https://arxiv.org/abs/1' }] })).toBe('https://arxiv.org/abs/1');
    expect(arxivLink({ locations: [], doi: 'https://arxiv.org/abs/1' })).toBe('https://arxiv.org/abs/1');
    expect(arxivLink({ locations: [{ landing_page_url: 'javascript:alert(1)' }] })).toBeUndefined();
    expect(arxivLink({ locations: [{ landing_page_url: 'http://evil.com/arxiv.org/abs/1' }] })).toBeUndefined();
    expect(arxivLink({ locations: [{ landing_page_url: 'https://arxiv.org.evil.com/abs/1' }] })).toBeUndefined();
    const abstract = reconstructAbstract({ '<b>Hello</b>': [0], world: [1], ['x'.repeat(1300)]: [2] });
    expect(abstract).not.toContain('<b>');
    expect(abstract.length).toBeLessThanOrEqual(1200);
    expect(mapWork({ id: 'W1', display_name: 'Paper', abstract_inverted_index: { Hello: [0] } }).abstract).toBe('Hello');
    expect(validatePaperLink('javascript:alert(1)')).toBe(false);
  });

  test('deduplicates arXiv and published links', () => {
    expect(mapWork({ id: 'W1', locations: [{ landing_page_url: 'https://arxiv.org/abs/1', pdf_url: 'https://arxiv.org/pdf/1' }] }).links)
      .toEqual({ arxiv: 'https://arxiv.org/abs/1' });
    expect(mapWork({ id: 'W2', locations: [{ landing_page_url: 'https://publisher.example/paper', pdf_url: 'https://arxiv.org/pdf/2', doi: 'https://arxiv.org/abs/2' }] }).links)
      .toEqual({ publisher: 'https://publisher.example/paper', arxiv: 'https://arxiv.org/abs/2' });
    expect(mapWork({ id: 'W3', locations: [{ landing_page_url: 'https://publisher.example/paper', pdf_url: 'https://pmc.ncbi.nlm.nih.gov/articles/3/pdf' }] }).links)
      .toEqual({ publisher: 'https://publisher.example/paper', pdf: 'https://pmc.ncbi.nlm.nih.gov/articles/3/pdf' });
    expect(mapWork({ id: 'W4', locations: [{ pdf_url: 'https://arxiv.org/pdf/4' }] }).links)
      .toEqual({ arxiv: 'https://arxiv.org/pdf/4' });
    expect(mapWork({ id: 'W5', doi: 'https://doi.org/10.48550/arxiv.1234' }).links)
      .toEqual({});
  });
});

test('papers search acceptance', async ({ page }) => {
  const openAlex: string[] = [];
  page.on('request', (request) => { if (request.url().includes('api.openalex.org')) openAlex.push(request.url()); });
  await page.goto('/dashboard/papers?q=early%20dark%20energy%20hubble%20tension');
  await expect(page.getByTestId('paper-result').first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('paper-result')).toHaveCount(5);
  const abstracts = await page.getByTestId('paper-abstract').count();
  const readMore = page.getByRole('button', { name: 'Read more' }).first();
  if (await readMore.count()) {
    await readMore.click();
    await expect(page.getByRole('button', { name: 'Read less' }).first()).toHaveAttribute('aria-expanded', 'true');
  }
  const initialCalls = openAlex.length;
  await page.getByRole('button', { name: 'Show 5 more' }).click();
  await expect(page.getByTestId('paper-result')).toHaveCount(10);
  expect(openAlex.length).toBe(initialCalls);
  const links = await page.locator('.paperResults a').evaluateAll((anchors) => anchors.map((anchor) => ({ href: (anchor as HTMLAnchorElement).href, target: anchor.getAttribute('target'), rel: anchor.getAttribute('rel') })));
  expect(links.every((link) => link.href.startsWith('https://') && link.target === '_blank' && link.rel === 'noopener noreferrer')).toBe(true);
  console.log(JSON.stringify({ resultCount: 5, abstracts, openAlexCalls: openAlex.length }));
});

test('saved papers enrich once and keep legacy fallbacks', async ({ page }) => {
  let enrichCalls = 0;
  await page.route('**/rest/v1/saved_papers**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify([
      { id: 'saved-1', openalex_id: 'https://openalex.org/W1', title: 'Legacy title', url: 'https://legacy.example/paper', authors: 'Legacy author', publication_year: 2020, venue: 'Legacy venue', links: null },
      { id: 'saved-2', openalex_id: 'not-a-work-id', title: 'Stored fallback', url: 'https://stored.example/paper', authors: null, publication_year: null, venue: null, links: { publisher: 'https://stored.example/paper' } },
    ]),
  }));
  await page.route('**/api/saved-papers/enrich', async (route) => {
    enrichCalls += 1;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ papers: [{ id: 'W1', title: 'Enriched title', year: 2024, authors: 'Enriched author', abstract: 'An enriched abstract.', links: { publisher: 'https://publisher.example/paper', arxiv: 'https://arxiv.org/abs/1' }, citedBy: 1 }] }),
    });
  });
  await page.goto('/dashboard/papers?view=saved');
  await expect(page.getByText('Enriched title')).toBeVisible();
  await expect(page.getByText('An enriched abstract.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'arXiv' })).toBeVisible();
  await expect(page.getByText('Stored fallback')).toBeVisible();
  expect(enrichCalls).toBe(1);
  const destinations = await page.locator('[data-testid="paper-result"] a').evaluateAll((anchors) => anchors.map((anchor) => new URL((anchor as HTMLAnchorElement).href).hostname));
  expect(destinations.length).toBe(new Set(destinations).size);
  await page.getByTestId('saved-view').getByRole('link', { name: 'Search papers' }).click();
  await expect(page.getByRole('heading', { name: 'Search papers' })).toBeVisible();
  await page.getByRole('link', { name: 'Saved papers' }).click();
  await expect(page.getByText('Enriched title')).toBeVisible();
  expect(enrichCalls).toBe(1);
});
