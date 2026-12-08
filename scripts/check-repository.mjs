import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve, relative, isAbsolute } from 'node:path';

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  encoding: 'utf8',
}).trim();
const tracked = execFileSync('git', ['ls-files', '-z'], {
  cwd: root,
  encoding: 'utf8',
})
  .split('\0')
  .filter(Boolean);
const required = [
  'README.md',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'LICENSE',
  'docs/architecture.md',
  'docs/business-rules.md',
  'docs/api.md',
  'docs/integration-guide.md',
  'docs/known-limitations.md',
  'docs/development/coding-style.md',
  'docs/development/documentation-style.md',
  'docs/development/build-and-test.md',
];
const errors = [];
for (const path of required) {
  if (!tracked.includes(path) || !existsSync(resolve(root, path))) {
    errors.push(`Missing tracked foundation file: ${path}`);
  }
}

const documents = tracked.filter(
  (path) => path.endsWith('.md') && !path.split('/').includes('fixtures'),
);
for (const path of documents) {
  if (!existsSync(resolve(root, path))) {
    errors.push(`Missing tracked Markdown: ${path}`);
    continue;
  }
  const content = readFileSync(resolve(root, path), 'utf8');
  if (content.startsWith('\uFEFF') || content.includes('\r') || !content.endsWith('\n')) {
    errors.push(`Expected UTF-8 without BOM, LF and final newline: ${path}`);
  }
  // Check ordinary inline links outside fenced code. Anchors, external URLs
  // and other Markdown link syntax are outside this lightweight check.
  let fence = null;
  for (const line of content.split('\n')) {
    const marker = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = null;
      continue;
    }
    if (fence) continue;
    for (const match of line.matchAll(/\[[^\]]+\]\(([^\s)]+)\)/g)) {
      const target = match[1].split('#')[0];
      if (!target || /^[a-z][a-z\d+.-]*:/i.test(target) || target.startsWith('//')) continue;
      try {
        const destination = resolve(root, dirname(path), decodeURIComponent(target));
        const location = relative(root, destination);
        const outside =
          location === '..' ||
          location.startsWith('../') ||
          location.startsWith('..\\') ||
          isAbsolute(location);
        if (outside || !existsSync(destination))
          errors.push(`Invalid local link: ${path} -> ${target}`);
      } catch {
        errors.push(`Invalid link encoding: ${path} -> ${target}`);
      }
    }
  }
}
if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log(`Repository checks passed (${documents.length} Markdown files).`);
}
