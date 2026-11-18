# OpenCode anti-slop

Keep the essential in replies, UI, comments and code; review verbosity and
over-engineering, or shorten existing work in checked batches. It includes
Ponytail's code rules: uninstall Ponytail to avoid two injected rules.

## Install

Requires OpenCode >=2.3.0 and GitHub access to this private repository.
Git must be able to authenticate over HTTPS (an existing credential helper,
or `gh auth login` followed by `gh auth setup-git`).

Add to `opencode.json`, preserving any existing plugin entries:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["git+https://github.com/NeuralNomadsAI/opencode-anti-slop.git#main"]
}
```

In CodeNomad, open **Plugins**, add that same Git source, and choose the
Global or Project scope. OpenCode reloads the configuration automatically.

For a local checkout, use the absolute path to the cloned repository instead.

| Entry | Action |
| --- | --- |
| `anti-slop` | Rules injected once per main model request, including tool continuations; excludes `explore`, title, compaction and generate requests |
| `/anti-slop-review [target]` | List cuts without editing; defaults to the current diff |
| `/anti-slop-audit <scope>` | Explicit batch cleanup; keep changes only when checks pass |

Rules use the outgoing `system` instructions. When OpenCode's Claude adapter
has already copied them into `claudeCodeInstructions`, the plugin also completes
that copy. This adapter-specific option is checked against OpenCode 2.3.0;
session instructions and history stay unchanged.

Disable from the Plugins page, or append `"-anti-slop"` after its source in
`plugins`.

Run `npm test` in this directory.
