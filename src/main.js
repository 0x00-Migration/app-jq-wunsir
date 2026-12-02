import { registerActions } from './actions.js'
import { t, translate } from './i18n.js'
import { expressionLimit, inputLimit } from './limits.js'
import { readSavedFilters, updateSavedFilters } from './saved-filters.js'

const input = document.getElementById('json')
const expression = document.getElementById('expression')
const file = document.getElementById('file')
const saved = document.getElementById('saved')
const remove = document.getElementById('remove')
const result = document.getElementById('result')
const error = document.getElementById('error')
const empty = document.getElementById('empty')
const status = document.getElementById('status')
const saveStatus = document.getElementById('save-status')
const source = document.getElementById('source')
const pin = document.getElementById('pin')
const baseline = document.getElementById('baseline')
const byteLength = (text) => new TextEncoder().encode(text).length

let timer
let currentRun
let successfulOutput = null
let inputRevision = 0

translate()
status.textContent = t('ready')

function showSaved(values, selected = '') {
  saved.replaceChildren(saved.firstElementChild)
  for (const value of values) {
    const option = document.createElement('option')
    option.value = value
    option.textContent = value
    saved.append(option)
  }
  saved.value = selected
  remove.disabled = !saved.value
}

const savedReady = readSavedFilters()
  .then(({ values }) => showSaved(values))
  .catch(() => { saveStatus.textContent = t('storageError') })

async function updateSaved(update, selected, message) {
  try {
    await savedReady
    const values = await updateSavedFilters(update)
    showSaved(values, selected)
    saveStatus.textContent = t(message)
    return true
  } catch {
    saveStatus.textContent = t('storageError')
    return false
  }
}

async function saveFilter(value) {
  if (!value.trim()) {
    saveStatus.textContent = t('missingExpression')
    return false
  }
  if (byteLength(value) > expressionLimit || value.includes('\0')) {
    saveStatus.textContent = t('tooLarge')
    return false
  }
  return updateSaved((values) => [value, ...values.filter((item) => item !== value)], value, 'savedNotice')
}

function clearOutput() {
  successfulOutput = null
  result.textContent = ''
  error.hidden = true
  empty.hidden = true
  pin.disabled = true
}

function showError(message) {
  clearOutput()
  error.textContent = message
  error.hidden = false
  status.textContent = ''
  return { error: message }
}

async function runFilter() {
  clearTimeout(timer)
  currentRun?.abort()
  clearOutput()
  const json = input.value
  const filter = expression.value
  if (!json.trim() || !filter.trim()) {
    empty.textContent = t('empty')
    empty.hidden = false
    status.textContent = t(json.trim() ? 'waiting' : 'ready')
    return { error: status.textContent }
  }
  if (byteLength(json) > inputLimit || byteLength(filter) > expressionLimit) {
    return showError(t('tooLarge'))
  }

  const controller = new AbortController()
  currentRun = controller
  status.textContent = t('running')
  try {
    const response = await fetch('/api/filter', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ json, expression: filter }),
      signal: controller.signal,
    })
    const data = await response.json()
    if (controller.signal.aborted) return { cancelled: true }
    if (!response.ok) return showError(data.error ?? t('cannotRun'))

    successfulOutput = { text: data.output, filter }
    result.textContent = data.output
    if (!data.output) {
      empty.textContent = t('noOutput')
      empty.hidden = false
    }
    pin.disabled = false
    status.textContent = t('complete')
    return { output: data.output }
  } catch {
    return controller.signal.aborted ? { cancelled: true } : showError(t('cannotRun'))
  } finally {
    if (currentRun === controller) currentRun = undefined
  }
}

function scheduleRun() {
  currentRun?.abort()
  clearTimeout(timer)
  timer = setTimeout(runFilter, 220)
}

function setInput(text, name = '') {
  inputRevision++
  input.value = text
  source.textContent = name
}

input.addEventListener('input', () => {
  inputRevision++
  source.textContent = ''
  scheduleRun()
})
expression.addEventListener('input', scheduleRun)
expression.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') void runFilter()
})
document.getElementById('run').addEventListener('click', runFilter)
document.getElementById('save').addEventListener('click', () => saveFilter(expression.value))
saved.addEventListener('change', () => {
  remove.disabled = !saved.value
  if (!saved.value) return
  expression.value = saved.value
  void runFilter()
})
remove.addEventListener('click', () => {
  const selected = saved.value
  if (selected) void updateSaved((values) => values.filter((value) => value !== selected), '', 'removedNotice')
})

async function loadFile(selected) {
  if (selected.size > inputLimit) {
    showError(t('tooLarge'))
    return
  }
  const revision = ++inputRevision
  const text = await selected.text()
  if (revision !== inputRevision) return
  setInput(text, selected.name)
  await runFilter()
}

document.getElementById('open').addEventListener('click', async () => {
  if (typeof window.showOpenFilePicker !== 'function') {
    file.click()
    return
  }
  try {
    const [handle] = await window.showOpenFilePicker()
    await loadFile(await handle.getFile())
  } catch (failure) {
    if (failure.name !== 'AbortError') showError(t('cannotRead'))
  }
})
file.addEventListener('change', async () => {
  const selected = file.files?.[0]
  file.value = ''
  if (!selected) return
  try {
    await loadFile(selected)
  } catch {
    showError(t('cannotRead'))
  }
})

document.getElementById('example').addEventListener('click', () => {
  setInput(JSON.stringify({
    orders: [
      { item: 'Tea', quantity: 3, paid: true },
      { item: 'Coffee', quantity: 1, paid: false },
      { item: 'Cocoa', quantity: 2, paid: true },
    ],
  }, null, 2))
  expression.value = '[.orders[] | select(.paid) | .item]'
  void runFilter()
})

pin.addEventListener('click', () => {
  if (!successfulOutput) return
  document.getElementById('baseline-expression').textContent = successfulOutput.filter
  document.getElementById('baseline-result').textContent = successfulOutput.text || t('noOutput')
  baseline.hidden = false
})
document.getElementById('unpin').addEventListener('click', () => { baseline.hidden = true })

registerActions({
  loadJson: async (json) => {
    if (byteLength(json) > inputLimit) return { error: t('tooLarge') }
    setInput(json)
    return runFilter()
  },
  runExpression: (filter) => {
    expression.value = filter
    return runFilter()
  },
  saveFilter,
})
