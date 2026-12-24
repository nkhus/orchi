// Runs .orchi/orchi for real: real Git, a bare repository as the server, `gh` replaced by tests/gh.ts.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, test, type TestContext } from 'node:test';

const here = import.meta.dirname;
type Result = { code: number; out: string };

function run(cwd: string, env: NodeJS.ProcessEnv, command: string, ...args: string[]): Promise<Result> {
  return new Promise((done) => {
    execFile(command, args, { cwd, env, timeout: 60_000 }, (error, stdout, stderr) => {
      done({ code: error ? (typeof error.code === 'number' ? error.code : 99) : 0, out: (stdout + stderr).trim() });
    });
  });
}

const SUM = 'export const total = (a) => a.reduce((x, y) => x + y, 0);\n';
const SUM_TEST = "import { test } from 'node:test'; import assert from 'node:assert';\nimport { total } from './sum.mjs';\ntest('total', () => assert.equal(total([1, 2]), 3));\n";

class Lab {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'orchi-test-')));
  hub = join(this.dir, 'hub.git');
  main: string;
  env: NodeJS.ProcessEnv;
  issues: Record<string, object> = {};

  constructor(t: TestContext, main = 'main') {
    this.main = main;
    this.env = {
      ...process.env, PATH: `${this.dir}/bin:${dirname(process.execPath)}:${process.env.PATH}`, GH_STATE: this.dir, GH_HUB: this.hub,
      GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_TERMINAL_PROMPT: '0', NODE_TEST_CONTEXT: undefined,
      GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'user.useConfigOnly', GIT_CONFIG_VALUE_0: 'true', // macOS guesses a missing name, a clean Linux refuses
    };
    mkdirSync(join(this.dir, 'bin'));
    writeFileSync(join(this.dir, 'bin/gh'), `#!/bin/sh\nexec "${process.execPath}" "${here}/gh.ts" "$@"\n`);
    chmodSync(join(this.dir, 'bin/gh'), 0o755);
    t.after(() => rmSync(this.dir, { recursive: true, force: true }));
  }

  // The project: one function, one test, one open issue #7 by its owner Ann, and other issues around it.
  async start(checks: string | null = 'node --test\n'): Promise<string> {
    this.save('ann');
    this.issue(7, 'Discounts'); this.issue(8, 'Report'); this.issue(9, 'Stranger wish', { author: 'eve' });
    await run(this.dir, this.env, 'git', 'init', '-q', '--bare', '-b', this.main, this.hub);
    const seed = await this.clone('seed', 'Ann', this.main);
    cpSync(join(here, '../files/.orchi/orchi'), join(seed, '.orchi/orchi'));
    await this.commit(seed, { 'sum.mjs': SUM, 'sum.test.mjs': SUM_TEST, ...(checks ? { '.orchi/checks': checks } : {}) }, 'start');
    await this.git(seed, 'push', '-q', 'origin', `HEAD:${this.main}`);
    return this.clone('ann', 'Ann');
  }

  save(me: string): void {
    writeFileSync(join(this.dir, 'db.json'), JSON.stringify({ me, people: { ann: 'admin', bob: 'write', eve: 'read' }, issues: this.issues }));
  }
  issue(n: number, title: string, more: object = {}): void {
    this.issues[n] = { body: '', state: 'open', author: 'ann', assignees: [], ...this.issues[n], title, ...more };
    this.save('ann');
  }
  names(n: number): string[] {
    return JSON.parse(readFileSync(join(this.dir, 'db.json'), 'utf8')).issues[n].assignees;
  }

  async clone(name: string, person: string, fresh?: string): Promise<string> {
    const dir = join(this.dir, name);
    await run(this.dir, this.env, 'git', 'clone', '-q', this.hub, dir);
    if (fresh) await this.git(dir, 'switch', '-q', '-C', fresh);
    await this.git(dir, 'config', 'user.name', person);
    await this.git(dir, 'config', 'user.email', `${person.toLowerCase()}@example.invalid`);
    return dir;
  }
  async git(dir: string, ...args: string[]): Promise<string> {
    const r = await run(dir, this.env, 'git', ...args);
    assert.equal(r.code, 0, `git ${args.join(' ')}: ${r.out}`);
    return r.out;
  }
  async commit(dir: string, files: Record<string, string>, message: string): Promise<string> {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    await this.git(dir, 'add', '-A');
    await this.git(dir, 'commit', '-q', '-m', message);
    return this.git(dir, 'rev-parse', 'HEAD');
  }
  orchi(dir: string, ...args: string[]): Promise<Result> {
    return run(dir, this.env, './.orchi/orchi', ...args);
  }
  // Takes the issue in a folder of its own, commits the files, pushes them and notes the review in the card.
  async work(n: number, files: Record<string, string>, reviewed = true): Promise<string> {
    if (!this.issues[n]) this.issue(n, `Work ${n}`);
    const dir = await this.clone(`work-${n}`, 'Ann');
    const taken = await this.orchi(dir, 'take', String(n));
    assert.equal(taken.code, 0, taken.out);
    await this.change(n, dir, files, reviewed);
    return dir;
  }
  async change(n: number, dir: string, files: Record<string, string>, reviewed = true): Promise<string> {
    const head = await this.commit(dir, files, `change ${n}`);
    await this.git(dir, 'push', '-q', 'origin', `HEAD:work/${n}`);
    if (reviewed) this.issue(n, `Work ${n}`, { body: `The goal.\n\nReviewed: \`${head}\`\n` });
    return head;
  }
  files(branch = this.main): Promise<string> { return this.git(this.hub, 'ls-tree', '-r', '--name-only', branch); }
  head(branch = this.main): Promise<string> { return this.git(this.hub, 'rev-parse', branch); }
  branches(): Promise<string> { return this.git(this.hub, 'for-each-ref', '--format=%(refname:short)', 'refs/heads'); }

  // The command refuses with this code and these words, and the main branch stays as it was.
  async refuses(dir: string, code: number, words: RegExp, ...args: string[]): Promise<void> {
    const before = await this.head();
    const r = await this.orchi(dir, ...args);
    assert.equal(r.code, code, r.out);
    assert.match(r.out, words);
    assert.equal(await this.head(), before);
  }
  async merges(dir: string, n: number): Promise<void> {
    const r = await this.orchi(dir, 'merge', String(n));
    assert.equal(r.code, 0, r.out);
    assert.equal(await this.git(this.hub, 'log', '-1', '--format=%s', this.main), `Work ${n} (#${n})`);
  }
}

describe('take', { concurrency: true }, () => {
  test('reserves a free issue: the branch, the folder and the name', async (t) => {
    const lab = new Lab(t); const ann = await lab.start();
    const r = await lab.orchi(ann, 'take', '7');
    assert.equal(r.code, 0, r.out);
    assert.match(await lab.branches(), /work\/7/);
    assert.equal(await lab.git(ann, 'branch', '--show-current'), 'work/7');
    assert.deepEqual(lab.names(7), ['ann']);
    const again = await lab.orchi(ann, 'take', '7');
    assert.equal(again.code, 0); assert.match(again.out, /already yours/);
  });

  test('signs what it commits when the person signs their commits', async (t) => {
    const lab = new Lab(t); const dir = await lab.start();
    writeFileSync(join(lab.dir, 'bin/sign'), '#!/bin/sh\ncat >/dev/null; echo "[GNUPG:] SIG_CREATED " >&2; echo signature\n', { mode: 0o755 });
    await lab.git(dir, 'config', 'gpg.program', join(lab.dir, 'bin/sign')); await lab.git(dir, 'config', 'commit.gpgsign', 'true');
    assert.equal((await lab.orchi(dir, 'take', '7')).code, 0);
    assert.match(await lab.git(lab.hub, 'cat-file', 'commit', 'work/7'), /^gpgsig signature/m);
  });

  test('refuses a taken issue and says who has it', async (t) => {
    const lab = new Lab(t); const ann = await lab.start(); const bob = await lab.clone('bob', 'Bob');
    await lab.orchi(ann, 'take', '7');
    const r = await lab.orchi(bob, 'take', '7');
    assert.equal(r.code, 1);
    assert.match(r.out, /#7 is taken: Ann[^]*a person decided so/);
    assert.equal(await lab.git(bob, 'branch', '--show-current'), 'main');
    // the same person has gone on from another folder
    const other = await lab.clone('other', 'Ann'); await lab.git(other, 'switch', '-q', 'work/7');
    await lab.commit(other, { 'late.mjs': '1;\n' }, 'late'); await lab.git(other, 'push', '-q', 'origin', 'work/7');
    await lab.refuses(ann, 1, /#7 is taken: Ann[^]*git pull --ff-only origin work\/7/, 'take', '7');
  });

  test('gives out only open issues by people who may change the repository', async (t) => {
    const lab = new Lab(t); const ann = await lab.start();
    lab.issue(10, 'Done', { state: 'closed' }); lab.issue(11, 'A pull request', { pull: true });
    await lab.refuses(ann, 1, /written by eve/, 'take', '9');
    await lab.refuses(ann, 2, /#10 is closed/, 'take', '10');
    await lab.refuses(ann, 2, /#11 is a pull request/, 'take', '11');
    await lab.refuses(ann, 3, /did not show issue #99/, 'take', '99');
    await lab.refuses(ann, 2, /number of the issue/, 'take', 'seven');
    await lab.refuses(ann, 2, /take, release, merge/, 'start', '7');
    assert.equal(await lab.branches(), 'main');
  });

  test('does nothing when GitHub is out of reach or does not accept the branch', async (t) => {
    const lab = new Lab(t); const ann = await lab.start();
    lab.env.GH_DOWN = '1';
    await lab.refuses(ann, 3, /did not show issue #7/, 'take', '7');
    delete lab.env.GH_DOWN;
    writeFileSync(join(lab.hub, 'hooks/update'), '#!/bin/sh\necho "no new branches here"; exit 1\n', { mode: 0o755 });
    await lab.refuses(ann, 3, /no new branches here/, 'take', '7');
    assert.equal(await lab.branches(), 'main');
  });

  test('does not call an issue yours when somebody else has taken it since', async (t) => {
    const lab = new Lab(t); const ann = await lab.start(); const bob = await lab.clone('bob', 'Bob'); const side = join(lab.dir, 'side');
    await lab.orchi(ann, 'take', '7');
    await lab.git(ann, 'worktree', 'add', '-q', '--detach', side, 'origin/main');
    assert.equal((await lab.orchi(side, 'release', '7')).code, 0); // the first folder is still on work/7
    assert.equal((await lab.orchi(bob, 'take', '7')).code, 0);
    await lab.refuses(ann, 1, /#7 is taken: Bob/, 'take', '7');
  });

  test('leaves alone a folder with other work and changes that are nowhere else', async (t) => {
    const lab = new Lab(t); await lab.start();
    const dir = await lab.work(7, { 'one.mjs': '1;\n' });
    await lab.refuses(dir, 1, /on work\/7[^]*worktree/, 'take', '8');
    await lab.merges(dir, 7);
    await lab.git(lab.hub, 'update-ref', '-d', 'refs/heads/work/7'); // GitHub can remove a merged branch by itself
    const next = await lab.commit(dir, { 'two.mjs': '2;\n' }, 'the next piece, not pushed yet');
    await lab.refuses(dir, 1, /not in main/, 'take', '7');
    assert.equal((await lab.orchi(dir, 'take', '8')).code, 0); // nobody works on 7 any more, its changes stay in their branch
    assert.equal(await lab.git(dir, 'rev-parse', 'work/7'), next);
  });

  test('of five sessions at once exactly one gets the issue', async (t) => {
    const lab = new Lab(t); const ann = await lab.start(); const bob = await lab.clone('bob', 'Bob');
    const sessions = [ann, bob];
    for (const i of [1, 2, 3]) { // sessions of one person are worktrees of one repository
      await lab.git(ann, 'worktree', 'add', '-q', '--detach', join(lab.dir, `ann-${i}`), 'origin/main');
      sessions.push(join(lab.dir, `ann-${i}`));
    }
    for (let n = 20; n < 26; n++) {
      lab.issue(n, `Work ${n}`);
      // something new on the server makes simultaneous fetches in one repository collide
      await lab.commit(join(lab.dir, 'seed'), { 'news.txt': `${n}` }, 'news'); await lab.git(join(lab.dir, 'seed'), 'push', '-q', 'origin', 'HEAD:main');
      const results = await Promise.all(sessions.map((dir) => lab.orchi(dir, 'take', String(n))));
      assert.deepEqual(results.map((r) => r.code).sort(), [0, 1, 1, 1, 1], results.map((r) => r.out).join('\n---\n'));
      for (const dir of sessions) await lab.git(dir, 'switch', '-q', '--detach', 'origin/main'); // the next round starts with free folders
    }
  });
});

describe('release', { concurrency: true }, () => {
  test('gives an untouched issue back, also from a worktree next to the main folder', async (t) => {
    const lab = new Lab(t); const ann = await lab.start(); const side = join(lab.dir, 'side');
    await lab.git(ann, 'worktree', 'add', '-q', '--detach', side, 'origin/main');
    assert.equal((await lab.orchi(side, 'take', '7')).code, 0);
    const r = await lab.orchi(side, 'release', '7');
    assert.equal(r.code, 0, r.out);
    assert.equal(await lab.branches(), 'main'); assert.deepEqual(lab.names(7), []);
    assert.doesNotMatch(await lab.git(ann, 'branch'), /work\/7/);
    assert.equal((await lab.orchi(side, 'take', '7')).code, 0);
    assert.equal((await lab.orchi(side, 'release', '8')).code, 1);
  });

  test('keeps the work of another person and changes that are not merged', async (t) => {
    const lab = new Lab(t); const ann = await lab.start(); const bob = await lab.clone('bob', 'Bob');
    await lab.orchi(ann, 'take', '8'); const draft = await lab.commit(ann, { 'draft.mjs': '0;\n' }, 'not pushed');
    await lab.refuses(ann, 1, /not in main/, 'release', '8');
    assert.equal(await lab.git(ann, 'rev-parse', 'work/8'), draft);
    const dir = await lab.work(7, { 'one.mjs': '1;\n' });
    await lab.refuses(bob, 1, /belongs to Ann/, 'release', '7');
    await lab.refuses(dir, 1, /not in main/, 'release', '7');
    await lab.merges(dir, 7);
    await lab.change(7, dir, { 'two.mjs': '2;\n' }); // the second piece of the same work, one commit after the merge
    await lab.refuses(dir, 1, /not in main/, 'release', '7');
    assert.match(await lab.branches(), /work\/7/);
    const r = await lab.orchi(dir, 'release', '7', '--force');
    assert.equal(r.code, 0, r.out); assert.doesNotMatch(await lab.branches(), /work\/7/);
  });

  test('does not remove a branch that changes at that very moment', async (t) => {
    const lab = new Lab(t); const ann = await lab.start(); await lab.orchi(ann, 'take', '7');
    const other = await lab.clone('other', 'Ann'); await lab.git(other, 'switch', '-q', 'work/7'); await lab.commit(other, { 'late.mjs': '1;\n' }, 'late');
    const git = (await run(lab.dir, process.env, 'which', 'git')).out;
    writeFileSync(join(lab.dir, 'bin/git'), `#!/bin/sh\ncase "$*" in *" :refs/heads/work/7") ${git} -C ${other} push -q origin work/7;; esac\nexec ${git} "$@"\n`, { mode: 0o755 });
    await lab.refuses(ann, 3, /nothing was removed/, 'release', '7');
    assert.equal(await lab.git(lab.hub, 'log', '-1', '--format=%s', 'work/7'), 'late');
  });

  test('after the work is done removes the branch and leaves the name', async (t) => {
    const lab = new Lab(t); await lab.start();
    const dir = await lab.work(7, { 'one.mjs': '1;\n' });
    await lab.merges(dir, 7);
    lab.issue(7, 'Work 7', { state: 'closed', assignees: ['ann'] });
    const r = await lab.orchi(dir, 'release', '7');
    assert.equal(r.code, 0, r.out); assert.equal(await lab.branches(), 'main'); assert.deepEqual(lab.names(7), ['ann']);
  });
});

describe('merge', { concurrency: true }, () => {
  test('merges a reviewed change that passes the checks and leaves the folder alone', async (t) => {
    const lab = new Lab(t); await lab.start('node --test\ngit -c core.hooksPath=/dev/null commit -q --allow-empty -m "made by a check"\n');
    const dir = await lab.work(7, { 'one.mjs': '1;\n' });
    writeFileSync(join(dir, 'draft.txt'), 'not committed');
    for (const hook of ['commit-msg', 'prepare-commit-msg']) { // they are for the commits of people
      writeFileSync(join(dir, '.git/hooks', hook), '#!/bin/sh\necho "feat: or fix: is missing"; exit 1\n', { mode: 0o755 });
    }
    await lab.merges(dir, 7);
    assert.match(await lab.files(), /one\.mjs/); assert.ok(existsSync(join(dir, 'draft.txt')));
    assert.equal(await lab.git(dir, 'branch', '--show-current'), 'work/7');
    assert.equal((await lab.git(dir, 'worktree', 'list')).split('\n').length, 1);
    await lab.refuses(dir, 1, /already in main/, 'merge', '7');
    await lab.refuses(dir, 2, /no branch work\/8/, 'merge', '8');
  });

  test('refuses a commit nobody has reviewed and an issue that is closed', async (t) => {
    const lab = new Lab(t); await lab.start();
    const dir = await lab.work(7, { 'one.mjs': '1;\n' }, false);
    await lab.refuses(dir, 1, /nobody has reviewed/, 'merge', '7');
    await lab.change(7, dir, { 'one.mjs': '2;\n' });
    lab.issue(7, 'Work 7', { state: 'closed' });
    await lab.refuses(dir, 1, /#7 is closed/, 'merge', '7');
    lab.issue(7, 'Work 7', { state: 'open' });
    await lab.change(7, dir, { 'one.mjs': '3;\n' }, false);
    await lab.refuses(dir, 1, /nobody has reviewed/, 'merge', '7');
  });

  test('refuses when the checks fail, with the list taken from main', async (t) => {
    const lab = new Lab(t); await lab.start();
    const dir = await lab.work(7, { 'sum.mjs': 'export const total = () => 0;\n', '.orchi/checks': 'true\n' });
    await lab.refuses(dir, 1, /check failed/, 'merge', '7');
    // a check that does not work must not get into main: it would stop everybody
    await lab.change(7, dir, { 'sum.mjs': SUM, '.orchi/checks': 'node --test\nno-such-command\n' });
    await lab.refuses(dir, 1, /no-such-command/, 'merge', '7');
    // a new step can prepare what the old checks need
    await lab.change(7, dir, { 'gen.mjs': "import { writeFileSync } from 'node:fs';\nwriteFileSync('made.mjs', '');\n", 'made.test.mjs': "import './made.mjs';\n", '.orchi/checks': 'node gen.mjs\nnode --test\n' });
    await lab.merges(dir, 7);
    await lab.change(7, dir, { 'made.test.mjs': "import './nowhere.mjs';\n", '.orchi/checks': 'node --test sum.test.mjs\n' });
    await lab.refuses(dir, 1, /still in the list of main[^]*check failed.*node --test$/, 'merge', '7');
  });

  test('refuses when there are no checks or a check itself is broken', async (t) => {
    const none = new Lab(t); await none.start(null);
    assert.match((await none.orchi(await none.clone('bob', 'Bob'), 'take', '8')).out, /#8 is yours[^]*no \.orchi\/checks/);
    const first = await none.work(7, { 'one.mjs': '1;\n' });
    await none.refuses(first, 1, /no \.orchi\/checks/, 'merge', '7');
    await none.change(7, first, { '.orchi/checks': 'node --test\n', 'sum.mjs': 'export const total = () => 0;\n' });
    await none.refuses(first, 1, /check failed/, 'merge', '7');
    await none.change(7, first, { 'sum.mjs': SUM }); // the first list comes with its change
    await none.merges(first, 7);
  });

  test('refuses when any line of the list fails, whatever comes after it', async (t) => {
    for (const line of ['no-such-command', 'cd nowhere && node --test', 'false | cat', '# only a note']) {
      const lab = new Lab(t); await lab.start(line.startsWith('#') ? `${line}\n` : `# the checks\ncat\n${line} \ntrue\n`);
      const words = line.startsWith('#') ? /no \.orchi\/checks/ : new RegExp(`^(?![^]*still in the list)[^]*check failed.*${line.replace('|', '\\|')}`);
      await lab.refuses(await lab.work(7, { 'one.mjs': '1;\n' }), 1, words, 'merge', '7');
    }
  });

  test('refuses two changes that are right alone and wrong together', async (t) => {
    const lab = new Lab(t); await lab.start();
    const rename = await lab.work(7, { 'sum.mjs': SUM.replace('total', 'sum'), 'sum.test.mjs': SUM_TEST.replaceAll('total', 'sum') });
    const use = await lab.work(8, { 'use.test.mjs': SUM_TEST });
    await lab.merges(rename, 7);
    await lab.refuses(use, 1, /check failed/, 'merge', '8');
  });

  test('refuses a conflict and names the file', async (t) => {
    const lab = new Lab(t); await lab.start();
    const one = await lab.work(7, { 'one.mjs': '1;\n' }); const two = await lab.work(8, { 'one.mjs': '2;\n' });
    await lab.merges(one, 7);
    await lab.refuses(two, 1, /one\.mjs/, 'merge', '8');
  });

  test('refuses when main moved during the checks, and merges on the next try', async (t) => {
    const lab = new Lab(t); await lab.start('if [ ! -f late.txt ]; then sleep 3; fi\nnode --test\n');
    const dir = await lab.work(7, { 'one.mjs': '1;\n' }); const seed = join(lab.dir, 'seed');
    const slow = lab.orchi(dir, 'merge', '7');
    await new Promise((done) => setTimeout(done, 1500));
    await lab.commit(seed, { 'late.txt': 'x' }, 'late'); await lab.git(seed, 'push', '-q', 'origin', 'HEAD:main');
    const r = await slow;
    assert.equal(r.code, 1, r.out); assert.match(r.out, /run this command again/); assert.doesNotMatch(await lab.files(), /one\.mjs/);
    await lab.merges(dir, 7);
  });

  test('refuses notes that name a removed file or are too long', async (t) => {
    const lab = new Lab(t); await lab.start();
    const words = (n: number) => 'word '.repeat(n);
    await lab.merges(await lab.work(7, { 'docs/areas/sum.md': `The total comes from \`sum.mjs\`: agreed on 3 May. ${words(900)}` }), 7);
    await lab.refuses(await lab.work(8, { 'docs/areas/ui/long.md': words(1001) }), 1, /long\.md is longer/, 'merge', '8');
    const seed = join(lab.dir, 'seed'); // a long page that was there before stops nobody
    await lab.git(seed, 'pull', '-q', '--no-rebase'); await lab.commit(seed, { 'docs/areas/old.md': words(1001) }, 'old'); await lab.git(seed, 'push', '-q', 'origin', 'HEAD:main');
    const dir = await lab.work(12, { 'new.mjs': '1;\n' });
    await lab.git(dir, 'mv', 'sum.mjs', 'add.mjs');
    await lab.change(12, dir, { 'sum.test.mjs': SUM_TEST.replace('sum.mjs', 'add.mjs') });
    await lab.refuses(dir, 1, /docs\/areas\/sum\.md[^]*names sum\.mjs/, 'merge', '12');
    await lab.change(12, dir, { 'docs/areas/sum.md': 'The total comes from `add.mjs`: agreed on 3 May.' });
    await lab.merges(dir, 12);
  });

  test('lets GitHub merge the pull request when it protects main', async (t) => {
    const lab = new Lab(t); await lab.start();
    const dir = await lab.work(7, { 'one.mjs': '1;\n' });
    writeFileSync(join(lab.hub, 'hooks/update'), '#!/bin/sh\n[ "$1" != refs/heads/main ] || { echo "protected branch"; exit 1; }\n', { mode: 0o755 });
    lab.env.GH_PR_REFUSED = '1';
    await lab.refuses(dir, 1, /protected branch[^]*policy prohibits[^]*neither/, 'merge', '7');
    delete lab.env.GH_PR_REFUSED;
    const r = await lab.orchi(dir, 'merge', '7');
    assert.equal(r.code, 0, r.out); assert.match(await lab.files(), /one\.mjs/);
  });

  test('works when the main branch has another name', async (t) => {
    const lab = new Lab(t, 'trunk'); await lab.start();
    const dir = await lab.work(7, { 'one.mjs': '1;\n' });
    // the folder can remember a name that is gone, and have a branch of its own with a confusing one
    await lab.git(dir, 'branch', 'origin/trunk'); await lab.git(dir, 'config', 'remote.origin.followRemoteHEAD', 'never'); await lab.git(dir, 'symbolic-ref', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/gone');
    await lab.merges(dir, 7);
    assert.match(await lab.files(), /one\.mjs/);
  });
});
