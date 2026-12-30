import { readdirSync } from 'node:fs'
import { expect, test as base, type Locator } from '@playwright/test'

/** Fails any test in which the page breaks, or asks another site for something. */
const test = base.extend<{ watch: void }>({
  watch: [
    async ({ page, baseURL }, use) => {
      const problems: string[] = []
      page.on('pageerror', (error) => problems.push(`Error: ${error.message}`))
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`Logged: ${message.text()}`)
      })
      page.on('request', (request) => {
        const { protocol, origin } = new URL(request.url())
        if (protocol.startsWith('http') && origin !== baseURL) problems.push(`Another site: ${request.url()}`)
      })
      await use()
      expect(problems).toEqual([])
    },
    { auto: true },
  ],
})

/** Every page is a game, apart from these, so a new game is tested without adding it here. */
const notGames = new Set(['index.html', 'ui-kit.html'])
const games = readdirSync('.').filter((file) => file.endsWith('.html') && !notGames.has(file))

test('the front page leads to games', async ({ page }) => {
  await page.goto('/')
  const cards = page.locator('.home-games a')
  await expect(cards.first()).toBeVisible()
  for (const card of await cards.all()) expect(games).toContain(`${await card.getAttribute('href')}.html`)
  await cards.first().click()
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'title')
})

test('the UI Kit opens', async ({ page }) => {
  await page.goto('/ui-kit.html')
  await expect(page.locator('button').first()).toBeVisible()
})

test('the settings can always be closed from the corner', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  await page.locator('#settings').click()
  const dialog = page.locator('#grown-ups')
  const close = dialog.getByRole('button', { name: 'Close' })
  await expect(close).toBeInViewport({ ratio: 1 })
  const before = await close.boundingBox()
  await dialog.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 })
  expect(await close.boundingBox()).toEqual(before)
  await close.click()
  await expect(dialog).toBeHidden()
})

test('the settings open at the top every time', async ({ page }) => {
  await page.goto('/')
  await page.locator('#settings').click()
  const dialog = page.locator('#grown-ups')
  await dialog.evaluate((element) => element.scrollTo(0, element.scrollHeight))
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.locator('#settings').press('Enter')
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((element) => element.scrollTop)).toBe(0)
})

// Changing it draws the settings again, and somebody using the arrow keys may not have finished.
test('changing the curriculum stays on the list of them', async ({ page }) => {
  await page.goto('/')
  await page.locator('#settings').click()
  await page.locator('#curriculum').selectOption('usa')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page.locator('#curriculum')).toBeFocused()
})

test('closing the settings with a double tap presses nothing behind them', async ({ page }) => {
  await page.goto('/')
  const sound = page.locator('#sound')
  const label = await sound.getAttribute('aria-label')
  await page.locator('#settings').click()
  const box = (await page.locator('#grown-ups').getByRole('button', { name: 'Close' }).boundingBox())!
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2]
  await page.touchscreen.tap(x, y)
  await page.waitForTimeout(150)
  await page.touchscreen.tap(x, y)
  await expect(page.locator('#grown-ups')).toBeHidden()
  await expect(page).toHaveURL('/')
  await expect(sound).toHaveAttribute('aria-label', label!)
  // The same spot works again soon after.
  await page.waitForTimeout(600)
  await sound.click()
  await expect(sound).not.toHaveAttribute('aria-label', label!)
})

test('a quick tap somewhere else counts, straight after closing the settings', async ({ page }) => {
  await page.goto('/')
  const middle = async (button: Locator) => {
    const box = (await button.boundingBox())!
    return [box.x + box.width / 2, box.y + box.height / 2] as const
  }
  const settings = await middle(page.locator('#settings'))
  await page.touchscreen.tap(...settings)
  const dialog = page.locator('#grown-ups')
  await expect(dialog).toBeVisible()
  const close = await middle(dialog.getByRole('button', { name: 'Close' }))
  await page.touchscreen.tap(...close)
  await page.touchscreen.tap(...settings)
  await expect(dialog).toBeVisible()
})

test.describe('in an American browser', () => {
  test.use({ locale: 'en-US' })

  // Deleting everything goes back to the USA, so the settings are drawn again in another language.
  test('deleting everything says so, even when that changes the country', async ({ page }) => {
    await page.goto('/')
    await page.locator('#settings').click()
    await expect(page.locator('#curriculum')).toHaveValue('usa')
    await page.locator('#curriculum').selectOption('england')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB')

    const button = page.locator('#delete-everything')
    await button.click()
    // Longer than a double tap, which doesn't count.
    await page.waitForTimeout(800)
    await button.click()
    await expect(page.locator('#curriculum')).toHaveValue('usa')
    await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
    await expect(button).toBeFocused()
    const message = page.locator('.ui-sure', { has: button }).locator('.ui-status')
    await expect(message).toHaveText(/./)
    await expect(message).toBeInViewport({ ratio: 1 })
  })
})

// Knight Bridge has the most levels. The sizes include phones with the browser's own bars showing.
test('the level list can be closed without scrolling, on any screen', async ({ page }) => {
  // This only looks at the list. Without a graphics card, drawing the game behind it at every size can use up all the time a test has.
  await page.addInitScript(() => {
    for (const draw of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const) {
      WebGL2RenderingContext.prototype[draw] = () => {}
    }
  })
  await page.goto('/knight-bridge.html')
  await expect(page.locator('#app')).toHaveAttribute('data-screen', 'title')
  await page.locator('#level').click()
  const tiles = page.locator('#levels .ui-tile')
  const close = page.locator('#levels .ui-round')
  for (const [width, height] of [
    [320, 480],
    [320, 568],
    [351, 560],
    [375, 553],
    [390, 844],
    [568, 320],
    [667, 331],
    [844, 390],
    [1366, 600],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(close, `${width} by ${height}`).toBeInViewport({ ratio: 1 })
    // The smallest that a child can be asked to press (UX-23).
    const tile = await tiles.first().boundingBox()
    expect(Math.min(tile!.width, tile!.height), `${width} by ${height}`).toBeGreaterThanOrEqual(56)
  }
  await close.click()
  await expect(page.locator('#levels')).toBeHidden()
})

for (const game of games) {
  test(`${game} loads, plays and goes home`, async ({ page }) => {
    const app = page.locator('#app')
    await page.goto(`/${game}`)
    await expect(page.locator('.shell-loading')).toHaveClass(/gone/)
    await expect(app).toHaveAttribute('data-screen', 'title')

    await page.locator('#play').click()
    await expect(app).toHaveAttribute('data-screen', 'playing')
    // Long enough for a mistake in the game's own loop to show itself.
    await page.waitForTimeout(3000)
    await expect(app).toHaveAttribute('data-screen', 'playing')

    await page.locator('#home').click()
    await expect(app).toHaveAttribute('data-screen', 'title')
  })
}
