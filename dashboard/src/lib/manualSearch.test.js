import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractDomain,
  parseManualSearchContent,
  buildManualSearchCsv,
} from './manualSearch.js';

test('parseManualSearchContent formats Google Links JSONL records cleanly', () => {
  const jsonl = [
    JSON.stringify({
      searched_isbn: '9780143127741',
      google_url: 'https://www.google.com/search?q=9780143127741&hl=en&gl=in',
      found_links_count: 2,
      links: [
        'https://www.amazon.in/dp/0143127748?language=en_IN',
        'https://www.abebooks.com/9780143127741/plp',
      ],
      organic_links: [
        {
          title: 'The Body Keeps the Score',
          url: 'https://www.amazon.in/dp/0143127748?language=en_IN',
        },
      ],
      scraped_at: '2026-11-23T08:45:13.111Z',
    }),
    JSON.stringify({
      searched_isbn: '9789356511835',
      found_links_count: 0,
      links: [],
      error: 'Google CAPTCHA / Rate-Limit detected',
      scraped_at: '2026-11-23T08:46:00.000Z',
    }),
  ].join('\n');

  const parsed = parseManualSearchContent(jsonl);
  assert.equal(parsed.summary.totalIsbns, 2);
  assert.equal(parsed.summary.withLinks, 1);
  assert.equal(parsed.summary.errorCount, 1);
  assert.equal(parsed.summary.totalLinks, 2);
  assert.equal(parsed.entries[0].links[0].domain, 'amazon.in');
  assert.equal(parsed.entries[0].links[0].title, 'The Body Keeps the Score');
  assert.equal(parsed.entries[0].links[0].isOrganic, true);
  assert.equal(parsed.entries[0].links[1].domain, 'abebooks.com');
  assert.equal(parsed.entries[0].links[1].title, null);
  assert.equal(parsed.entries[1].status, 'Error');
  assert.deepEqual(parsed.domains.map(d => d.domain), ['abebooks.com', 'amazon.in']);
});

test('buildManualSearchCsv flattens links and escapes commas/quotes', () => {
  const { entries } = parseManualSearchContent(
    JSON.stringify({
      searched_isbn: '9780143127741',
      links: ['https://www.amazon.com/dp/0143127748?language=en_US'],
      organic_links: [
        {
          title: 'Brain, Mind, and "Body"',
          url: 'https://www.amazon.com/dp/0143127748?language=en_US',
        },
      ],
    }),
  );
  const csv = buildManualSearchCsv(entries);
  assert.match(csv, /^Row,ISBN,Status,Rank,Domain,Title,URL,Google_URL,Error,Scraped_At\n/);
  assert.match(csv, /"Brain, Mind, and ""Body"""/);
  assert.equal(extractDomain('https://www.Amazon.IN/dp/123'), 'amazon.in');
});

test('parseManualSearchContent merges blocked_links in original SERP rank order', () => {
  const { entries, vpsTags } = parseManualSearchContent(
    JSON.stringify({
      vps_tag: 'VPS-6',
      searched_isbn: '9780143127741',
      links: [
        'https://www.amazon.in/dp/0143127748?language=en_IN',
        'https://www.abebooks.com/9780143127741/plp',
      ],
      organic_links: [
        { rank: 2, title: 'Amazon Result', url: 'https://www.amazon.in/dp/0143127748?language=en_IN' },
        { rank: 3, title: 'AbeBooks Result', url: 'https://www.abebooks.com/9780143127741/plp' },
      ],
      blocked_links: [
        { rank: 1, domain: 'booksrun.com', title: 'BooksRun Result', url: 'https://booksrun.com' },
      ],
    }),
  );
  assert.deepEqual(vpsTags, ['VPS-6']);
  assert.equal(entries[0].vpsTag, 'VPS-6');
  assert.deepEqual(
    entries[0].links.map(l => ({ domain: l.domain, fromBlockedList: l.fromBlockedList })),
    [
      { domain: 'booksrun.com', fromBlockedList: true },
      { domain: 'amazon.in', fromBlockedList: false },
      { domain: 'abebooks.com', fromBlockedList: false },
    ],
  );
});
