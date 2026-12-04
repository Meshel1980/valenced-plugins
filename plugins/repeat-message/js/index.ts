const RN = valenced.react.ReactNative
const C = valenced.react.React

// FILL: confirm every discord-internal name against a dump of the current build before shipping
const DC = {
  composerPath: "FILL/chat/composer/ChatInputButtons.tsx",
  currentChannelId: (): string | undefined =>
    valenced.modules.finders.lookupModule(valenced.modules.finders.filters.withProps("getChannelId"))[0]?.getChannelId(),
  getChannel: (id: string): any =>
    valenced.modules.finders.lookupModule(valenced.modules.finders.filters.withProps("getChannel"))[0]?.getChannel(id),
  sendMessage: (channelId: string, content: string): Promise<unknown> =>
    valenced.modules.finders.lookupModule(valenced.modules.finders.filters.withProps("sendMessage"))[0].sendMessage(channelId, { content }),
}

type St = { text: string; running: boolean; sent: number; error: string }
let st: St = { text: "", running: false, sent: 0, error: "" }
const subs = new Set<() => void>()
const set = (p: Partial<St>) => {
  st = { ...st, ...p }
  subs.forEach((f) => f())
}

let channelId: string | undefined
let timer: ReturnType<typeof setTimeout> | undefined

// rateLimitPerUser is in seconds. 0 = no slowmode -> 200ms interval.
function intervalMs(id: string | undefined = channelId): number {
  const s = Number(id ? DC.getChannel(id)?.rateLimitPerUser : 0) || 0
  return s > 0 ? s * 1000 : 200
}

function stop(error = "") {
  if (timer) clearTimeout(timer)
  timer = undefined
  set({ running: false, error })
}

async function tick() {
  timer = undefined
  if (!st.running || !channelId) return
  try {
    await DC.sendMessage(channelId, st.text)
    if (!st.running) return
    set({ sent: st.sent + 1, error: "" })
    timer = setTimeout(tick, intervalMs())
  } catch (e: any) {
    if (!st.running) return
    const wait = Number(e?.retryAfter ?? e?.body?.retry_after ?? 0)
    if (wait > 0) {
      set({ error: `rate limited, retrying in ${wait}s` })
      timer = setTimeout(tick, Math.ceil(wait * 1000))
      return
    }
    stop(String(e?.message ?? e))
  }
}

function start() {
  channelId = DC.currentChannelId()
  if (!channelId) return set({ error: "no channel open" })
  if (!st.text.trim()) return set({ error: "write a message first" })
  set({ running: true, sent: 0, error: "" })
  tick()
}

function Sheet() {
  const [, force] = C.useReducer((x: number) => x + 1, 0)
  C.useEffect(() => {
    subs.add(force)
    return () => {
      subs.delete(force)
    }
  }, [])
  const ms = intervalMs(DC.currentChannelId())
  return C.createElement(
    RN.View,
    { style: { padding: 16, gap: 12 } },
    C.createElement(RN.TextInput, {
      value: st.text,
      editable: !st.running,
      multiline: true,
      placeholder: "message to repeat",
      placeholderTextColor: "#888",
      onChangeText: (t: string) => set({ text: t }),
      style: { minHeight: 80, color: "#fff", borderWidth: 1, borderColor: "#444", borderRadius: 8, padding: 8 },
    }),
    C.createElement(
      RN.Text,
      { style: { color: "#aaa" } },
      `every ${ms / 1000}s ${ms === 200 ? "(no slowmode)" : "(slowmode)"} · sent ${st.sent}`,
    ),
    st.error ? C.createElement(RN.Text, { style: { color: "#f66" } }, st.error) : null,
    C.createElement(
      RN.Pressable,
      {
        onPress: () => (st.running ? stop() : start()),
        style: { padding: 12, borderRadius: 8, backgroundColor: st.running ? "#c33" : "#3a7" },
      },
      C.createElement(RN.Text, { style: { color: "#fff", textAlign: "center" } }, st.running ? "stop" : "start"),
    ),
  )
}

function RepeatButton() {
  const [open, setOpen] = C.useState(false)
  return C.createElement(
    C.Fragment,
    null,
    C.createElement(
      RN.Pressable,
      { onPress: () => setOpen(true), style: { paddingHorizontal: 10, justifyContent: "center" } },
      C.createElement(RN.Text, { style: { color: "#fff", fontSize: 18 } }, "↻"),
    ),
    C.createElement(
      RN.Modal,
      { visible: open, transparent: true, animationType: "slide", onRequestClose: () => setOpen(false) },
      C.createElement(
        RN.View,
        { style: { flex: 1, justifyContent: "flex-end", backgroundColor: "#0008" } },
        C.createElement(
          RN.View,
          { style: { backgroundColor: "#1e1f22", borderTopLeftRadius: 16, borderTopRightRadius: 16 } },
          C.createElement(Sheet, null),
        ),
      ),
    ),
  )
}

export default plugin({
  start({ cleanup }) {
    cleanup(
      valenced.discord.utils.modules.finders.getModuleWithImportedPath(DC.composerPath, (m: any) => {
        const comp = m?.default ?? m
        if (typeof comp !== "function") return
        cleanup(
          valenced.react.jsxRuntime.insteadJSX(comp, (args: any[], orig: any) =>
            C.createElement(C.Fragment, null, orig(args[0], args[1], args[2]), C.createElement(RepeatButton, null)),
          ),
        )
      }),
    )
    cleanup(() => stop())
  },
  stop() {
    stop()
  },
})
