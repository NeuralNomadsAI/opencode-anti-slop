import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath, pathToFileURL } from "node:url"
import { test } from "node:test"
import plugin from "../index.mjs"

const root = fileURLToPath(new URL("../", import.meta.url))
const ids = ["anti-slop", "anti-slop-audit", "anti-slop-review"]
const mainSkill = await readFile(join(root, "skills/anti-slop/SKILL.md"), "utf8")
const core = mainSkill.split(/^---\r?$/m)[2].trim()

function host(initial = []) {
  const transforms = new Set()
  const commandTransforms = new Set()
  const prompts = []
  const hooks = new Map()
  const ctx = {
    skill: {
      async transform(callback) {
        transforms.add(callback)
        return { async dispose() { transforms.delete(callback) } }
      },
    },
    command: {
      async transform(callback) {
        commandTransforms.add(callback)
        return { async dispose() { commandTransforms.delete(callback) } }
      },
    },
    session: {
      async prompt(input) { prompts.push(input) },
      async hook(name, callback) {
        assert.equal(name, "context")
        hooks.set(name, callback)
        return { async dispose() { hooks.delete(name) } }
      },
    },
  }
  for (const domain of ["agent", "permission", "tool", "storage", "rpc"]) {
    Object.defineProperty(ctx, domain, { get() { assert.fail(`Unexpected access to ${domain}`) } })
  }
  const skills = () => {
    const entries = new Map(initial.map(skill => [skill.id, skill]))
    const editor = {
      get: id => entries.get(id),
      add: skill => entries.set(skill.id, { ...skill }),
    }
    for (const transform of transforms) transform(editor)
    return [...entries.values()]
  }
  return {
    ctx, skills, hooks, prompts,
    commands() {
      const commands = []
      for (const transform of commandTransforms) transform({ add: command => commands.push(command) })
      return commands
    },
    // OpenCode filters permissions for consumers, after raw registry transforms.
    availableSkills: denied => skills().filter(skill => !denied.has(skill.id)),
    async request(event) { await hooks.get("context")?.(event) },
    unload() { transforms.clear(); commandTransforms.clear(); hooks.clear() },
  }
}

function request(agent = "build", system = []) {
  return {
    sessionID: "test-session", agent, model: { providerID: "test", id: "test" },
    system, messages: [{ role: "user", content: [{ type: "text", text: "Hello" }] }],
    tools: { read: { description: "Read a file", input: { type: "object" } } },
    options: { temperature: 0 },
  }
}

async function checkSkills(skills, packageRoot) {
  assert.deepEqual(skills.map(skill => skill.id).sort(), ids)
  for (const skill of skills) {
    const expectedPath = join(packageRoot, "skills", skill.id, "SKILL.md")
    assert.equal(skill.path, expectedPath)
    const markdown = await readFile(expectedPath, "utf8")
    const [, frontmatter, body] = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(markdown)
    assert.equal(skill.name, /^name: (.+)$/m.exec(frontmatter)[1])
    assert.equal(skill.description, /^description: (.+)$/m.exec(frontmatter)[1])
    assert.equal(skill.content, body.trim())
    assert.equal(skill.autoinvoke, skill.id === "anti-slop-review")
  }
}

test("registers the three installed skill bodies and frontmatter metadata", async () => {
  const runtime = host()
  await plugin.setup(runtime.ctx)
  await checkSkills(runtime.skills(), root)
  assert.deepEqual([...runtime.hooks.keys()], ["context"])
})

test("commands attach their native skill and preserve arguments, attachments and delivery", async () => {
  const runtime = host()
  await plugin.setup(runtime.ctx)
  assert.deepEqual(runtime.commands().map(command => command.name).sort(), ids.slice(1))
  for (const command of runtime.commands()) {
    for (const delivery of ["queue", "steer"]) {
      const prompt = {
        text: "docs/help/en/settings.md",
        files: [{ uri: "file:///project/example.md", mention: { start: 0, end: 4 } }],
        agents: [{ id: "build" }],
        skills: [{ id: "user-skill" }, { id: command.name, mention: { start: 0, end: 4 } }],
      }
      const before = structuredClone(prompt)
      await command.execute({ sessionID: "command-session", prompt, delivery })
      assert.deepEqual(runtime.prompts.at(-1), { ...before, sessionID: "command-session", delivery })
      assert.deepEqual(prompt, before)
      assert.equal(command.description, runtime.skills().find(skill => skill.id === command.name).description)
    }
    await command.execute({ sessionID: "command-session", prompt: { text: "" }, delivery: "queue" })
    assert.deepEqual(runtime.prompts.at(-1).skills, [{ id: command.name }])
  }
})

for (const denied of [false, true]) {
  test(`preserves a user's homonym, permission denied=${denied}`, async () => {
    const user = {
      id: "anti-slop-review", name: "My review", description: "User rules",
      content: "Keep my rules", autoinvoke: false, path: join(root, "user", "SKILL.md"),
    }
    const runtime = host([user])
    await plugin.setup(runtime.ctx)
    assert.equal(runtime.skills().find(skill => skill.id === user.id), user)
    assert.equal(runtime.skills().length, 3)
    const available = runtime.availableSkills(new Set(denied ? [user.id] : []))
    assert.equal(available.some(skill => skill.id === user.id), !denied)
    // A replay sees fresh user definitions, rather than setup-time snapshots.
    user.content = "Changed user rules"
    assert.equal(runtime.skills().find(skill => skill.id === user.id).content, user.content)
  })
}

test("injects exactly once on first, tool-continuation and post-compaction requests", async () => {
  const runtime = host()
  await plugin.setup(runtime.ctx)
  for (const phase of ["first", "tool-continuation", "post-compaction"]) {
    const event = request("build", [{ type: "text", text: `Existing context: ${phase}` }])
    const before = structuredClone(event)
    await runtime.request(event)
    await runtime.request(event)
    assert.deepEqual(event.system, [...before.system, { type: "text", text: core }])
    assert.deepEqual({ ...event, system: before.system }, before)
  }
  const existing = request("reviewer", [{ type: "text", text: `Existing\n${core.trim()}\nTail` }])
  const before = structuredClone(existing)
  await runtime.request(existing)
  assert.deepEqual(existing, before)
})

test("preserves rules when Claude snapshots instructions before or after the plugin", async () => {
  const runtime = host()
  await plugin.setup(runtime.ctx)
  // OpenCode 2.3's built-in hook copies all but its first system part.
  const snapshot = event => {
    event.options.claudeCodeInstructions = event.system.slice(1).map(part => part.text).join("\n\n")
  }
  for (const order of ["before", "after"]) {
    for (const present of [false, true]) {
      const event = request("build", [
        { type: "text", text: "OpenCode prompt" },
        { type: "text", text: "Keep existing instructions" },
        ...(present ? [{ type: "text", text: core }] : []),
      ])
      event.model.providerID = "claude-agent"
      if (order === "before") snapshot(event)
      await runtime.request(event)
      if (order === "after") snapshot(event)
      await runtime.request(event)
      assert.equal(event.system.filter(part => part.text.includes(core)).length, 1)
      assert.equal(event.options.claudeCodeInstructions.split(core).length - 1, 1)
      assert.equal(event.options.claudeCodeInstructions, `Keep existing instructions\n\n${core}`)
    }
  }
  const empty = request()
  empty.options.claudeCodeInstructions = ""
  await runtime.request(empty)
  assert.equal(empty.options.claudeCodeInstructions, core)
})

test("leaves explore unchanged and adds no auxiliary request hooks", async () => {
  const runtime = host()
  await plugin.setup(runtime.ctx)
  const event = request("explore", [{ type: "text", text: "Existing context" }])
  event.options.claudeCodeInstructions = "Existing context"
  const before = structuredClone(event)
  await runtime.request(event)
  assert.deepEqual(event, before)
  for (const kind of ["title", "compaction", "generate"]) assert.equal(runtime.hooks.has(kind), false)
})

test("unloading removes registrations and next setup has no session state", async () => {
  const runtime = host()
  await plugin.setup(runtime.ctx)
  await runtime.request(request())
  runtime.unload()
  assert.deepEqual(runtime.skills(), [])
  assert.deepEqual(runtime.commands(), [])
  const event = request()
  await runtime.request(event)
  assert.deepEqual(event.system, [])
  await plugin.setup(runtime.ctx)
  await runtime.request(event)
  assert.deepEqual(event.system, [{ type: "text", text: core }])
})

test("fails clearly when required public capabilities are missing", async () => {
  await assert.rejects(plugin.setup({}), /ctx\.skill\.transform and ctx\.session\.hook \(OpenCode >=2\.3\.0\)/)
})

test("registers skills and injects rules without the optional command transform", async () => {
  const runtime = host()
  delete runtime.ctx.command
  await plugin.setup(runtime.ctx)
  await checkSkills(runtime.skills(), root)
  assert.deepEqual(runtime.commands(), [])
  const event = request()
  await runtime.request(event)
  assert.deepEqual(event.system, [{ type: "text", text: core }])
})

const npmCLI = [
  process.env.npm_execpath,
  join(dirname(process.execPath), "node_modules/npm/bin/npm-cli.js"),
  join(dirname(process.execPath), "../lib/node_modules/npm/bin/npm-cli.js"),
].find(file => file && existsSync(file))

test("packs only distributable files and installs an importable, self-contained archive", async t => {
  assert.ok(npmCLI, "npm CLI is required; run npm test or install Node with npm")
  const tempBase = join(tmpdir(), "opencode")
  await mkdir(tempBase, { recursive: true })
  const temp = await mkdtemp(join(tempBase, "anti-slop-test-"))
  t.after(() => rm(temp, { recursive: true, force: true }))
  const npm = (args, cwd) => execFileSync(process.execPath, [npmCLI, ...args], {
    cwd, encoding: "utf8", windowsHide: true,
  })
  const [packed] = JSON.parse(npm(["pack", "--json", "--ignore-scripts", "--pack-destination", temp], root))
  const expected = [
    "index.mjs", "LICENSE", "NOTICE.md", "README.md", "package.json",
    ...ids.map(id => `skills/${id}/SKILL.md`),
  ].sort()
  assert.deepEqual(packed.files.map(file => file.path).sort(), expected)
  const project = join(temp, "consumer")
  await mkdir(project)
  await writeFile(join(project, "package.json"), JSON.stringify({ private: true, type: "module" }))
  npm(["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--no-package-lock",
    join(temp, packed.filename)], project)
  const installed = join(project, "node_modules", "@neuralnomads", "opencode-anti-slop")
  const manifest = JSON.parse(await readFile(join(installed, "package.json"), "utf8"))
  assert.equal(manifest.name, "@neuralnomads/opencode-anti-slop")
  assert.equal(manifest.version, JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")).version)
  assert.equal(manifest.type, "module")
  assert.equal(manifest.peerDependencies["@opencode/plugin"], ">=2.3.0")
  assert.equal(manifest.opencodeIntegration, undefined)
  assert.deepEqual(manifest.exports, { ".": "./index.mjs" })
  assert.equal(execFileSync(process.execPath, ["--input-type=module", "-e",
    "const {default:p}=await import('@neuralnomads/opencode-anti-slop');console.log(p.id)"],
  { cwd: project, encoding: "utf8", windowsHide: true }).trim(), "anti-slop")
  for (const file of expected) {
    assert.deepEqual(await readFile(join(installed, file)), await readFile(join(root, file)))
  }
  const installedSkill = join(installed, "skills", "anti-slop", "SKILL.md")
  const markdown = await readFile(installedSkill, "utf8")
  await writeFile(installedSkill, `${markdown.replace(/^description: .+$/m,
    "description: Installed archive metadata probe.").trimEnd()}\n\nInstalled archive body probe.\n`)
  const installedCore = `${core}\n\nInstalled archive body probe.`
  const loaded = (await import(pathToFileURL(join(installed, "index.mjs")).href)).default
  const runtime = host()
  await loaded.setup(runtime.ctx)
  await checkSkills(runtime.skills(), installed)
  assert.equal(runtime.skills().find(skill => skill.id === ids[0]).description, "Installed archive metadata probe.")
  const event = request()
  await runtime.request(event)
  assert.deepEqual(event.system, [{ type: "text", text: installedCore }])
  const invalid = host()
  await writeFile(installedSkill, markdown.replace(core, " "))
  await assert.rejects(loaded.setup(invalid.ctx), /Invalid anti-slop skill/)
  await writeFile(installedSkill, markdown.replace(/^name: .+$/m, "name: wrong-directory"))
  await assert.rejects(loaded.setup(invalid.ctx), /Invalid anti-slop skill/)
  assert.deepEqual(invalid.skills(), [])
  assert.equal(invalid.hooks.size, 0)
})
