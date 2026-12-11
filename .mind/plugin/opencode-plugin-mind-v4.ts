import { Plugin } from "@opencode/plugin"
import { readFileSync } from "fs"
import { join } from "path"

const GLOBAL_BARRA_PATH = "C:\\Users\\Kyrig\\.config\\opencode\\mind\\barra.md"
const PROJECT_BARRA_PATH = "F:\\OpenCode Project\\Domande\\.mind\\barra.md"

function readBarra(path: string): string {
  try {
    return readFileSync(path, "utf-8")
  } catch {
    return ""
  }
}

export default Plugin.define({
  id: "mind-v4",
  name: "Mind V4 Plugin",
  version: "4.0.0",
  async setup(ctx) {
    const globalBarra = readBarra(GLOBAL_BARRA_PATH)
    const projectBarra = readBarra(PROJECT_BARRA_PATH)

    // Hook 1: prompt - inject MIND_BARRA, MIND_ROUTE, MIND_LOOP into prompt metadata
    await ctx.session.hook("prompt", (event) => {
      event.metadata = {
        ...event.metadata,
        MIND_BARRA: {
          global: globalBarra,
          project: projectBarra,
        },
        MIND_ROUTE: "using-mind",
        MIND_LOOP: "verify-before-deliver",
      }
    })

    // Hook 2: tool.execute.before - enforce secrets, model-fit, gate (stub)
    await ctx.tool.hook("execute.before", (event) => {
      // Secret enforcement stub: check for common secret patterns in input
      const inputStr = JSON.stringify(event.input)
      const secretPatterns = [
        /api[_-]?key/i,
        /secret/i,
        /token/i,
        /password/i,
        /sk-[a-zA-Z0-9]{20,}/,
        /gh[pousr]_[a-zA-Z0-9]{20,}/,
      ]

      for (const pattern of secretPatterns) {
        if (pattern.test(inputStr)) {
          ctx.app.log({
            body: {
              service: "mind-v4",
              level: "warn",
              message: `Potential secret detected in tool ${event.tool}`,
            },
          })
          break
        }
      }

      // Model-fit check stub
      if (event.tool === "model-fit" || event.tool?.includes("model")) {
        ctx.app.log({
          body: {
            service: "mind-v4",
            level: "info",
            message: `Model-fit check triggered for ${event.tool}`,
          },
        })
      }

      // Gate check stub
      if (event.tool === "gate-check" || event.tool?.includes("gate")) {
        ctx.app.log({
          body: {
            service: "mind-v4",
            level: "info",
            message: `Gate check triggered for ${event.tool}`,
          },
        })
      }
    })

    // Hook 3: session idle (session end equivalent) - persist skills-used + barra
    await ctx.session.hook("experimental.idle", async (event) => {
      // Persist skills used in this session
      await ctx.storage.set("mind:skills-used", [])

      // Persist barra references
      await ctx.storage.set("mind:barra", {
        global: GLOBAL_BARRA_PATH,
        project: PROJECT_BARRA_PATH,
      })

      ctx.app.log({
        body: {
          service: "mind-v4",
          level: "info",
          message: `Session ${event.sessionID} ended, persisted skills-used and barra`,
        },
      })
    })
  },
})