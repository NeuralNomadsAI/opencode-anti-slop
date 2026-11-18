# Sources and reuse

CodeNomad's original wording is MIT licensed; see [LICENSE](LICENSE).

## Ponytail

Structure adapted from [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail),
package `@dietrichgebert/ponytail` **4.13.0**, MIT.

Inspected files: `skills/ponytail/SKILL.md`, `skills/ponytail-review/SKILL.md`,
`skills/ponytail-audit/SKILL.md`, `.opencode/command/ponytail-review.md`,
`.opencode/command/ponytail-audit.md`, `.opencode/plugins/ponytail.mjs`,
`hooks/ponytail-instructions.js` and `LICENSE`.

Reused structure: a ladder that stops at the first working rung, explicit
exceptions, an output rule, review and audit entry points, and the main skill
as the single injected source. The command executor follows the public V2
registration and prompt-forwarding pattern. The ladder and wording address
CodeNomad's requirements. The audit applies checked batches.

Reworded code rules: reuse before the standard library and installed
dependencies, no unrequested abstraction or dependency, root-cause fixes,
one runnable check for non-trivial logic, marked deliberate shortcuts, and
validation and data-loss handling kept.

This package replaces Ponytail. Ponytail's implementation, modes, persistence
and its debt, gain and help entry points are outside its scope.

### Ponytail licence

MIT License

Copyright (c) 2026 DietrichGebert

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Private material

Evaluation inputs and results stay outside this package. Never include private
conversation excerpts in a distributed archive.
