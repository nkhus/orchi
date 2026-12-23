// A stand-in for the `gh` command: issues and people live in $GH_STATE/db.json, the "server" is the bare repository $GH_HUB.
import { execFileSync } from 'node:child_process';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';

type Issue = { title: string; body: string; state: 'open' | 'closed'; author: string; assignees: string[]; pull?: boolean };
type Db = { me: string; people: Record<string, string>; issues: Record<string, Issue> };

const file = `${process.env.GH_STATE}/db.json`;
const db: Db = JSON.parse(readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const option = (name: string) => args[args.indexOf(name) + 1] ?? '';

function print(data: unknown): void {
  process.stdout.write(execFileSync('jq', ['-r', option('--jq')], { input: JSON.stringify(data) }));
}
function fail(message: string): never {
  console.error(message);
  process.exit(1);
}
const issue = (n: string): Issue => db.issues[n] ?? fail(`gh: Not Found (HTTP 404)`);

if (process.env.GH_DOWN) fail('error connecting to api.github.com');
const path = args.find((a) => a.startsWith('repos/')) ?? '';
const one = path.match(/issues\/(\d+)$/)?.[1];
const person = path.match(/collaborators\/(.+)\/permission$/)?.[1];
if (args[0] === 'api' && one) print({ state: issue(one).state, user: { login: issue(one).author }, ...(issue(one).pull ? { pull_request: {} } : {}) });
else if (args[0] === 'api' && person) print({ permission: db.people[person] ?? 'read' });
else if (args[0] === 'issue' && args[1] === 'view') print({ title: issue(args[2]!).title, body: issue(args[2]!).body, state: issue(args[2]!).state.toUpperCase() });
else if (args[0] === 'issue' && args[1] === 'edit') {
  const names = issue(args[2]!).assignees.filter((x) => x !== db.me);
  issue(args[2]!).assignees = args.includes('--add-assignee') ? [...names, db.me] : names;
  writeFileSync(`${file}.${process.pid}`, JSON.stringify(db));
  renameSync(`${file}.${process.pid}`, file);
} else if (args[0] === 'pr' && args[1] === 'merge') {
  if (process.env.GH_PR_REFUSED) fail('Pull request is not mergeable: the base branch policy prohibits the merge.');
  const git = (...a: string[]) => execFileSync('git', ['-C', process.env.GH_HUB!, '-c', 'user.name=GitHub', '-c', 'user.email=github@example.invalid', ...a], { encoding: 'utf8' }).trim();
  const head = git('rev-parse', args[2]!);
  if (head !== option('--match-head-commit')) fail('Head branch was modified.');
  const tree = git('merge-tree', '--write-tree', 'main', head);
  git('update-ref', 'refs/heads/main', git('commit-tree', tree, '-p', 'main', '-p', head, '-m', 'Merged by GitHub'));
} else fail(`the stand-in does not know: gh ${args.join(' ')}`);
