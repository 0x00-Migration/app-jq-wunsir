import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const entry = resolve(process.argv[2] ?? 'src/server.js')
const { default: backend } = await import(pathToFileURL(entry).href)

async function filter(json, expression) {
  const response = await backend.fetch(new Request('http://acde.local/api/filter', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ json, expression }),
  }))
  return { status: response.status, data: await response.json() }
}

assert.deepEqual(await filter('{"items":[2,7]}', '.items | add'), {
  status: 200,
  data: { output: '9\n' },
})
assert.deepEqual(await filter('{"label":"雪"}', '.label'), {
  status: 200,
  data: { output: '"雪"\n' },
})
assert.deepEqual(await filter('[1,2]', 'empty'), {
  status: 200,
  data: { output: '' },
})
const invalidExpression = await filter('{}', '.items |')
assert.equal(invalidExpression.status, 422)
assert.match(invalidExpression.data.error, /syntax error/)
const invalidInput = await filter('{oops', '.')
assert.equal(invalidInput.status, 422)
assert.match(invalidInput.data.error, /parse error/)
const flagAsExpression = await filter('{}', '--version')
assert.equal(flagAsExpression.status, 422)

console.log('Bundled jq: filtering, UTF-8, empty output, diagnostics and argument separation passed.')
