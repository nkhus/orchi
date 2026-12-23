# Weeks of work, several people

Nobody sees another person's sessions or notes: what others need has to be on GitHub.

## A long direction

- It has its own issue and one owner. The issue holds the goal, the decisions with dates and the coming results in order, one line each with what they wait for. Only the nearest ones get issues of their own.
- Build the first piece from end to end, show it to the user, and build the rest after their answer.
- No shared branch for weeks: pieces go into the main branch as soon as they work, hidden from the people who use the product until the user says to open them. The last issue puts them together and removes the old.
- The next piece need not wait for a merge: start it from the finished branch. When that one is merged, take in its last commit first and the current main branch second, otherwise the two collide.
- The goal has changed: the same day, correct the direction, close what is no longer needed with the reason, and write to those already doing it. What is merged but no longer needed becomes one issue: remove or keep.
- An issue has waited long: first check that it is still needed and not done yet.

## Next to other people

- You change what someone else's work stands on, or find a mistake in it: write that into their issue yourself, do not ask the user to pass it on. Merge the shared part first.
- Go on with another person's branch only when a person decided so. The session that had it stops.
- Two people decided differently about the product: one named person has the last word. Until then the product stays as it is.

## A second person joins

Go through this with the user once:

1. Invite the person to the repository. GitHub protects the main branch of a private repository only on a paid plan; without it only the sessions keep unchecked changes out.
2. Write into `CLAUDE.md` who has the last word about the product, who releases it and whose yes is needed for what cannot be undone. Move the user's decisions there from private notes.
3. Rehearse for an hour on two computers: take one issue at the same time, hand over unfinished work, merge two changes that break each other.
