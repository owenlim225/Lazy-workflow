# Lazy Workflow

**Windows** · **Node.js 24.2+** · **[All rights reserved](LICENSE)**

Lazy Workflow is a Windows browser app that turns a project brief into a Git workspace, an initial task plan and a local Kanban board.
You create the empty repository on GitHub and choose its visibility.
The app uses your existing Git credentials to push the reviewed files and runs a read-only Codex discovery task.

![Workshop Studio brief with the project goal, audience and setup overview](docs/screenshots/brief.png)

[Walk through an example](docs/examples.md) · [See the workflow specification](SPEC.md) · [Recover a setup](#privacy-and-recovery)

## Ownership

Copyright © 2026 owenlim225. All rights reserved.
This is proprietary software. The [copyright notice](LICENSE) applies to the code, documentation, examples and screenshots.
The instructions below are for the owner and anyone with prior written permission.

## Run locally

1. Install Node.js 24.2 or later, Git for Windows and the Codex CLI.
2. Configure your Git author and sign in with `codex login`. Use an existing Git credential helper with HTTPS push access to your chosen repository.
3. Open PowerShell in the project folder and start the launcher.

   ```powershell
   & '.\Lazy Workflow.cmd'
   ```

You can also double-click **Lazy Workflow.cmd**.
No npm install is needed to run the app.
Keep the console open. If the browser does not open, use the private URL printed in the console.
Press Ctrl+C to stop the server.

## Set up a new project

1. Enter a project name, problem, audience and desired outcome.
2. Choose the parent folder and a new local folder name.
3. [Create an empty GitHub repository](https://github.com/new). Choose public or private access there. Leave README, license and .gitignore unchecked.
4. Paste the HTTPS URL into **Destinations**, for example `https://github.com/OWNER/REPOSITORY.git`. You can also paste GitHub's setup block. The app extracts the origin URL and never executes the pasted commands.
5. Select **Generate plan** or **Plan manually**. Review the proof, tasks, files and remote. Remove sensitive content before proceeding.
6. Click **Run setup**. The app checks the empty remote, creates the folder, commits the reviewed files on main, connects origin, pushes and verifies the commit. It then opens the local board and starts Codex discovery.

GitHub CLI, repository creation permissions and GitHub Projects access are unnecessary.
The app does not change repository visibility or create GitHub issues.
It does not import repositories containing existing work.
Use a different empty repository for each new project.

## From brief to board

In the Workshop Studio example, the first test is whether a learner can finish an exercise in ten minutes without hints.
The owner can edit that test before committing any files.

| Review the plan | Track work locally |
| --- | --- |
| [![Editable mission, proof, assumptions and tasks](docs/screenshots/plan.png)](docs/screenshots/plan.png) | [![Local Kanban with the first discovery task ready](docs/screenshots/kanban.png)](docs/screenshots/kanban.png) |

These screenshots show the app running with sample data, a temporary Git remote and simulated Codex responses.

## Where things live

| Location | Contents |
| --- | --- |
| New Git repository | README, mission, agent instructions, initial task snapshot, documentation and starter folders |
| Local Kanban | Live task status across Backlog, Ready, In progress, Blocked, Review and Done |
| History | Setup checkpoints, commit IDs, Codex result and owner decisions |

Use the status selector on a card to move it.
The committed `TASKS.md` is a snapshot. Later board changes and decision notes stay on your computer.
Moving a card does not start production, deploy code or approve a release.

## Privacy and recovery

The launcher listens on 127.0.0.1 port 47321.
Keep the launcher URL private.
Drafts and history are plain JSON under `%LOCALAPPDATA%\LazyWorkflow`.
Use one tab for editing.
Plan generation sends brief text to Codex, including any reference text.
Discovery uses the reviewed brief and first assignment. Both calls use your signed-in account.
The app checks common secret patterns, but you should inspect the preview yourself.
**Everything in the initial commit is visible to anyone who can read the repository.** Git also records your configured author name and email.

Open **History** to resume an interrupted setup.
A pause takes effect between operations.
If Git authentication fails, verify that your credential helper can access the selected repository and that you have permission to push.
For a nonempty remote, choose a fresh destination instead of deleting history.
The app never force-pushes.
If Codex completion is uncertain, retry checks the recorded session without starting another one.

## Development

Run these checks from the project root with your Git identity configured.

```powershell
& '.\Lazy Workflow.cmd' --smoke-test
node --test tests/*.test.mjs
node --test tests/browser.mjs
```

The browser test requires Microsoft Edge and Playwright. Install the test dependency with `npm install --no-save --package-lock=false playwright` if unavailable.
The tests use temporary local Git repositories and simulated Codex responses.
They do not push to GitHub.
See [the workflow specification](SPEC.md) for the lifecycle, approval gates and acceptance checks.
