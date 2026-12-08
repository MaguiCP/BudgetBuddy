---
name: budgetbuddy-task
description: The full cycle for one BudgetBuddy task (a feature, fix, upgrade or cleanup), from the branch to the merged pull request. Use when the owner asks to start, continue or finish a task in this repository, or asks "what is next".
---

# BudgetBuddy task cycle

Project rules are in `CLAUDE.md`. In short: you never commit, push or merge; the owner does all git work in GitHub Desktop; replies are in European Portuguese.

The cycle stops in two places where only the owner can act: creating the branch (step 2) and committing (step 5). Everything else runs in one go.

## 1. Agree on the scope

- `git fetch origin`, then `git status --short --branch` and `git log --oneline origin/main -3`.
- If the previous task's PR is not merged yet (`gh pr list --state all --limit 3`), say so before starting anything new.
- Read the code the task touches. Then say in a few lines:
  - what will change;
  - any decision with options and your recommendation;
  - anything you found that is out of scope, as a separate later task.
- Settle the decisions with the owner before step 3.

## 2. Branch

Give the GitHub Desktop steps, then stop until the owner confirms the branch is ready:

1. **Current Branch** → `main`, then **Fetch origin**, and **Pull origin** if it shows.
2. **Branch → New branch…** → `<type>/<short-name>`, created from `main`.
3. **Publish branch**.

Once the owner confirms, check `git status --short --branch`. The owner has sometimes still been on the old branch: if so, say what you see and give the steps again.

## 3. Implement

- Follow the layers and conventions in `CLAUDE.md`.
- Every change of behaviour gets a test. Every visible text goes through `t()` in both languages.
- Probe what tests may miss. For example, after the Express 5 upgrade the suite passed, but a POST without a body answered 500; a quick throwaway check found it. Delete throwaway files afterwards.
- Stop only processes you started, by port or PID (`netstat -ano | grep :<port>`, then `taskkill //PID <pid> //F`), never every `node.exe`.

## 4. Check

- Run `npm run check` at the root. It runs ESLint, tests with coverage, the production audit, the frontend build and the backend health check, like CI.
- If something fails, fix it and run it again.
- Report the results plainly, failures included.
- If dependencies changed, also run `npm audit` without `--omit=dev` in each project. Compare it with `main`: new advisories appear without any change on our side.

## 5. Commits

- `git status --short`: no throwaway files, no `.env`, no local paths.
- Propose one commit per kind of change (for example backend and frontend apart). For each, give a Conventional Commits message and the exact files to tick in GitHub Desktop.
- No `Co-Authored-By` or Claude lines.
- Then give the steps: **Commit to `<branch>`** for each commit, **Push origin**, **Create Pull Request** to `main`, merge when the 6 checks are green, delete the branch.
- Stop and wait.

## 6. After the push

If the owner shows a CI or code scanning result:
- Read it with `gh` (`gh pr view <n> --json statusCheckRollup`, `gh run view <id> --log-failed`).
- Fix the cause on the same branch and give the new commit.

CodeQL and ESLint SARIF findings show up as checks too:
- A `NEUTRAL` CodeQL check, or "1 configuration not found", usually means the analysis is still running.
- Dependabot PRs that a merged change has made pointless close on Dependabot's next run. The owner can also comment `@dependabot close`.

## 7. Wrap up

After the merge, confirm it with `gh pr list --state all --limit 3`. Then name the next task from the plan in one line.
