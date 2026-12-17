import { expect, test, type Page } from '@playwright/test'

const boxes = (page: Page) =>
  page.evaluate(() =>
    ['Gates', 'Circuit', 'State', 'Results', 'Gate'].map(n => {
      const el = document.querySelector(`section[aria-label="${n}"]`) as HTMLElement
      const r = el.getBoundingClientRect()
      return { n, x: r.left, y: r.top, r: r.right, b: r.bottom, float: el.classList.contains('float') }
    }),
  )
const overlaps = (a: { x: number; y: number; r: number; b: number }, b: typeof a) => a.x < b.r - 0.5 && b.x < a.r - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5

for (const [w, h] of [[1366, 768], [1920, 1080]] as const) {
  test(`the whole interface fits ${w}x${h} with no page scroll and no docked panels overlapping`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/')
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
    expect(size).toEqual([w, h])
    const all = await boxes(page)
    for (const a of all) for (const b of all) if (a.n < b.n) expect(overlaps(a, b), `${a.n} vs ${b.n}`).toBe(false)
  })
}

test('dragging splitters to the extremes never makes panels overlap or leave the window', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  for (const [label, dx, dy] of [['Resize Gates', 2000, 0], ['Resize Tools', -2000, 0], ['Resize State', 2000, 0], ['Resize the state and results row', 0, -2000], ['Resize the state and results row', 0, 2000], ['Resize Gates', -2000, 0]] as const) {
    const bar = page.getByRole('separator', { name: label })
    const b = (await bar.boundingBox())!
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 6 })
    await page.mouse.up()
    const all = await boxes(page)
    for (const a of all) {
      expect(a.x).toBeGreaterThanOrEqual(-0.5)
      expect(a.r).toBeLessThanOrEqual(1366.5)
      expect(a.b).toBeLessThanOrEqual(768.5)
      for (const c of all) if (a.n < c.n) expect(overlaps(a, c), `${label}: ${a.n} vs ${c.n}`).toBe(false)
    }
  }
})

test('a panel can float, be dragged, survive a reload, and dock again', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: 'Detach Results' }).click()
  const title = page.locator('section[aria-label="Results"] > header h2')
  const before = (await title.boundingBox())!
  await page.mouse.move(before.x + 5, before.y + 5)
  await page.mouse.down()
  await page.mouse.move(before.x + 105, before.y - 95, { steps: 5 })
  await page.mouse.up()
  const after = (await title.boundingBox())!
  expect(Math.round(after.x - before.x)).toBe(100)
  await page.reload()
  expect((await boxes(page)).find(b => b.n === 'Results')!.float).toBe(true)
  await page.getByRole('button', { name: 'Dock Results' }).click()
  expect((await boxes(page)).find(b => b.n === 'Results')!.float).toBe(false)
})

test('a circuit with 1000 gates scrolls inside its panel, not the page', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.evaluate(() => {
    const items = Array.from({ length: 1000 }, (_, i) => ({ id: `n${i}`, name: 'h', wires: [i % 3], column: i, params: [] }))
    localStorage.setItem('qclearn', JSON.stringify({ format: 'qclearn', version: 1, qubits: 3, items }))
  })
  await page.reload()
  await expect(page.getByRole('button', { name: /^H gate on q0/ }).first()).toBeVisible()
  expect(await page.getByRole('button', { name: /^H gate on q/ }).count()).toBeGreaterThan(5) // the canvas draws only the visible columns
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
  expect(size).toEqual([1366, 768])
  const panel = page.locator('section[aria-label="Circuit"] .scroller')
  expect(await panel.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
})

test('floating both State and Results keeps both reachable', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: 'Detach State' }).click()
  await page.getByRole('button', { name: 'Detach Results' }).click()
  await expect(page.getByRole('button', { name: 'Dock State' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Dock Results' })).toBeVisible()
})

test('a layout saved on a big screen still fits a small window, and floating windows return when the window shrinks', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('qclearn-layout', JSON.stringify({ gates: 900, tools: 1200, state: 3000, lower: 1500, floating: { tools: { x: 1700, y: 10, w: 300, h: 300 } } })))
  await page.reload()
  for (const n of ['Gates', 'Circuit', 'State', 'Results']) {
    const b = (await page.locator(`section.panel[aria-label="${n}"]`).boundingBox())!
    expect(b.width, n).toBeGreaterThan(80)
    expect(b.height, n).toBeGreaterThan(80)
  }
  const tools = (await page.locator('section.panel[aria-label="Gate"]').boundingBox())!
  expect(tools.x).toBeLessThan(1366 - 60)
  await page.setViewportSize({ width: 900, height: 600 })
  await expect.poll(async () => (await page.locator('section.panel[aria-label="Gate"]').boundingBox())!.x).toBeLessThan(900 - 60)
})

test('the circuit draws more columns when its panel gets wider without the window changing', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await page.evaluate(() => {
    const items = Array.from({ length: 200 }, (_, i) => ({ id: `n${i}`, name: 'h', wires: [0], column: i, params: [] }))
    localStorage.setItem('qclearn', JSON.stringify({ format: 'qclearn', version: 1, qubits: 1, items }))
  })
  await page.reload()
  const count = () => page.getByRole('button', { name: /^H gate on q0/ }).count()
  const before = await count()
  await page.getByRole('button', { name: 'Detach Gate', exact: true }).click()
  await page.getByRole('button', { name: 'Detach Gates' }).click()
  await expect.poll(count).toBeGreaterThan(before)
})

test('by default State and Results are the same width', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  const state = await page.locator('.state-panel-box').boundingBox()
  const results = await page.locator('.results-panel').boundingBox()
  expect(Math.abs(state!.width - results!.width)).toBeLessThanOrEqual(1)
})

for (const [width, height] of [[860, 800], [768, 900], [600, 800], [390, 844], [320, 640]]) {
  test(`narrow window ${width}x${height}: panels stack without overlapping and nothing runs off the side`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    const result = await page.evaluate(() => {
      const panels = [...document.querySelectorAll('.workspace .panel')].map(e => ({ name: e.getAttribute('aria-label'), r: e.getBoundingClientRect() }))
      const overlaps: string[] = []
      for (let i = 0; i < panels.length; i++)
        for (let j = i + 1; j < panels.length; j++) {
          const a = panels[i].r
          const b = panels[j].r
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps.push(`${panels[i].name}/${panels[j].name}`)
        }
      return { overlaps, count: panels.length, sideways: document.documentElement.scrollWidth > innerWidth, tooWide: panels.filter(p => p.r.right > innerWidth + 1).map(p => p.name) }
    })
    expect(result.count).toBe(6)
    expect(result.overlaps).toEqual([])
    expect(result.sideways).toBe(false)
    expect(result.tooWide).toEqual([])
    // Every panel can be reached by scrolling the workspace.
    await page.locator('.workspace').evaluate(e => e.scrollTo(0, e.scrollHeight))
    await expect(page.getByRole('group', { name: 'Gate', exact: true })).toBeInViewport()
  })
}

test('Gates is short by default, State runs along the bottom, and the grip and bar switch it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 760 })
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  const left = (name: string) => page.getByRole('group', { name, exact: true }).evaluate(e => e.getBoundingClientRect().left)
  expect(await left('State')).toBeLessThan(10)
  const all = await boxes(page)
  for (const a of all) for (const b of all) if (a.n < b.n) expect(overlaps(a, b), `${a.n} vs ${b.n}`).toBe(false)
  const bar = (await page.getByRole('separator', { name: 'Resize the state and results row' }).boundingBox())!
  await page.mouse.move(bar.x + bar.width / 2, bar.y + 3)
  await page.mouse.down()
  await page.mouse.move(bar.x + bar.width / 2, bar.y + 600, { steps: 6 })
  await page.mouse.up()
  expect(await left('State')).toBeGreaterThan(100)
  const grip = (await page.getByRole('separator', { name: 'Shorten the Gates panel' }).boundingBox())!
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2)
  await page.mouse.down()
  await page.mouse.move(grip.x + grip.width / 2, grip.y - 80, { steps: 6 })
  await page.mouse.up()
  expect(await left('State')).toBeLessThan(10)
})
