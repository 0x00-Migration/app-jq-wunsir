import { actions } from 'acde:actions'

function answer(result) {
  if ('output' in result) return { ok: true, output: { text: result.output } }
  return { error: { code: 'filter_failed', message: result.error ?? 'Filter was interrupted.' } }
}

function invalid(field) {
  return { error: { code: 'bad_args', message: `Provide a non-empty ${field} string.` } }
}

export function registerActions({ loadJson, runExpression, saveFilter }) {
  actions.handle('load_json', async (args) => {
    if (typeof args?.json !== 'string' || !args.json.trim()) return invalid('json')
    return answer(await loadJson(args.json))
  })

  actions.handle('run_filter', async (args) => {
    if (typeof args?.expression !== 'string' || !args.expression.trim()) return invalid('expression')
    return answer(await runExpression(args.expression))
  })

  actions.handle('save_filter', async (args) => {
    if (typeof args?.expression !== 'string' || !args.expression.trim()) return invalid('expression')
    if (!(await saveFilter(args.expression))) {
      return { error: { code: 'save_failed', message: 'Could not save the filter.' } }
    }
    return { ok: true, output: { expression: args.expression } }
  })
}
