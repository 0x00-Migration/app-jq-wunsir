import { fs } from 'acde:fs'

const root = 'private'
const filename = 'saved-filters.json'

export async function readSavedFilters() {
  let stored
  try {
    stored = await fs.readText(root, filename)
  } catch (error) {
    if (error.code === 'ENOENT') return { values: [], version: null }
    throw error
  }

  const values = JSON.parse(stored.text)
  if (!Array.isArray(values) || values.some((value) => typeof value !== 'string')) {
    throw new Error('Saved filters must be a list of expressions.')
  }
  return { values, version: stored.version }
}

export async function updateSavedFilters(update) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { values, version } = await readSavedFilters()
    const next = update(values)
    try {
      const options = version === null ? { create: 'new' } : { ifVersion: version }
      await fs.writeFile(root, filename, JSON.stringify(next), options)
      return next
    } catch (error) {
      if (error.code !== 'EEXIST' && error.code !== 'ECONFLICT') throw error
    }
  }
  throw new Error('Saved filters changed in another window. Try again.')
}
