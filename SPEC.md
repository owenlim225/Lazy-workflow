# Lazy Workflow | Set up a Codex project from one local form

The project owner creates the GitHub repository manually and controls its visibility on GitHub.

## Problem Statement

I want to describe a project once and start working on it with Codex.
Today I have to turn the same idea into a folder, repository, project instructions, board and starting prompt by hand.
Decisions get scattered across chats and files, and the board rarely tells me what has actually been proven or what needs my judgment.
If setup fails halfway through, I have to work out what already exists before trying again.

## Solution

Launch Lazy Workflow on Windows and fill in a short form in the local browser.
Codex turns the answers into an editable mission, initial tasks and a proposal for the smallest realistic proof of the idea.
Review the exact remote URL and content, then click **Run setup** once.
The app creates the local project, pushes an initial commit, sets up a local Kanban board, and starts Codex in the new project on the first eligible task.
Return to the same screen to resume interrupted setup or see the next decision.

For example, a workshop organizer enters “Help first-time participants finish one exercise unaided.”
The first task checks the participants’ actual environment.
The proposed proof is one exercise completed by a learner, with observed results attached.
The full course stays in the backlog until the owner accepts that proof.

## User Stories

1. As a project owner, I want a local launcher that opens my browser, so that I can start without typing commands.
2. As a project owner, I want to see whether Git and Codex are available, so that I can resolve missing prerequisites early.
3. As a project owner, I want to enter a name, problem, audience and desired outcome, so that the first draft reflects my intent.
4. As a project owner, I want to supply constraints, references, existing systems and target devices when known, so that discovery starts with real conditions.
5. As a project owner, I want to leave uncertain details open, so that Codex can identify assumptions without inventing requirements.
6. As a project owner, I want to select a parent folder and edit the proposed slug, so that I know exactly where the project will live.
7. As a project owner, I want to choose repository visibility on GitHub and paste the empty remote URL, so that I control who can see the work.
8. As a project owner, I want to save a local draft and return later, so that a closed browser costs me no work.
9. As a project owner, I want Codex to suggest a measurable outcome and a representative proof, so that I can test the riskiest assumption cheaply.
10. As a project owner, I want to edit or regenerate the draft while preserving approved answers, so that I stay in control of scope.
11. As a project owner, I want to inspect the proposed files, tasks, board and first Codex assignment, so that I know what Run setup authorizes.
12. As a project owner, I want conflicts flagged before creation, so that a similar name never causes an existing project to be overwritten.
13. As a project owner, I want one action to create and connect the approved resources, so that I can avoid copying URLs and prompts between tools.
14. As a contributor, I want a readable mission, project instructions and getting-started guide in the first commit, so that a fresh checkout explains the project.
15. As a contributor, I want the local branch and remote main branch to point to the same initial commit after setup, so that I can start from a known baseline.
16. As a project owner, I want a working board with real tasks grouped by status, so that I can manage work immediately.
17. As a contributor, I want each ready task to name its inputs, dependencies, owner, permitted changes and acceptance evidence, so that I can act independently.
18. As a project owner, I want future work kept out of Ready until its dependencies and approvals are satisfied, so that a proposed idea cannot trigger full production.
19. As a project owner, I want Codex to begin the first eligible investigation automatically, so that setup leads directly to useful work.
20. As a project owner, I want Codex to surface consequential questions with supporting evidence, so that I can make informed decisions.
21. As a project owner, I want a visible progress list and links to completed resources, so that I can inspect partial success.
22. As a project owner, I want to retry after a timeout or restart without duplicating resources or Codex assignments, so that recovery is predictable.
23. As a project owner, I want to pause before the next operation, so that I can investigate a problem without losing completed work.
24. As a reviewer, I want checks linked to the exact candidate and requirement, so that I can judge the integrated result independently.
25. As a project owner, I want to accept, reject or narrow the proof with a recorded reason, so that Codex knows what to revise.
26. As a project owner, I want release authorization and observed outcomes tracked separately, so that a successful push cannot imply user acceptance.
27. As a maintainer, I want to reopen the project and see approved decisions, blockers and next steps, so that I can continue without finding an old chat.
28. As a maintainer, I want an outcome review that can produce follow-up work or archive the project, so that real use informs the next iteration.

## Implementation Decisions

### Local application and intake

- Use a single-user Windows launcher with a loopback-only web service and browser UI. Bind each browser session to the launcher, validate request origins and reject unauthenticated local writes.
- Keep draft, preview, running, paused, needs attention and complete states across refreshes. Show field-level errors, keyboard-operable controls and readable progress on narrow screens.
- Require only the four brief fields in story 3 and valid destinations. Offer optional project type, primary journey, budget, deadline, non-goals, references, acceptance criteria and approval boundaries. Keep board changes local. Warn that the initial commit follows the repository visibility set on GitHub.
- Use Git and the signed-in Codex CLI. Check the commit author, parent directory and remote references. Use existing Git credentials without requesting additional scopes.
- Explain what brief content will go to Codex before generating a plan. Do not send referenced local files by default. Keep credentials in existing tool stores. Exclude local drafts, logs, machine paths and secrets from published content.
- Have Codex return structured proposals for mission, assumptions, proof, decisions and tasks. Validate references, required fields and dependency cycles. Treat model output as data. Only the local runner performs provisioning through defined operations. Never execute generated shell text.
- Preview the exact content and effects. Bind Run setup to that version and recheck destinations before writing. Material edits invalidate the preview. Planning may save a draft and call Codex but creates no project resources.

### One resumable setup run

1. Allocate a stable run ID and lock its destinations. Resolve the child folder under the selected parent, rejecting traversal, existing targets and redirects outside the parent.
2. Create the project workspace with a mission, README, project-specific agent instructions, ignore rules, and spaces for research, specifications, design, decisions, verification and releases. Adapt source, test and asset areas to the project type. Mark unknown commands and unapproved decisions explicitly.
3. Validate the supplied HTTPS URL and require an empty GitHub remote before creating the workspace. Initialize Git on main, commit the reviewed files, connect origin, push with upstream tracking and verify the commit.
4. Populate the local Kanban board from the initial task snapshot. Store status changes locally.
5. Start a real local Codex run in the new workspace with the approved mission, project instructions, selected task, allowed scope, evidence expectations and stop conditions. Default to read-only discovery. Capture the session reference and surface the first result or question. If nothing is eligible, display the blocking decision instead of assigning work.
6. Show the folder, commit, repository, board, first task, Codex status and next action. Distinguish setup completion from completion of the assigned task. Reopening restores local status and decisions.

Persist operation intent before each side effect and record confirmed resource IDs, URLs, versions and sanitized errors afterward in a local run journal outside the project.
On retry, reconcile unfinished operations with observable state and stable identifiers before creating anything.
If ownership or a previous Codex launch cannot be established, pause for reconciliation.
Never assume a matching name proves ownership, force-push, delete partial work or silently downgrade an unavailable integration.
Double submission resumes the same run.

### Workflow and ownership

Use the initial task snapshot for assignments and the local Kanban board for progress.
Use versioned project documents for approved direction, decision history and evidence.
The local journal tracks setup and links to these records.
Keep lifecycle stage separate from Kanban status.

| Stage | Starter work or evidence | Decision before advancing |
| --- | --- | --- |
| Ideation | Mission and measurable objective | |
| Discovery | Inspect users, references, real systems and destination constraints | |
| Validation | Test the central assumption | 1. Proceed, narrow, redirect or stop |
| Alignment | Capture requirements, exclusions and acceptance checks | 2. Owner approves scope |
| Design | Record consequential choices and alternatives | |
| Prototype | Demonstrate one realistic end-to-end example | 3. Owner accepts the proof |
| Planning | Break approved scope into bounded tasks | 4. Check ownership and dependencies |
| Production | Implement and integrate the agreed work | |
| Verification | Review the integrated candidate independently | 5. Resolve failed checks or record accepted exceptions |
| Release | Identify candidate, destination, recovery plan and rehearsal evidence | 6. Owner authorizes the specific release |
| Distribution | Check access, onboarding or publication and actual destination behavior | |
| Maintenance | Compare observed use with the original objective | 7. Continue, revisit discovery or archive |

- Seed actionable early tasks and lightweight future milestones. Combine inapplicable stages with a recorded rationale. Adapt the proof and evidence to software, games, creative work, video, data automation, broadcast or education.
- Use Backlog, Ready, In progress, Blocked, Review and Done columns. Record implementation, technical verification, integration, release, operational verification, acceptance and outcome validation separately as evidence against the relevant task. A column move alone supplies no evidence or authorization.
- Each ready task has a stable key, objective, inputs, dependencies, owner, write scope, acceptance criteria, expected evidence and reviewer. Recheck eligibility before dispatch. A rejected proof returns to design and failed verification returns to production.
- Keep scope, budget, creative acceptance, irreversible changes, deployment and publication under owner control. Setup approval covers only the previewed provisioning and first assignment. Later stages are tracked work and decisions, with no automatic release.

## Testing Decisions

Use one browser-driven end-to-end scenario through the launcher, form, runner, Git, GitHub and Codex handoff.
Assert user-visible results and independently observable resources, without coupling tests to internal calls, prompt phrasing or component structure.
The workspace has no existing test harness or prior examples.

1. Launch with a temporary parent folder and designated test account. Fill in the workshop example, edit the proof, reload and confirm the saved preview. Verify no project folder exists and the supplied remote remains empty.
2. Run setup twice in quick succession. Exercise an interruption before the first push and resume from a fresh launch. Confirm one folder, one repository, one board and one task per planned key.
3. Inspect the resulting files and Git history, compare the remote commit, verify upstream tracking and inspect local columns, task membership, dependencies and the first eligible assignment.
4. Confirm one Codex session in the correct workspace produces a relevant discovery result or question using the edited brief. Verify that production remains blocked and no release was performed.
5. Reopen the completed run and confirm links, evidence and next action remain usable without repeating provisioning. Check published files and diagnostics for test secrets.

Exercise missing permissions, conflicting names, malformed plans and ambiguous timeouts as variations of the same browser journey.
Use isolated substitutes for repeatable failure injection and real local Git.
Require a live integration run against designated disposable resources before claiming the full workflow works.

## Out of Scope

Importing nonempty repositories, hosting a shared service, building a second desktop UI, hosted board integration, automatic deployment, unattended multi-agent production and cross-project analytics are deferred.

## Further Notes

The browser journey uses a disposable local Git remote to exercise interruption and recovery.
Keep user credentials, session links and project history out of the source tree.
