// A new Leicester career walked to the Kick off button, and out onto the field.
export async function toKickOff(page, url, onDay) {
  await page.goto(url)
  await page.waitForSelector('text=RUGBY')
  await page.click('text=New Career')
  await page.click('text=English Premier Division')
  await page.click('.tile >> text=Leicester')
  await page.waitForSelector('text=Star player')
  await page.click('.action-bar >> text=Confirm')
  await page.fill('input[placeholder="e.g. A. Gaffer"]', 'Gaffer')
  await page.click('.action-bar >> text=Confirm')
  await page.click('text=/^Start career$/i')
  await page.waitForSelector('.tut-box', { timeout: 15000 })
  await page.click('.tut-close .btn')
  await page.waitForSelector('.bottom-nav')
  if (onDay) await onDay(page)
  for (let tap = 0; tap < 14; tap++) {
    if (await page.locator('text=Kick off').count()) break
    for (const label of ['On to the week', 'Next story', 'Get On With The Week']) {
      const b = page.locator(`text=${label}`)
      if (await b.count()) { await b.first().click(); await page.waitForTimeout(200) }
    }
    const rej = page.locator('.btn.danger >> text=Reject')
    if (await rej.count()) { await rej.first().click(); await page.waitForTimeout(200); continue }
    const cont = page.locator('.continue-btn')
    if (!(await cont.count())) break
    await cont.click()
    await page.waitForTimeout(450)
  }
  await page.waitForSelector('text=Kick off', { timeout: 20000 })
}

export async function takeField(page) {
  await page.locator('text="Kick off"').first().click()
  try {
    await page.locator('.talk-modal').waitFor({ timeout: 3000 })
    await page.click('.talk-modal .speech-tile >> text=Calm the nerves')
    await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  } catch { /* no dressing room */ }
  try {
    await page.locator('text="Take the field"').waitFor({ timeout: 2500 })
    await page.click('text="Take the field"')
    await page.locator('.talk-heard .btn.gold').click({ timeout: 1500 }).catch(() => {})
  } catch { /* straight down the tunnel */ }
}
