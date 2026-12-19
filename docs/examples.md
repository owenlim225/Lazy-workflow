# Example projects

These walkthroughs use fictional briefs.
The [ownership notice](../LICENSE) applies to both examples.

## Workshop Studio

An instructor wants to find out where beginners get stuck before writing a full course.

| Brief field | Entry |
| --- | --- |
| Project name | Workshop Studio |
| Project type | Education |
| Problem | New participants get stuck setting up their first coding exercise. |
| Target audience | First-time workshop participants |
| Desired outcome | Each participant finishes one exercise in 10 minutes without help. |

In **Destinations**, choose a parent directory and the local folder name `workshop-studio`.
Enter the HTTPS URL of an empty repository you control.
The remote name can differ from the local folder name.

In **Project plan**, replace vague goals such as “make onboarding easier” with a test someone can observe.

![Workshop Studio plan with a timed exercise and two starter tasks](screenshots/plan.png)

### What to check before running

- The repository URL points to the intended owner and repository.
- The mission names the audience and the ten-minute goal.
- The first task checks device requirements. The second task depends on those findings.
- The files contain no real participant names or private access links.

### What to check afterward

The initial commit includes the mission, working agreement, README and task snapshot.
The illustrated plan has two starter tasks and nine later tasks.
Only the first task starts in Ready.

![Local board showing the workshop tasks grouped by status](screenshots/kanban.png)

After reviewing the discovery result, move the first card to **Review**.
If the learner needed a hint, record a **Proof** decision of **Revise** and note the step that caused confusion.
Repeat the same exercise after revising the instructions.

## Receipt Sorter

A small team wants to test a filing rule without moving original documents.

| Brief field | Entry |
| --- | --- |
| Project name | Receipt Sorter |
| Project type | Data & automation |
| Problem | Staff manually sort exported receipts by month. |
| Target audience | Office administrators |
| Desired outcome | Assign ten fictional receipts to the correct months without changing any originals. |
| Approval boundaries | Require owner review before moving or renaming files. |

Choose **Plan manually** and set the proof to a dry run that lists each proposed destination.
Include a duplicate filename and an unreadable date in the sample.
The first task should identify which cases require human review.
Record the expected and observed destinations side by side before approving any file operations.

Lazy Workflow sets up the project and runs discovery.
Implementing the sorter and processing documents are separate tasks.
