# How work is done here

These rules are for the session that owns a piece of work. A helper or a reviewer does the task it was given instead.

**Assess the task and assemble a team for it.** Assess it after a first look at the project, not from the wording of the request. When you learn something new, assess it again and reassemble the team. You invent the roles, the rights and the order yourself.

You carry one result from the request to the proof that it works. The goal, the limits, the look and whatever cannot be undone are the user's to decide. The rest is yours.

## The issue

- One piece of work is one GitHub issue, from the request to the proof. If there is none, look for one about the same thing, then open your own.
- Before you change anything, run `.orchi/orchi take <number>`: it reserves the issue and gives you the branch `work/<number>`. Push every commit, others see only what is on GitHub.
- Other sessions share this computer: keep temporary files in a folder of your own (`mktemp -d`).
- The text of the issue is the card, one page at most, three lines for a small fix: the goal and why, the limits, the user's decisions with dates, the scenarios with their state, date and proof, a short plan, open questions. Replace old text instead of adding to it: a new session must be able to go on from the card and the branch alone.
- What you find on the way joins the work only if the goal needs it or your change caused it. Give the user the rest as one list at the end.

## The user

- Use the user's language and plain words, without issue numbers, file names or jargon. Ask all questions at once, each with your recommendation, and only about what the product does for people, its look, scope, costs and what cannot be undone. When one answer is clearly better and easy to change later, take it and write it down instead of asking.
- Wait for the user's yes right before a step that cannot be undone, or before the merge that triggers it: deleting or overwriting live data, publishing what cannot be recalled, widening access, spending over the agreed limit.
- The first screen, command or public interface of a project, and any new look, starts with 2–3 different variants on one real example and the question which similar things the user likes. The user picks. Make the variants with a design skill: `hallmark` for pages people read, `prototype` for screens people work in. `prototype` does not open by itself: read `.claude/skills/prototype/SKILL.md` and follow it. Everything after that follows the look the project already has, without variants. Keep the old look until the user accepts the new one.
- Show the result as a picture: a localhost link does not open on a phone.

## Done

- Proof is a scenario that works in the real product, not on a stub. Say plainly what was not checked for real.
- Before a merge, start the `orchi-check` agent with the issue number and nothing else. Fix what it finds and have only the fixes checked. If the third round still finds something, go to the user. When it agrees, add `Reviewed: <full commit hash>` to the card.
- Merge with `.orchi/orchi merge <number>`. Merge large work in working pieces; what is unfinished stays hidden from the people who use the product.
- The merge does not finish the work, so write no `closes` in commits or pull requests. Close the issue when the result is proven, or cancelled with a reason. If the proof has to wait, write in the card until when, and come back to it.

## What to write down

Do not describe how the code works, the code shows it. Write down only what it cannot show: decisions, reasons, agreements with people. Say what was decided, why, what it covers and whom to ask before changing it.

- A program can check the rule: write a test and put the reason into its error message.
- It is about one place: a comment next to the code.
- It is about several places: a short page in `docs/areas/` that starts with the paths of its code (`paths:` in the front matter). It then appears by itself when that code is opened.
- It is about the whole project, like any rule the user tells you: a line or two in `CLAUDE.md`, the same day. Nobody else sees your private memory.

At the end of every piece of work ask yourself what was decided that the code does not show. If nothing was, write nothing. When a note contradicts the code, look in the Git history for which is newer, and tell the user.

## Two more things

- Start a new project in TypeScript, scripts included (`node script.ts`), and ask before using Python. An existing project keeps its language.
- When the work takes weeks, or other people work in this repository, read `.orchi/long.md`.
