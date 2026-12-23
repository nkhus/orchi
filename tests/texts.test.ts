// What a program can check about the texts of the package. How Claude acts on them, only a try in a toy project shows.
import assert from 'node:assert/strict';
import { lstatSync, readdirSync, readFileSync, readlinkSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const files = join(import.meta.dirname, '../files');
const read = (path: string) => readFileSync(join(files, path), 'utf8');
const all = readdirSync(files, { recursive: true, encoding: 'utf8' }).filter((path) => !lstatSync(join(files, path)).isDirectory());
const texts = all.filter((path) => lstatSync(join(files, path)).isFile());

test('the texts take three pages at most', () => {
  const pages = ['.orchi/rules.md', '.orchi/long.md', '.claude/skills/orchi/SKILL.md'];
  const words = pages.flatMap((path) => read(path).split(/\s+/).filter(Boolean)).length;
  assert.ok(words <= 1500, `${words} words. Long rules go unread: take a line out before you add one.`);
});

test('the README names every file it adds to a project', () => {
  const readme = readFileSync(join(files, '../README.md'), 'utf8');
  assert.deepEqual(all.filter((path) => !readme.includes(`\`${path}\``)), []);
});

test('Claude Code can read the front matter', () => {
  for (const path of texts.filter((path) => read(path).startsWith('---\n'))) {
    // an unquoted value with a colon or a hash inside breaks it, and then all its fields are lost
    for (const line of read(path).split('---\n')[1]!.trim().split('\n')) assert.match(line, /^[\w-]+: ("[^"]*"|\w((?!: | #).)*)$/, path);
  }
});

test('the package is in English', () => {
  assert.deepEqual(texts.filter((path) => /\p{Script=Cyrillic}/u.test(read(path))), []);
});

test('the script can be run, the link leads to the notes, the rules can be read', () => {
  assert.ok(statSync(join(files, '.orchi/orchi')).mode & 0o100);
  assert.equal(readlinkSync(join(files, '.claude/rules/areas')), '../../docs/areas');
  const { deny, ask } = JSON.parse(read('.orchi/settings.json')).permissions;
  for (const rule of [...deny, ...ask]) assert.match(rule, /^(Bash|Read)\(.+\)$/);
});
