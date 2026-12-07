// Usage: run `npm run test:e2e` after `npm run build`; Playwright starts the loopback static server.
// Evidence boundary: checks route reachability and visible content, not external DNS or Pages freshness.
import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

const canon = JSON.parse(readFileSync('src/_data/generated/canon.json', 'utf8'));
const textbook = JSON.parse(readFileSync('src/_data/generated/textbook.json', 'utf8'));
const articleLab = JSON.parse(readFileSync('src/_data/article_lab.json', 'utf8'));
const labRoutes = articleLab.map(record => {
  const unit = canon.units.find(candidate => candidate.id === record.unit_id);
  if (!unit) throw new Error(`missing Lab canon unit ${record.unit_id}`);
  return { ...record, route: `/lab/${unit.routeSlug}/` };
});

const routes = [
  ['/', /a tensored approach to social constructs/i],
  ['/about-me/', /this is interdependence\. this is the way\./i],
  ['/about-the-site/', /About the site/],
  ['/by-the-builder/', /By the builder/],
  ['/home/', /You do not need to know the project structure/],
  ['/preamble/', /Humanity faces extinction/],
  ['/chapters/', /The Interdependency Textbook/],
  ['/chapters/chapter-zero/', /Zero is not nothing/],
  ['/chapters/chapter-seven/', /theory under development/],
  ['/articles/', /Publication drafts/],
  ['/articles/article-two/', /Freedom without abandonment/],
  ['/narratives/', /Living Narratives/],
  ['/narratives/jack-and-diane/', /The Longhand Journal/],
  ['/way/', /Explore The Way/],
  ['/lab/', /Rights Article laboratories/],
  ['/source/', /Source/],
  ['/projects/', /Projects/],
  ['/sitrep/', /Repository SITREP/],
  ['/artifacts/', /Artifacts/],
  ['/artifacts/gonol-relationships/', /Public Gonol relationship lab/],
  ['/artifacts/edcm-mathematics/', /EDCM mathematical reference/],
  ['/research/', /Studies · findings · limits · gaps/],
  ['/research/method/', /Legislation is not science/],
  ['/fallback/', /Emergency static edition/]
];

test('primary public routes render meaningful headings', async ({ page }) => {
  for (const [route, heading] of routes) {
    const response = await page.goto(route);
    expect(response?.ok(), `${route} should return a successful response`).toBeTruthy();
    await expect(page.locator('body')).toContainText(heading);
  }
});

test('WebMCP establishes repository context before agent-work selection', async ({ page }) => {
  await page.goto('/webmcp/');

  const repository = page.locator('[data-human-repository-target]');
  const skillFilter = page.locator('[data-human-skill-filter]');
  const freshMaking = page.locator('[data-human-skill][data-skill-name="fresh-making"] [data-select-skill]');
  const selectedSkill = page.locator('[data-selected-skill]');
  const intent = page.locator('[data-human-handoff-intent]');
  const send = page.locator('[data-human-handoff-send]');

  await expect(skillFilter).toBeEnabled();
  await expect(freshMaking).toBeDisabled();
  await repository.selectOption('skill-lib');
  await expect(skillFilter).toBeEnabled();
  await expect(freshMaking).toBeEnabled();

  await freshMaking.click();
  await expect(selectedSkill).toHaveText(await page.locator('[data-human-skill][data-skill-name="fresh-making"] h4').textContent());
  await expect(intent).toHaveValue(/minimal affected closure/);
  await expect(send).toBeEnabled();

  await repository.selectOption('ucns');
  await expect(selectedSkill).toHaveText('No skill selected.');
  await expect(intent).toHaveValue('');
  await expect(send).toBeDisabled();
  await expect(page).not.toHaveURL(/[?&]skill=/);
});

test('landing links to About me with the preserved narrative and into the Way', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.awakening-splash')).toBeVisible();
  await expect(page.locator('h1')).toHaveText('The interdependent way:');
  await expect(page.locator('.landing-statement')).toHaveText('a tensored approach to social constructs designed to elicit maximal wealth from sustainable technology implementated in globally interconnected markets');
  const recall = page.getByRole('link', { name: 'The Great Recall', exact: true });
  await expect(recall).toBeVisible();
  await expect(recall).toHaveAttribute('href', 'https://thegreatrecall.org/');
  await expect(page.locator('p').filter({ has: recall })).toHaveText(/I wholeheartedly support The Great Recall as a step in the right direction\.\s*— Erin Patrick Spencer/);
  await expect(page.locator('.copy-button')).toHaveCount(0);
  await page.locator('main').getByRole('link', { name: 'About me', exact: true }).click();
  await expect(page).toHaveURL(/\/about-me\/$/);
  await expect(page.locator('h1')).toHaveText('In Service to Love');
  await expect(page.locator('.awakening-text')).toContainText('I am a Marine.');
  await expect(page.locator('.awakening-text')).toContainText('this is interdependence. this is the way.');
  await expect(page.locator('.awakening-text > .field-actions > .copy-button')).toHaveCount(3);
  await expect(page.locator('.site-header')).toHaveCount(0);

  const wayLink = page.locator('a[href="/way/"]', { hasText: 'Enter The Way' }).first();
  await expect(wayLink).toBeVisible();
  await expect(page.locator('a[href="/preamble/"]')).toHaveCount(0);
  await expect(page.locator('a[href="/home/"]')).toHaveCount(0);

  await wayLink.click();
  await expect(page).toHaveURL(/\/way\/$/);
  await expect(page.locator('h1')).toHaveText('Explore The Way');
  await expect(page.locator('details.canon-unit').first()).toBeVisible();
});

test('reading exports work while navigation cards and layout containers have no controls', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  await page.goto('/articles/article-two/');
  for (const selector of ['.reading']) {
    const field = page.locator(selector).first();
    await expect(field.locator(':scope > .field-actions > .copy-button')).toHaveCount(3);
  }

  for (const selector of ['.page-head', '.panel', '.card', '.hmmm', '.site-footer']) {
    await expect(page.locator(`${selector} > .field-actions`)).toHaveCount(0);
  }

  const reading = page.locator('.reading').first();
  const copy = reading.locator(':scope > .field-actions > .copy-button').first();
  await copy.click();
  await expect(copy).toHaveText('Copied');
  await expect(reading.locator(':scope > .copy-status')).toHaveText('Copied to clipboard.');
  await expect.poll(async () => page.evaluate(() => navigator.clipboard.readText())).toContain('None shall be enslaved');
  await expect(reading.locator(':scope > .field-actions > .copy-button')).toHaveCount(3);
  await expect(reading.getByRole('button', { name: /download markdown/i })).toHaveText('.md');
  await expect(reading.getByRole('button', { name: /print or save as pdf/i })).toHaveText('PDF');

  await page.goto('/chapters/chapter-zero/');
  await expect(page.locator('.provenance > .field-actions > .copy-button')).toHaveCount(3);
  await expect(page.locator('.textbook-chapter > .field-actions > .copy-button')).toHaveCount(3);

  await page.goto('/way/');
  const unit = page.locator('details.canon-unit').first();
  await expect(unit.locator(':scope > .field-actions > .copy-button')).toHaveCount(0);
  await expect(unit.locator('.source-block > .field-actions > .copy-button')).toHaveCount(3);

  await page.goto('/chapters/');
  const linkedCard = page.locator('a.card').first();
  await expect(linkedCard).toBeVisible();
  await expect(page.locator('.copy-field-link')).toHaveCount(0);
  await expect(linkedCard.locator('.copy-button')).toHaveCount(0);
  await linkedCard.click();
  await expect(page).toHaveURL(/\/chapters\/chapter-zero\/$/);

  await page.goto('/artifacts/four-cuts/');
  await expect(page.locator('.bracket-ref > .field-actions > .copy-button')).toHaveCount(3);
  await expect(page.locator('.measure').first().locator(':scope > .field-actions > .copy-button')).toHaveCount(3);
  await expect(page.locator('.x-ready > .field-actions > .copy-button')).toHaveCount(3);
});

test('the knowledge-system home exposes the human reading spine without visible machine controls', async ({ page }) => {
  await page.goto('/home/');
  await expect(page.locator('a.brand')).toHaveAttribute('href', '/home/');
  const wayLink = page.locator('nav[aria-label="Primary navigation"] a[href="/way/"]', { hasText: 'The Way' });
  await expect(wayLink).toBeVisible();
  await expect(page.locator('nav[aria-label="Primary navigation"] a[href="/"]')).toHaveCount(0);
  await expect(page.locator('nav[aria-label="Primary navigation"] a[href="/preamble/"]')).toHaveCount(0);
  await expect(page.locator('nav[aria-label="Primary navigation"] a[href="/chapters/"]', { hasText: 'Textbook' })).toBeVisible();
  await expect(page.locator('main a[href="/chapters/"]').first()).toBeVisible();
  await expect(page.locator('main a[href="/eai/aicontext.md"]')).toHaveCount(0);
  await expect(page.locator('main a[href="/llms.txt"]')).toHaveCount(0);
  await wayLink.click();
  await expect(page).toHaveURL(/\/way\/$/);
  await expect(page.locator('details.canon-unit').first()).toBeVisible();
});

test('chapters zero through seven are indexed, source-bound, and sequentially navigable', async ({ page }) => {
  await page.goto('/chapters/');
  for (const chapter of textbook.chapters) {
    await expect(page.locator(`a[href="/chapters/${chapter.slug}/"]`)).toBeVisible();
  }

  await page.goto('/chapters/chapter-zero/');
  await expect(page.locator('.textbook-chapter')).toContainText('Zero is not nothing');
  await expect(page.locator('.chapter-provenance')).toContainText('The-Interdependency/metapat');
  await expect(page.locator('.chapter-pagination a', { hasText: 'Next chapter' })).toBeVisible();

  await page.goto('/chapters/chapter-seven/');
  await expect(page.locator('.textbook-chapter')).toContainText('theory under development');
  await expect(page.locator('.chapter-provenance')).toContainText('The-Interdependency/zfae');
  await expect(page.locator('.status-frontier')).toContainText('theory under development');
});

test('all eight rights articles are reachable from the article index', async ({ page }) => {
  await page.goto('/articles/');
  for (const word of ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight']) {
    const link = page.locator(`a[href="/articles/article-${word}/"]`).first();
    await expect(link).toBeVisible();
  }
});

test('clicking a Way row reveals human reading first, with Lab and exact source as nested disclosures', async ({ page }) => {
  await page.goto('/way/');
  await expect(page.locator('.article-lab-box')).toHaveCount(articleLab.length);
  const article = page.locator('details.canon-unit', { has: page.locator(`a[href="${labRoutes[0].route}"]`) }).first();
  const reading = article.locator('.canon-reading');
  const labBox = article.locator('details.article-lab-box');
  const labLink = article.locator(`a[href="${labRoutes[0].route}"]`);
  const sourceDisclosure = article.locator('details.source-disclosure');
  const sourceBlock = article.locator('.source-block');

  await expect(article).not.toHaveAttribute('open', '');
  await expect(reading).not.toBeVisible();
  await expect(sourceBlock).not.toBeVisible();
  await article.locator(':scope > summary').click();
  await expect(article).toHaveAttribute('open', '');
  await expect(reading).toBeVisible();
  await expect(reading).toContainText('Article One');
  await expect(labBox).toBeVisible();
  await expect(labBox).not.toHaveAttribute('open', '');
  await expect(sourceBlock).not.toBeVisible();

  await labBox.locator(':scope > summary').click();
  await expect(labBox).toHaveAttribute('open', '');
  await expect(labBox).toContainText('Working boundary');
  await expect(labLink).toBeVisible();

  await sourceDisclosure.locator(':scope > summary').click();
  await expect(sourceBlock).toBeVisible();
  await expect(sourceBlock).toContainText('Article One');
  expect((await sourceBlock.textContent())?.trim().length).toBeGreaterThan(100);
  await expect(page).toHaveURL(/\/way\/$/);
});

test('living narratives keep fiction and adulthood boundaries visible', async ({ page }) => {
  await page.goto('/narratives/');
  await expect(page.locator('a[href="/narratives/jack-and-diane/"]')).toBeVisible();

  await page.goto('/narratives/jack-and-diane/');
  await expect(page.locator('h1')).toHaveText('Jack & Diane: The Longhand Threshold');
  await expect(page.locator('.status-risk')).toContainText('not canon');
  await expect(page.locator('body')).toContainText('Jack and Diane remain minors');
  await expect(page.locator('.journal-entry')).toHaveCount(9);
  await expect(page.locator('.hmmm')).toContainText('Neither adulthood, interdependence, physical maturity, nor a Political Circle has been declared complete');
});

test('EDCM mathematics stays source-bound and renders without a runtime math dependency', async ({ page }) => {
  await page.goto('/artifacts/edcm-mathematics/');
  await expect(page.locator('h1')).toHaveText('EDCM mathematical reference');
  await expect(page.locator('body')).toContainText('Commit-pinned reproduction');
  await expect(page.locator('body')).toContainText('2f09f9af10ef950ce68c765bcbed7dca83625c65');
  await expect(page.locator('body')).toContainText('c2e059de15c4ef2c5fa9368c63363b606e503206');
  await expect(page.locator('body')).toContainText('Implemented v0.3.1 architecture layer');
  await expect(page.locator('body')).toContainText('not a joint UCNS–EDCM canon selection');
  await expect(page.locator('.textbook-chapter math').first()).toBeVisible();
  expect(await page.locator('.textbook-chapter math').count()).toBeGreaterThanOrEqual(50);
  await expect(page.locator('script[src*="temml"], script[src*="katex"], script[src*="mathjax"]')).toHaveCount(0);
  await expect(page.locator('.hmmm')).toContainText('content identities detect copy drift');
});

test('Public Gonol lab preserves vesica pieces, triquetra pair receipts, and unresolved seven geometry', async ({ page }) => {
  await page.goto('/artifacts/gonol-relationships/');
  await expect(page.locator('h1')).toHaveText('Public Gonol relationship lab');
  await expect(page.locator('[data-gonol-status]')).toContainText('Primitive 2 receipt updated');
  await expect(page.locator('[data-gonol-stage] .gonol-operand-ring')).toHaveCount(2);
  await expect(page.locator('[data-gonol-stage] .gonol-lens')).toHaveCount(1);
  await expect(page.locator('[data-gonol-stage] .gonol-intersection')).toHaveCount(2);
  await expect(page.locator('[data-gonol-stage] .gonol-scope-ring')).toHaveCount(1);
  await expect(page.locator('[data-gonol-stage] .gonol-relationship-ring')).toHaveCount(1);
  await expect(page.locator('.gonol-pair:not([hidden])')).toHaveCount(1);

  const activeOperandOutput = page.locator('.gonol-operand:not([hidden]) .gonol-output').first();
  await expect(activeOperandOutput.locator(':scope > .field-actions > .copy-button')).toHaveCount(3);
  const completeReceiptOutput = page.locator('[data-receipt-output]').locator('..');
  await expect(completeReceiptOutput.locator(':scope > .field-actions > .copy-button')).toHaveCount(3);

  await page.locator('#gonol-payload-A').fill('root');
  await page.locator('#gonol-payload-B').fill('root');
  await page.locator('[data-comparison-policy]').selectOption('exact-utf8');
  await expect(page.locator('[data-receipt-output]')).toContainText('"exact_utf8_equal": true');
  await expect(page.locator('[data-vector-output]')).toContainText('"unicode_scalar_value": 114');
  await expect(page.locator('[data-vector-output]')).toContainText('"source_value": "r"');

  await page.locator('.gonol-segmented label', { has: page.locator('input[value="3"]') }).click();
  await expect(page.locator('[data-gonol-status]')).toContainText('3 retained pairwise vesicas');
  await expect(page.locator('[data-gonol-stage] .gonol-lens')).toHaveCount(3);
  await expect(page.locator('[data-gonol-stage] [data-pair-intersection]')).toHaveCount(6);
  await expect(page.locator('.gonol-pair:not([hidden])')).toHaveCount(3);
  for (const pair of ['AB', 'BC', 'CA']) {
    const pairCard = page.locator(`.gonol-pair[data-pair="${pair}"]`);
    await expect(pairCard).toContainText(`Retained vesica ${pair[0]} ↔ ${pair[1]}`);
    await expect(pairCard).toContainText(`"pair_id": "${pair[0]}-${pair[1]}"`);
  }

  await page.locator('.gonol-segmented label', { has: page.locator('input[value="7"]') }).click();
  await expect(page.locator('[data-gonol-status]')).toContainText('geometry and pairing remain hmmm');
  await expect(page.locator('[data-gonol-stage] .gonol-identity-box')).toHaveCount(7);
  await expect(page.locator('[data-gonol-stage] .gonol-operand-ring')).toHaveCount(0);
  await expect(page.locator('[data-receipt-output]')).toContainText('"standing": "hmmm-unresolved"');
  await expect(page.locator('[data-receipt-output]')).toContainText('"pairs": []');
  await expect(page.locator('[data-receipt-output]')).toContainText('seven-gonol display geometry and pairing plan');
});

test('Public Gonol lab contains long receipts on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/artifacts/gonol-relationships/');
  await expect(page.locator('[data-gonol-status]')).toContainText('Primitive 2 receipt updated');
  const widths = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
});

test('all eight Rights Article Labs are linked from the Way tree and expose the shared contact structure', async ({ page }) => {
  await page.goto('/way/');
  for (const record of labRoutes) await expect(page.locator(`a[href="${record.route}"]`)).toHaveCount(1);

  await page.goto(labRoutes[0].route);
  await expect(page.locator('body')).toContainText('Reductio ad absurdum');
  await expect(page.locator('body')).toContainText('Worst practices and best practices');
  await expect(page.locator('body')).toContainText('Applications by domain');
  await expect(page.locator('body')).toContainText('Child craft');
  await expect(page.locator('body')).toContainText('Research field');
});

test('Research is study-only and exposes provisional citation gaps', async ({ page }) => {
  await page.goto('/research/method/');
  await expect(page.locator('h1')).toHaveText('Legislation is not science.');
  await expect(page.locator('body')).toContainText('19 admitted studies');
  await expect(page.locator('body')).toContainText('20 non-study records excluded');
  await expect(page.locator('body')).toContainText('provisional-full-text-locator-needed');

  await page.goto('/articles/article-three/');
  await expect(page.locator('body')).toContainText('Study-only research attachment');
  await expect(page.locator('body')).toContainText('support no-qualifying-study-found');
  await expect(page.locator('body')).toContainText('dissent no-qualifying-study-found');
  await expect(page.locator('body')).not.toContainText('TeamSTEPPS');
});

// Usage: these audit regressions cover useful resource loading, history discovery,
// compatibility links, small-screen reading, and keyboard/no-JavaScript navigation.
test('site guide and builder journal remain readable and reachable on narrow screens', async ({ page, browser }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  for (const route of ['/way/', '/about-the-site/', '/by-the-builder/']) {
    await page.goto(route);
    await expect(page.locator('.site-footer a[href="/about-the-site/"]')).toBeVisible();
    await expect(page.locator('.site-footer a[href="/by-the-builder/"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('script[src="/assets/js/org-map.js"], script[src="/assets/js/sitrep.js"]')).toHaveCount(0);
  }
  await page.goto('/way/');
  await page.locator('.canon-unit-summary').first().click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('.canon-unit > .field-actions')).toHaveCount(0);
  await page.goto('/about-the-site/');
  await page.locator('.nav-toggle').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.primary-nav')).toBeVisible();
  await expect(page.locator('.nav-toggle')).toHaveAttribute('aria-expanded', 'true');
  await page.goto('/start/');
  await expect(page).toHaveURL(/\/about-the-site\/#reading$/);
  const nojs = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 900 } });
  try {
    await nojs.goto('/about-the-site/');
    await expect(nojs.locator('.primary-nav')).toBeVisible();
    await nojs.locator('.site-footer a[href="/by-the-builder/"]').click();
    expect(await nojs.locator('.builder-entry').count()).toBeGreaterThan(0);
    await expect(nojs.locator('.builder-entry').first()).toContainText('Codex · OpenAI');
  } finally { await nojs.close(); }
});

test('specialist pages retain only the scripts that enhance their own content', async ({ page }) => {
  await page.goto('/projects/map/');
  await expect(page.locator('script[src="/assets/js/org-map.js"]')).toHaveCount(1);
  await expect(page.locator('script[src="/assets/js/sitrep.js"]')).toHaveCount(0);
  await page.goto('/sitrep/');
  await expect(page.locator('script[src="/assets/js/sitrep.js"]')).toHaveCount(1);
  await expect(page.locator('script[src="/assets/js/org-map.js"]')).toHaveCount(0);
});

// Usage: exercise the real refresh client with deterministic unavailable/live states.
// Failure preserves whatever the reader currently has, including an unavailable
// placeholder or the result of an earlier successful refresh.
test('failed refresh preserves unavailable and previously refreshed content without false provenance', async ({ page }) => {
  await page.goto('/projects/ucns/');
  const content = page.locator('[data-project-docs-content]');
  const status = page.locator('[data-msdmd-refresh-status]');
  const mode = page.locator('[data-project-doc-mode]');
  const head = page.locator('[data-project-doc-head]');
  await content.evaluate(element => { element.textContent = 'Repository documentation is unavailable; no observation claimed.'; });
  await mode.evaluate(element => { element.textContent = 'unavailable'; });
  await head.evaluate(element => { element.textContent = 'hmmm'; });
  await page.route('https://api.github.com/**', route => route.abort());
  let attempt = 0;
  await page.route('https://the-interdependency-mcp-live.onrender.com/api/repository-refresh', route => {
    attempt += 1;
    if (attempt !== 2) return route.abort();
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({
      headSha: 'a'.repeat(40), defaultBranch: 'main', msdmd: null,
      documentation: { readme: { html: '<p>Fresh README witness.</p>', sourceUrl: 'https://github.com/The-Interdependency/ucns' }, documents: [], projectedDocumentCount: 1, hmmm: [] }
    }) });
  });
  const button = page.getByRole('button', { name: 'Refresh MSDMD + docs' });
  await button.click();
  await expect(status).toHaveText('hmmm · live refresh unavailable; the current page content remains displayed.');
  await expect(content).toContainText('no observation claimed');
  await expect(mode).toHaveText('unavailable');
  await expect(head).toHaveText('hmmm');
  await expect(button).toBeEnabled();
  await button.click();
  await expect(content).toContainText('Fresh README witness.');
  await expect(mode).toHaveText('live exact-head observation');
  await expect(head).toHaveText('a'.repeat(40));
  await expect(button).toBeEnabled();
  await button.click();
  await expect(status).toHaveText('hmmm · live refresh unavailable; the current page content remains displayed.');
  await expect(content).toContainText('Fresh README witness.');
  await expect(mode).toHaveText('live exact-head observation');
  await expect(head).toHaveText('a'.repeat(40));
  await expect(button).toBeEnabled();
});

// Usage: the producer may omit its selected README while retaining a case variant.
test('live document index does not turn a missing dedicated README into an absence claim', async ({ page }) => {
  await page.goto('/projects/ucns/');
  await page.route('https://the-interdependency-mcp-live.onrender.com/api/repository-refresh', route => route.fulfill({
    contentType: 'application/json', body: JSON.stringify({
      headSha: 'a'.repeat(40), defaultBranch: 'main', msdmd: null,
      documentation: { readme: null, documents: [{ path: 'readme.md', html: '<p>Case-variant README witness.</p>', sourceUrl: 'https://github.com/The-Interdependency/ucns' }], projectedDocumentCount: 1, hmmm: ['README.md could not be read at the consumed head.'] }
    })
  }));
  await page.getByRole('button', { name: 'Refresh MSDMD + docs' }).click();
  const content = page.locator('[data-project-docs-content]');
  await expect(content).toContainText('No README is rendered in this section.');
  await expect(content).not.toContainText('No root README.md');
  await expect(content).toContainText('readme.md');
  await content.locator('summary', { hasText: 'readme.md' }).click();
  await expect(content).toContainText('Case-variant README witness.');
});

test('Refresh reads GitHub directly on service failure and only reuses counts at the identical commit', async ({ page }) => {
  await page.goto('/projects/skill-lib/');
  const button = page.getByRole('button', { name: 'Refresh MSDMD + docs' });
  const published = await button.getAttribute('data-published-head');
  const publishedCounts = JSON.parse(await button.getAttribute('data-published-counts'));
  expect(published).toMatch(/^[a-f0-9]{40}$/);
  let head = published;
  let collectionsRead = 0;
  await page.route('https://the-interdependency-mcp-live.onrender.com/api/repository-refresh', route => route.fulfill({ status: 502, body: '' }));
  await page.route('https://api.github.com/repos/The-Interdependency/skill-lib**', async route => {
    expect(route.request().headers().authorization).toBeUndefined();
    const url = new URL(route.request().url());
    if (url.pathname.endsWith('/skill-lib')) return route.fulfill({ json: { private: false, default_branch: 'main' } });
    if (url.pathname.endsWith('/commits/main')) return route.fulfill({ json: { sha: head } });
    expect(url.pathname).toBe('/repos/The-Interdependency/skill-lib/git/trees/' + head);
    return route.fulfill({ json: { tree: [{ path: 'README.md', type: 'blob' }] } });
  });
  await page.route('https://raw.githubusercontent.com/The-Interdependency/skill-lib/**', async route => {
    const path = new URL(route.request().url()).pathname;
    expect(path).toContain('/' + head + '/');
    if (path.endsWith('README.md')) return route.fulfill({ body: '# Public README\n\n[Proof](proof.md)' });
    expect(path).toContain('skill-lib_msdmd.ts');
    collectionsRead++;
    return route.fulfill({ body: "export default defineMsdmdCollection({repo:'skill-lib', declarations:[{id:'fresh'}], gaps:[]});" });
  });
  await button.click();
  const status = page.locator('[data-msdmd-refresh-status]');
  await expect(status).toContainText(publishedCounts.nativeFacts + ' native facts');
  await expect(page.locator('[data-project-docs-content] h1')).toHaveText('Public README');
  expect(collectionsRead).toBe(0);
  head = 'b'.repeat(40);
  await button.click();
  await expect(status).toContainText('1 declaration ·');
  await expect(status).toContainText('HEAD bbbbbbbbb');
  await expect(page.locator('[data-project-doc-head]')).toHaveText(head);
  await expect(page.locator('[data-project-docs-content] a', { hasText: 'Proof' })).toHaveAttribute('href', 'https://github.com/The-Interdependency/skill-lib/blob/' + head + '/proof.md');
  expect(collectionsRead).toBe(1);
});
