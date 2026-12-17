// Renames every tab group whose name contains lowercase letters to uppercase.
// It renames only when the name differs, so onUpdated cannot loop.

// Prefix swaps at the start of a name (applied after uppercasing).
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
  const upper = swapPrefix(title.toLocaleUpperCase());
  if (title && title !== upper) {
    try {
      await chrome.tabGroups.update(group.id, { title: upper });
    } catch (e) {
      // The group disappeared in the meantime – nothing to do.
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

// Click on the extension icon: rewrites all open groups right now
// and briefly shows the number of renamed groups on the icon.
chrome.action.onClicked.addListener(async () => {
  const groups = await chrome.tabGroups.query({});
  const changed = groups.filter((g) => {
    const t = g.title || "";
    return t && t !== swapPrefix(t.toLocaleUpperCase());
  }).length;
  await fixAll();
  await chrome.action.setBadgeBackgroundColor({ color: "#2e7d32" });
  await chrome.action.setBadgeText({ text: changed ? String(changed) : "✓" });
  setTimeout(() => chrome.action.setBadgeText({ text: "" }), 2000);
});
