import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const recipesPath = path.join(projectRoot, 'src', 'data', 'recipes.json')
const recipes = JSON.parse(await readFile(recipesPath, 'utf8'))

function inferSourceType(source) {
  if (source.sourceType) return source.sourceType
  if (source.verificationStatus === 'unverified' || source.kind === 'unconfirmed') {
    return 'unknown'
  }
  if (source.kind === 'secondary') return 'secondary'
  if (source.publisher === 'OpenAI' && typeof source.url === 'string') {
    const url = new URL(source.url)
    if (url.hostname === 'help.openai.com') return 'official-help'
    if (url.hostname === 'github.com' && url.pathname.startsWith('/openai/')) {
      return 'official-github'
    }
    return 'official'
  }
  return 'primary'
}

function inferRelatedSurfaces(recipe, source) {
  if (Array.isArray(source.relatedSurfaces) && source.relatedSurfaces.length > 0) {
    return source.relatedSurfaces
  }
  if (/github action|workflow/iu.test(`${source.title} ${source.note}`)) {
    return ['github-action']
  }
  const mapped = recipe.surfaces.map((surface) =>
    surface === 'ide-extension' ? 'ide' : surface,
  )
  return Array.from(new Set(mapped.length > 0 ? mapped : ['general']))
}

const migratedRecipes = recipes.map((recipe) => ({
  ...recipe,
  sources: recipe.sources.map((source) => ({
    ...source,
    sourceType: inferSourceType(source),
    relatedSurfaces: inferRelatedSurfaces(recipe, source),
  })),
}))

function compactStringArrays(jsonText) {
  const compactKeys = [
    'keywords',
    'aliases',
    'surfaces',
    'commands',
    'verificationConditions',
    'unverifiedPoints',
    'constraints',
    'relatedSurfaces',
  ]

  return compactKeys.reduce(
    (text, key) =>
      text.replace(
        new RegExp(`("${key}": )\\[\\n([\\s\\S]*?)\\n\\s*\\]`, 'gu'),
        (fullMatch, prefix, body) => {
          const lines = body.split('\n').map((line) => line.trim())
          if (!lines.every((line) => /^"(?:[^"\\]|\\.)*",?$/u.test(line))) {
            return fullMatch
          }
          return `${prefix}[${lines.join(' ')}]`
        },
      ),
    jsonText,
  )
}

const serializedRecipes = compactStringArrays(
  JSON.stringify(migratedRecipes, null, 2),
)
await writeFile(recipesPath, `${serializedRecipes}\n`, 'utf8')
console.log(`出典データを移行しました：${migratedRecipes.length}件の逆引き項目．`)
