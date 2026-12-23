# Working on Orchi

These are decisions of Orchi's author. Ask them before changing one.

- Orchi serves any project. Nothing about a particular product, company or person gets in, not even as an example.
- Something new has to pass four questions. Can Claude do it by itself? Then write nothing. Can Claude Code do it already? Then use that. Can the mistake not be undone, or would nobody notice it? Then code or a setting guards it, not a text. Can Claude not know it? Then a line or two. The rest waits until a mistake has repeated or has cost a lot.
- The rules begin with the owner's main instruction: assess the task and assemble a team for it. Orchi neither prescribes roles nor limits the number and the rights of helpers.
- The rules, the page on long work and Orchi's memo take three pages together, no more.
- `.orchi/orchi` is one file that can be read in full. It needs only Git and `gh` and runs on the bash 3.2 of macOS. If it outgrows this, it becomes a Go program.
- Everything else is TypeScript run by Node, without a build and without dependencies. No Python.
- Claude installs Orchi by the README. There is no installer.
- The notes of a project lie in `docs/areas/` with a link from `.claude/rules/`: Claude Code asks before it writes into `.claude/` itself.
- The package is written in English. The sessions speak the user's language.
- When this version moves to the `main` branch, tag the last 0.x and let the README remove 0.x by that tag.
- The design skills belong to other authors. They are pinned to a commit and never changed.

Before a commit run `npm test`, it needs `jq`. Every guard in the script has a test that fails without it. Tests do not show how Claude acts on a text: try a changed text in a toy project. Keep that project out of the scratch folder of Claude Code: no project instructions are loaded there.
