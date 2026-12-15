import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST_DIR = path.join(ROOT, 'dist')
const SRC_STYLES = path.join(ROOT, 'src', 'styles')
const DIST_STYLES = path.join(DIST_DIR, 'styles')

fs.rmSync(DIST_DIR, { recursive: true, force: true })

const tscBin = path.join(ROOT, 'node_modules', '.bin', process.platform === 'win32' ? 'tsc.cmd' : 'tsc')
execFileSync(tscBin, ['-p', path.join(ROOT, 'tsconfig.build.json')], {
	cwd: ROOT,
	stdio: 'inherit'
})
execFileSync(tscBin, ['-p', path.join(ROOT, 'tsconfig.cli.build.json')], {
	cwd: ROOT,
	stdio: 'inherit'
})

fs.mkdirSync(DIST_STYLES, { recursive: true })
for (const entry of fs.readdirSync(SRC_STYLES)) {
	if (entry.endsWith('.css')) {
		fs.copyFileSync(path.join(SRC_STYLES, entry), path.join(DIST_STYLES, entry))
	}
}

for (const entry of ['index.js', 'router.js', 'intl.js']) {
	const filePath = path.join(DIST_DIR, entry)
	const content = fs.readFileSync(filePath, 'utf8')
	if (!content.startsWith('"use client";') && !content.startsWith("'use client';")) {
		throw new Error(`Expected "use client" directive at top of ${filePath}`)
	}
}

for (const entry of ['cli/nuage-i18n-types.js', 'cli/nuage-i18n-verify.js']) {
	const filePath = path.join(DIST_DIR, entry)
	const content = fs.readFileSync(filePath, 'utf8')
	if (!content.startsWith('#!/usr/bin/env node\n')) {
		throw new Error(`Expected node shebang at top of ${filePath}`)
	}
	fs.chmodSync(filePath, 0o755)
}

console.log('Built @nuage/ui into dist/')
