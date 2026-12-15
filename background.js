// Každou skupinu tabů s názvem obsahujícím malá písmena přejmenuje na verzálky.
// Přejmenuje jen tehdy, když se název liší, takže nevznikne smyčka přes onUpdated.

// Výměna značek na začátku názvu (po převodu na verzálky).
const PREFIX_SWAPS = [
  ["✅ MCP", "🤖 MCP"],
];

function swapPrefix(title) {
  for (const [from, to] of PREFIX_SWAPS) {
    if (title.startsWith(from)) return to + title.slice(from.length);
  }
  return title;
}

async function fixGroup(group) {
  const title = group.title || "";
  const upper = swapPrefix(title.toLocaleUpperCase("cs"));
  if (title && title !== upper) {
    try {
      await chrome.tabGroups.update(group.id, { title: upper });
    } catch (e) {
      // Skupina mezitím zanikla – nic se neděje.
    }
  }
}

async function fixAll() {
  const groups = await chrome.tabGroups.query({});
  await Promise.all(groups.map(fixGroup));
}

chrome.tabGroups.onCreated.addListener(fixGroup);
chrome.tabGroups.onUpdated.addListener(fixGroup);
chrome.runtime.onStartup.addListener(fixAll);
chrome.runtime.onInstalled.addListener(fixAll);

// Klik na ikonu rozšíření: přepíše všechny otevřené skupiny hned teď
// a na chvíli ukáže na ikoně počet přejmenovaných skupin.
chrome.action.onClicked.addListener(async () => {
  const groups = await chrome.tabGroups.query({});
  const changed = groups.filter((g) => {
    const t = g.title || "";
    return t && t !== swapPrefix(t.toLocaleUpperCase("cs"));
  }).length;
  await fixAll();
  await chrome.action.setBadgeBackgroundColor({ color: "#2e7d32" });
  await chrome.action.setBadgeText({ text: changed ? String(changed) : "✓" });
  setTimeout(() => chrome.action.setBadgeText({ text: "" }), 2000);
});
