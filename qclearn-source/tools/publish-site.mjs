// Builds the site and copies it into <site-repo>/qclearn, ready to commit there.
// Usage: npm run publish-site -- <path to the site repo>
import { execSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'

const target = process.argv[2]
if (!target || !existsSync(join(target, '.git'))) {
  console.error('Usage: npm run publish-site -- <path to the site repo (a git clone)>')
  process.exit(1)
}
const root = resolve(import.meta.dirname, '..')
execSync('npm run build -w qclearn-web', { cwd: root, stdio: 'inherit' })
const out = join(resolve(target), 'qclearn')
rmSync(out, { recursive: true, force: true })
cpSync(join(root, 'apps/web/dist'), out, { recursive: true })
console.log(`Copied the build to ${out}. Review, then commit and push that repo.`)
