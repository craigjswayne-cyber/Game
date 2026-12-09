// The Transfer centre's market controls, for the browser probes (Option A,
// Craig 9 Dec 2026). The market's filters were <select>s in a sheet behind
// one "Filters (n)" button; they are now a Buy / Loan / Free choice and a row
// of boxes on the page, and the sheet's rows open short radio lists. These
// helpers drive the new controls so each probe keeps asserting what it did.
//
//   deal       [data-deal="buy|loan|free"]   (role radio, aria-checked)
//   position   [data-mk-pos], its list [data-pos-list] [data-v]
//   can afford [data-mk-afford]               (aria-pressed; Buy and Free only)
//   filters    [data-mk-filters] opens .filter-sheet
//   a filter   #fs-<id> row, data-value = what is chosen, its list
//              [data-fs-list="<id>"] [data-v]; ids: pos league value age pers
//              trait attr-min
//   active     [data-chip="<key>"], a tap takes it off
//   the list   [data-mk-found] counts it; [data-mk-more] shows 25 more

/** choose Buy, Loan or Free above the market */
export async function pickDeal(page, which) {
  await page.locator(`[data-deal="${which}"]`).click()
  await page.waitForTimeout(200)
}

/** which of Buy, Loan or Free is chosen */
export function dealChosen(page) {
  return page.$eval('[data-deal][aria-checked="true"]', b => b.dataset.deal).catch(() => null)
}

/** open the filter sheet */
export async function openFilters(page) {
  await page.locator('[data-mk-filters]').first().click()
  await page.waitForSelector('.filter-sheet')
}

/** close the filter sheet with its own Show button */
export async function showResults(page) {
  await page.locator('.filter-sheet [data-fs-show]').click()
  await page.waitForTimeout(250)
}

/** in the open filter sheet: choose `value` on the row `id` (the old
 *  selectOption('#fs-<id>', value)) */
export async function pickFs(page, id, value) {
  const row = page.locator(`#fs-${id}`)
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click()
  await page.locator(`[data-fs-list="${id}"] [data-v="${value}"]`).click()
  await page.waitForTimeout(150)
}

/** in the open filter sheet: the value chosen on the row `id` */
export function fsValue(page, id) {
  return page.$eval(`#fs-${id}`, el => el.dataset.value)
}

/** in the open filter sheet: every value the row `id` offers, in order */
export async function fsOptions(page, id) {
  const row = page.locator(`#fs-${id}`)
  if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click()
  const vals = await page.$$eval(`[data-fs-list="${id}"] [data-v]`, bs => bs.map(b => b.dataset.v))
  await row.click()
  return vals
}

/** the Position box's own list over the page */
export async function pickPosition(page, value) {
  await page.locator('[data-mk-pos]').click()
  await page.locator(`[data-pos-list] [data-v="${value}"]`).click()
  await page.waitForTimeout(150)
}

/** how many men the market found, from its heading ("Best 120 found", "41 found") */
export function foundCount(page) {
  return page.evaluate(() => {
    const sub = document.querySelector('[data-mk-found]')?.textContent ?? ''
    return /best 120/i.test(sub) ? 120 : Number((sub.match(/(\d+) found/i) ?? [])[1] ?? -1)
  })
}
