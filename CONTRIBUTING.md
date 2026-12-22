# Contributing to ImpactHub

This guide defines the Git workflow, Pull Request (PR) rules, and CI checks for **ImpactHub (Group T04)**.

## 1. Branching Strategy

- **`main`**: Production/release-ready branch. Direct pushes are not allowed; all changes must go through a Pull Request.
- **`document`**: Documentation, weekly status reports, and PA deliverables.
- **Feature branches**: Create from `main` (or the active integration branch) using clear prefixes:
  - `feat/<feature-name>` — new feature work (e.g., `feat/auth-approval`)
  - `fix/<issue-name>` — bug fixes
  - `docs/<topic>` — documentation updates
  - `chore/<task>` — tooling, CI, or config updates

## 2. Commit Message Convention

Use Conventional Commits:

- `feat(<scope>): <short description>`
- `fix(<scope>): <short description>`
- `docs(<scope>): <short description>`
- `test(<scope>): <short description>`
- `chore(<scope>): <short description>`

Examples:
- `feat(auth): add role-based access control`
- `test(server): add donation validation tests`
- `chore(ci): add GitHub Actions workflow`

## 3. Pull Request & Code Review Rules

Every Pull Request targeting `main` (or the integration branch) **must** follow these rules:

1. **Fill out the PR template** completely (summary, related feature/use case, testing evidence).
2. **Tag at least one reviewer** when opening the PR.
3. **Meaningful review comments**: Tagged reviewers must leave substantive review comments (checking logic, edge cases, UI/UX, or test coverage) — do not approve without reviewing.
4. **Minimum 1 approval**: At least **1 approving review** is required before merging.
5. **CI must pass**: All GitHub Actions checks (`Server Tests`, `Web Lint & Build`) must pass before merging.

## 4. Local Verification Before Pushing

Before opening or updating a PR, run the relevant checks locally:

```bash
# Backend tests
cd server
npm run lint
npm test

# Frontend lint & build (when demo-ui is present)
cd demo-ui
npm run lint
npm run build
```

