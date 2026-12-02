import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { expressionLimit, inputLimit } from './limits.js'

const vendor = new URL('../vendor/jq/', import.meta.url)
const executable = fileURLToPath(new URL(
  process.platform === 'win32' ? 'jq-windows-amd64.exe' : 'jq-linux-amd64',
  vendor,
))
const moduleDirectory = fileURLToPath(vendor)

function runJq(json, expression, signal) {
  return new Promise((resolve) => {
    const child = execFile(
      executable,
      ['-M', '-b', '-L', moduleDirectory, '--', expression],
      {
        env: {},
        encoding: 'utf8',
        maxBuffer: 4 * 1024 * 1024,
        signal,
        timeout: 5000,
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (!error) {
          resolve(Response.json({ output: stdout }))
          return
        }
        if (signal.aborted) {
          resolve(Response.json({ error: 'Filter was cancelled.' }, { status: 408 }))
          return
        }
        if (error.killed || error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER') {
          resolve(Response.json({ error: 'jq exceeded the time or output limit.' }, { status: 422 }))
          return
        }
        if (typeof error.code === 'number') {
          resolve(Response.json({ error: stderr.trim() || 'jq could not process this input.' }, { status: 422 }))
          return
        }
        console.error('Could not start the bundled jq executable:', error.code ?? error.name)
        resolve(Response.json({ error: 'Could not start the bundled jq executable.' }, { status: 503 }))
      },
    )
    child.stdin?.on('error', () => {})
    child.stdin?.end(json)
  })
}

export default {
  async fetch(request) {
    if (new URL(request.url).pathname !== '/api/filter') {
      return new Response('Not found', { status: 404 })
    }
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } })
    }

    const payload = await request.json().catch(() => null)
    const { json, expression } = payload ?? {}
    if (typeof json !== 'string' || typeof expression !== 'string' || !expression.trim() || expression.includes('\0')) {
      return Response.json({ error: 'Enter JSON and a jq filter expression.' }, { status: 400 })
    }
    if (Buffer.byteLength(json) > inputLimit || Buffer.byteLength(expression) > expressionLimit) {
      return Response.json({ error: 'Use a JSON input under 2 MiB and a filter under 8 KiB.' }, { status: 413 })
    }
    return runJq(json, expression, request.signal)
  },
}
