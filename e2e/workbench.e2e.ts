import { test, expect } from 'acdev/test'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

test('filters pasted and imported JSON, shows diagnostics and restores saved filters', async ({ acde, app, home }) => {
  const window = app!
  const input = () => window.getByRole('textbox', { name: /Input JSON|输入 JSON/ })
  const expression = () => window.getByRole('textbox', { name: /Filter expression|过滤表达式/ })
  const output = () => window.locator('#result')
  const save = () => window.getByRole('button', { name: /^(Save filter|保存表达式)$/ })
  const saved = () => window.getByRole('combobox', { name: /Saved filters|已保存的表达式/ })

  await input().fill('{"items":[7,2]}')
  await expression().fill('.items | add')
  await expect(output()).toHaveText('9', { timeout: 15_000 })
  await save().click()
  await expect(window.locator('#save-status')).toHaveText(/Filter saved|已保存表达式/)

  await window.getByRole('button', { name: /^(Pin output|固定结果)$/ }).click()
  await expression().fill('.items | length')
  await expect(output()).toHaveText('2', { timeout: 15_000 })
  await expect(window.locator('#baseline-result')).toHaveText('9')

  await expression().fill('.items |')
  await expect(window.getByRole('alert')).toContainText('syntax error', { timeout: 15_000 })

  await window.evaluate('setTimeout(() => location.reload(), 200); true')
  await expect(expression()).toHaveValue('.')
  await expect(window.locator('#saved option')).toHaveCount(2)
  await saved().selectOption('.items | add')
  await expect(expression()).toHaveValue('.items | add')

  const path = join(home, 'jq-input.json')
  await writeFile(path, '{"items":[5,8]}')
  await acde.chooseFiles([path])
  await window.getByRole('button', { name: /Open JSON file|打开 JSON 文件/ }).click()
  await expect(output()).toHaveText('13', { timeout: 15_000 })
})
