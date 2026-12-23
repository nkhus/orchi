# Orchi

Say what you want in plain words and get a result that has been shown to work. Orchi is a small set of rules for Claude Code:

- one session owns each result, from the request to the proof, and puts together a team for it;
- the whole record is one short GitHub issue, so another session or another person can go on from it;
- a change is merged after a fresh review and the checks of your project;
- what cannot be undone waits for your yes.

Everything else is left to Claude. This is version 2. Version 0.x is on the `main` branch.

## Install

You need Git, a GitHub repository, the `gh` command signed in to GitHub, and Claude Code, on macOS, Linux or Windows with WSL. If GitHub protects the main branch, allow merge commits there. Open Claude in your project and say:

> Install Orchi from https://github.com/nkhus/orchi, branch v2. Follow its README.

Claude prepares an ordinary change. Read it, then merge it on GitHub or tell Claude to do it. To update or remove Orchi, just say so.

## Use

Type `/orchi` in a session: this is where you bring requests and ask how things are going. You can also bring a request to any other session. Give every session a folder of its own, then they do not get in each other's way: in the Claude app turn on **Worktree**, in a terminal start `claude --worktree`. Open sessions in the root folder of the project: one opened in a subfolder does not see the notes in `docs/areas/`.

## What it adds to your project

| File | What it is for |
| --- | --- |
| `.orchi/rules.md` | The rules every session reads |
| `.orchi/long.md` | Opened only for work that takes weeks or involves several people |
| `.orchi/orchi` | Gives an issue to one session and merges only what is reviewed and passes the checks |
| `.orchi/checks` | Yours: the commands that must pass before a merge |
| `.orchi/settings.json` | The permission rules added to your `.claude/settings.json` |
| `.orchi/version` | The version and where it came from |
| `.claude/skills/orchi/SKILL.md` | The `/orchi` command |
| `.claude/agents/orchi-check.md` | The reviewer |
| `.claude/rules/areas` | A link: Claude Code shows a note from `docs/areas/` to whoever opens the code it is about |
| `.claude/skills/hallmark`, `.claude/skills/prototype` | Two design skills by other authors, for choosing a look |

## For Claude: how to install

1. Make the change in a branch of its own.
2. Copy everything in `files/` to the root of the project as it is, with the hidden folders, the link and the executable bit: `cp -RP files/. <project>/`.
3. Add the design skills, unchanged, each with the `LICENSE` of its repository inside:

   | To | Repository | Folder | Commit |
   | --- | --- | --- | --- |
   | `.claude/skills/hallmark` | https://github.com/Nutlope/hallmark | `skills/hallmark` | `6033bab2a8051b5454552d2e8e6cb8f27c483a42` |
   | `.claude/skills/prototype` | https://github.com/emilkowalski/skills | `skills/prototype` | `2d228630ba1446365f614a108cb8252f1feda202` |

   If the project has a skill of its own under one of these names, ask the user first.

4. Add the rules of `.orchi/settings.json` to the project's `.claude/settings.json` and lose nothing that is there. Add to `ask` the project's own commands that cannot be undone, such as a deploy or a change of live data. If the project itself forbids pushing to its main branch or `gh pr merge`, ask the user whether to drop that rule: with it Claude Code refuses Orchi's merge too when it runs in auto mode.
5. Add the line `@.orchi/rules.md` to the project's `CLAUDE.md`. The path counts from that file: in `.claude/CLAUDE.md` write `@../.orchi/rules.md`. If there is only an `AGENTS.md`, create `CLAUDE.md` with two lines: `@AGENTS.md` and `@.orchi/rules.md`.
6. Write `.orchi/checks`: what the project already runs to check itself, one command per line. Each line runs on its own from the root of a clean copy of the project, so begin with installing the dependencies. If there is nothing to run yet, leave the file out: the first piece of work brings it.
7. Add `.claude/worktrees/` and `.hallmark/` to `.gitignore`.
8. Push the branch and open a pull request. Tell the user in plain words what changes for them and what is left for them to decide. Merge it only after their yes.

**Update.** The same steps, with two more. Before step 2 look in the Git history whether the project has changed Orchi's files and show the user what would be lost, then delete the old files, all but `.orchi/checks`. In step 4 also take out of `.claude/settings.json` the rules that only the old `.orchi/settings.json` has, except those the project had before Orchi.

**Remove.** Delete these files, the line from `CLAUDE.md`, and the rules of `.orchi/settings.json` from `.claude/settings.json`, except those the project had before Orchi: the Git history shows them. The issues and `docs/areas/` belong to the project.

**Version 0.x is installed.** Remove it first, in the same branch: `npx --yes github:nkhus/orchi --uninstall`. Then look for what the project's own texts still say about its crews, Epics and Tasks, and ask the user what of it to delete. Work in progress is better finished before the change.
