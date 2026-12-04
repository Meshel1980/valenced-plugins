const RN = valenced.react.ReactNative
const C = valenced.react.React

// FILL: account store and switch action names are not confirmed. the nav icon path is confirmed from the k1ng bundle.
const DC = {
  navPath: "modules/main_tabs_v2/native/tabs/you/YouScreenNavIcon.tsx",
  accounts: (): { id: string; name: string }[] =>
    valenced.modules.finders.lookupModule(valenced.modules.finders.filters.withProps("getAccounts"))[0]?.getAccounts() ?? [],
  currentAccountId: (): string | undefined =>
    valenced.modules.finders.lookupModule(valenced.modules.finders.filters.withProps("getCurrentAccountId"))[0]?.getCurrentAccountId(),
  switchAccount: (id: string) =>
    valenced.modules.finders.lookupModule(valenced.modules.finders.filters.withProps("switchAccount"))[0].switchAccount(id),
}

function Switcher() {
  const list = DC.accounts()
  const cur = DC.currentAccountId()
  const idx = Math.max(0, list.findIndex((a) => a.id === cur))
  const next = list[(idx + 1) % list.length]
  const label = (list[idx]?.name ?? "?").slice(0, 2).toUpperCase()
  return C.createElement(
    RN.Pressable,
    {
      onPress: () => {
        if (next && next.id !== cur) DC.switchAccount(next.id)
      },
      style: { flex: 1, alignItems: "center", justifyContent: "center" },
    },
    C.createElement(RN.Text, { style: { color: "#fff", fontWeight: "600" } }, label),
  )
}

export default plugin({
  start({ cleanup }) {
    cleanup(
      valenced.discord.utils.modules.finders.getModuleWithImportedPath(DC.navPath, (m: any) => {
        const comp = m?.default ?? m
        if (typeof comp !== "function") return
        cleanup(
          valenced.react.jsxRuntime.insteadJSX(comp, (args: any[], orig: any) => {
            // every nav icon gets an equal flex:1 slot so the bar's buttons share the width
            const icon = C.createElement(
              RN.View,
              { style: { flex: 1, alignItems: "center", justifyContent: "center" } },
              orig(args[0], args[1], args[2]),
            )
            if (args[2] !== "nitro") return icon
            return C.createElement(C.Fragment, null, icon, C.createElement(Switcher, null))
          }),
        )
      }),
    )
  },
  stop() {},
})
