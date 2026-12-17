import { expect, test } from '@playwright/test'

for (const [w, h] of [[1366, 768], [1920, 1080]] as const) {
  test(`every lesson and example page fits ${w}x${h} without the page scrolling`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/#learn')
    const nav = page.getByRole('navigation', { name: 'Lessons' })
    const count = await nav.getByRole('button').count()
    expect(count).toBe(9 + 8)
    for (let i = 0; i < count; i++) {
      await nav.getByRole('button').nth(i).click()
      const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
      expect(size, `page ${i}`).toEqual([w, h])
    }
  })
}

test('a lesson figure plays to its last step, and Open in editor loads the circuit', async ({ page }) => {
  await page.goto('/#learn/entanglement')
  const first = page.getByRole('article').locator('figure').first()
  await first.getByRole('button', { name: 'Play' }).click()
  const slider = first.getByRole('slider', { name: 'Step' })
  await expect.poll(async () => Number(await slider.inputValue()), { timeout: 5000 }).toBe(Number(await slider.getAttribute('max')))
  await expect(first.getByTestId('dirac-text')).toHaveText('0.707|00⟩ + 0.707|11⟩')
  await first.getByRole('button', { name: 'Open in editor' }).click()
  await expect(page).toHaveURL(/#editor$/)
  await expect(page.locator('.node')).toHaveCount(3)
})

test('lesson links survive a reload, bad links show the list, and Back works', async ({ page }) => {
  await page.goto('/#learn/gates')
  await page.reload()
  await expect(page.getByRole('heading', { level: 2, name: 'Gates are unitary matrices' })).toBeVisible()
  await page.goto('/#learn/nope')
  await expect(page.getByRole('heading', { level: 2, name: /Learn quantum computing/ })).toBeVisible()
  await page.getByRole('button', { name: 'Editor' }).click()
  await expect(page.getByRole('region', { name: 'Circuit' }).or(page.locator('section[aria-label="Circuit"]'))).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('navigation', { name: 'Lessons' })).toBeVisible()
})

test('the circuit and results survive a visit to Learn', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('combobox', { name: 'Examples' }).selectOption('Entangled pair')
  const before = await page.locator('.node').count()
  await page.getByRole('button', { name: 'Learn' }).click()
  await page.getByRole('button', { name: 'Editor' }).click()
  await expect(page.locator('.node')).toHaveCount(before)
})
