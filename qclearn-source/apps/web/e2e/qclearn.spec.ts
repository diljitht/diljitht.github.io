import { expect, test, type Locator, type Page } from '@playwright/test'

async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 })
  await page.mouse.up()
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test('drag gates and run: the results show a Bell pair', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => m.type() === 'error' && errors.push(m.text()))
  await page.goto('/')

  await drag(page, button(page, 'Hadamard'), button(page, 'wire q0 column 0'))
  await drag(page, button(page, 'Controlled NOT'), button(page, 'wire q0 column 1'))
  await expect(button(page, 'H gate on q0')).toBeVisible()
  await expect(button(page, 'CX gate on q0, q1')).toBeVisible()

  await button(page, 'Run').click()
  const results = page.getByRole('region', { name: 'Results' })
  await expect(results.getByRole('rowheader', { name: '00' }).first()).toBeVisible()
  const keys = await results.getByRole('rowheader').allTextContents()
  expect([...new Set(keys)].sort()).toEqual(['00', '11'])
  await page.screenshot({ path: info.outputPath('light.png') })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.screenshot({ path: info.outputPath('dark.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: info.outputPath('phone.png'), fullPage: true })
  await page.setViewportSize({ width: 1400, height: 900 })

  expect(errors).toEqual([])
})

test('dragging a control down reconnects the gate, and a placed gate can be moved', async ({ page }) => {
  await page.goto('/')
  await drag(page, button(page, 'Controlled NOT'), button(page, 'wire q0 column 0'))
  await drag(page, button(page, 'CX gate on q0, q1'), button(page, 'wire q1 column 0'))
  await expect(button(page, 'CX gate on q1, q0')).toBeVisible()
  await drag(page, button(page, 'Pauli X'), button(page, 'wire q0 column 2'))
  await drag(page, button(page, 'X gate on q0'), button(page, 'wire q1 column 4'))
  await expect(button(page, 'X gate on q1')).toBeVisible()
})

test('the website stops at 8 wires', async ({ page }) => {
  await page.goto('/')
  for (let i = 0; i < 6; i++) await button(page, 'Add wire').click()
  await expect(button(page, 'wire q7 column 0')).toBeVisible()
  await expect(button(page, 'Add wire')).toBeDisabled()
  await expect(button(page, 'wire q8 column 0')).toHaveCount(0)
})

test('the largest circuit stays quick to edit, and far columns can be reached', async ({ page }) => {
  const items = Array.from({ length: 999 }, (_, i) => ({ id: `${i}`, column: i, name: 'x', wires: [0], params: [] }))
  await page.addInitScript(
    text => localStorage.setItem('qclearn', text),
    JSON.stringify({ format: 'qclearn', version: 1, qubits: 8, items }),
  )
  await page.goto('/')
  await button(page, 'Hadamard').click()
  const started = Date.now()
  await button(page, 'wire q1 column 0').click()
  await expect(button(page, 'H gate on q1')).toBeVisible()
  const elapsed = Date.now() - started
  console.log(`placing a gate in the largest circuit took ${elapsed} ms`)
  expect(elapsed).toBeLessThan(500)

  await page.locator('.scroller').evaluate(e => (e.scrollLeft = 900 * 56))
  await expect(button(page, 'wire q2 column 901')).toBeVisible()
  await expect(button(page, 'X gate on q0').first()).toBeAttached()
})

test('the state probe shows a typeset Dirac state and a Q-sphere for a Bell pair', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.state-panel')).toHaveCount(0)
  await button(page, 'Hadamard').click()
  await button(page, 'wire q0 column 0').click()
  await button(page, 'Controlled NOT').click()
  await button(page, 'wire q0 column 1').click()
  await button(page, 'Show the state before column 2').click()
  await expect(page.getByTestId('dirac-text')).toHaveText('0.707|00⟩ + 0.707|11⟩')
  await expect(page.locator('.dirac-math mjx-container')).toBeVisible({ timeout: 15000 })
  await expect(page.locator('.sphere-dot')).toHaveCount(2)
})
