const test = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

test('The last guide opened stays featured after a reload', async t => {
  const browser = await chromium.launch(process.env.CI ? {} : { channel: 'chrome' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const home = pathToFileURL(resolve('dist/premier-tour.html')).href;
  const featured = page.locator('.hero .cta');
  await page.goto(home);
  assert.equal(await featured.getAttribute('href'), '#quarto');
  await page.locator('.card[href="#faraway"]').click();
  await page.locator('.back').click();
  await page.reload();
  assert.equal(await featured.getAttribute('href'), '#faraway');
  await page.locator('#search').fill('Dixit');
  assert.equal(await featured.count(), 0);
  await page.locator('.card[href="#dixit"]').click();
  await page.locator('.back').click();
  await page.locator('#clear-filters').click();
  assert.equal(await featured.getAttribute('href'), '#dixit');
  await page.goto(home + '#trio');
  await page.locator('.back').click();
  assert.equal(await featured.getAttribute('href'), '#trio');
});
