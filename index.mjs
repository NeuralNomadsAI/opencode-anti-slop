import { readFile, readdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"

async function readSkills() {
  const directory = new URL("./skills/", import.meta.url)
  const entries = await readdir(directory, { withFileTypes: true })
  return Promise.all(entries.filter(entry => entry.isDirectory()).map(async entry => {
    const file = new URL(`${entry.name}/SKILL.md`, directory)
    const text = await readFile(file, "utf8")
    // shortcut: shipped frontmatter uses two plain scalars; use a YAML parser if that format grows.
    const parsed = /^---\r?\nname: ([a-z0-9-]+)\r?\ndescription: ([^\r\n]+)\r?\n---\r?\n([\s\S]*)$/.exec(text)
    if (!parsed || parsed[1] !== entry.name || !parsed[2].trim() || !parsed[3].trim()) {
      throw new Error(`Invalid anti-slop skill: ${fileURLToPath(file)}`)
    }
    return {
      id: parsed[1],
      name: parsed[1],
      description: parsed[2].trim(),
      autoinvoke: parsed[1] === "anti-slop-review",
      path: fileURLToPath(file),
      content: parsed[3].trim(),
    }
  }))
}

export default {
  id: "anti-slop",
  async setup(ctx) {
    if (typeof ctx.skill?.transform !== "function" || typeof ctx.session?.hook !== "function") {
      throw new Error("Anti-slop requires ctx.skill.transform and ctx.session.hook (OpenCode >=2.3.0).")
    }
    const skills = await readSkills()
    const core = skills.find(skill => skill.id === "anti-slop")?.content
    if (!core) throw new Error("Anti-slop requires skills/anti-slop/SKILL.md.")
    await ctx.skill.transform(editor => {
      for (const skill of skills) {
        if (!editor.get(skill.id)) editor.add(skill)
      }
    })
    if (typeof ctx.command?.transform === "function") await ctx.command.transform(editor => {
      for (const skill of skills.filter(skill => skill.id !== "anti-slop")) {
        editor.add({
          name: skill.id,
          description: skill.description,
          execute: async ({ sessionID, prompt, delivery }) => {
            await ctx.session.prompt({
              ...prompt,
              sessionID,
              skills: prompt.skills?.some(item => item.id === skill.id)
                ? prompt.skills : [...(prompt.skills ?? []), { id: skill.id }],
              delivery,
            })
          },
        })
      }
    })
    await ctx.session.hook("context", event => {
      if (event.agent === "explore") return
      if (!event.system.some(part => part.type === "text" && part.text.includes(core))) {
        event.system.push({ type: "text", text: core })
      }
      // OpenCode's Claude adapter can snapshot system before external context hooks.
      const instructions = event.options.claudeCodeInstructions
      if (typeof instructions === "string" && !instructions.includes(core)) {
        event.options.claudeCodeInstructions = instructions ? `${instructions}\n\n${core}` : core
      }
    })
  },
}
