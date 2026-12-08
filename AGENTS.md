# Repository instructions

Read the originating issue and its comments, the current branch and diff, and
the relevant documents before changing the repository. These instructions apply
to human and automated contributors. [Issue #1](https://github.com/Technovicii/QianDao/issues/1)
is the implementation and acceptance contract; this guide does not supersede it.

## Working agreements

- Start from the latest integrated main and preserve unrelated edits. Work on
  a scoped branch; inspect existing issues and PRs to avoid duplicated work.
- Make the smallest sufficient change, not the smallest possible diff. Fix root
  causes within scope. Avoid speculative abstractions and mechanical splitting.
- Read [architecture](docs/architecture.md), [business rules](docs/business-rules.md)
  and [coding style](docs/development/coding-style.md) for affected responsibilities.
- Follow [contribution rules](CONTRIBUTING.md), [documentation policy](docs/development/documentation-style.md)
  and the [verification matrix](docs/development/build-and-test.md).
- Keep public engineering work in English; the product interface is Chinese.
- Do not merge PRs, force-push, change licensing, publish releases or expand the
  acceptance contract without explicit maintainer authorization.

## Non-negotiable invariants

1. The server owns identity, authorization, time, participation and business
   decisions. Never trust client-supplied actor identity or role.
2. Each session/participant pair has one authoritative attendance record.
   Attendance, leave decisions and makeup evidence have separate semantics.
   Preserve historical decisions and correction provenance.
3. All cross-module state changes must preserve consistency and be atomic within
   the single-process implementation; recheck state after asynchronous work.
4. QR tokens are secure, short-lived, session- and generation-bound; closing
   check-in revokes them. A valid shared token is not consumed by one student.
5. Authorization and resource ownership are enforced on the server, fail closed,
   and have negative tests. Session logout invalidates credentials. Sensitive
   responses and logs must not disclose tokens or private photographs.
6. Business records and photographs are memory-only; enforce upload and transient
   resource limits. Demonstration identity selection is not production authentication.
7. Shared contracts and documented API behavior must remain consistent with
   server implementation and consumers. Do not introduce undocumented bypasses.
8. Preserve applicable regression coverage. Never disable tests, weaken
   assertions, suppress relevant errors, or call unexecuted checks passing.

## Execution and handoff

Record the base and candidate revision, scope, actual changes, verification
commands and results, and remaining blockers. Use targeted tests while iterating
and the applicable integrated checks before requesting review. A matching CI
result can supply evidence; pending or stale CI cannot. If interrupted, leave a
coherent checkpoint on the branch or draft PR with the next safe action.
Do not repeat completed work without a reason. Stop only dependent actions when
a genuine prerequisite or maintainer decision is missing.
