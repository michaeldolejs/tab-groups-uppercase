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

// Update notice. Installed from a ZIP, the extension can't be updated by Chrome itself,
// so once a day it asks GitHub for the latest release. When there is a newer one,
// the icon shows "↑" and the next click opens the download page.
const REPO = "michaeldolejs/tab-groups-uppercase";
const RELEASES = `https://github.com/${REPO}/releases/latest`;
const UPDATE_BADGE = "↑";

function isNewer(a, b) {
  const x = a.split(".").map(Number), y = b.split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const l = x[i] || 0, r = y[i] || 0;
    if (l !== r) return l > r;
  }
  return false;
}

async function checkForUpdate() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) return;
    const latest = String((await res.json()).tag_name || "").replace(/^v/i, "");
    if (!isNewer(latest, chrome.runtime.getManifest().version)) return;
    await chrome.action.setBadgeBackgroundColor({ color: "#e65100" });
    await chrome.action.setBadgeText({ text: UPDATE_BADGE });
    await chrome.action.setTitle({ title: `Version ${latest} is available. Click to download it.` });
  } catch (e) {
    // Offline or GitHub unreachable – try again tomorrow.
  }
}

function scheduleUpdateCheck() {
  chrome.alarms.create("update-check", { delayInMinutes: 1, periodInMinutes: 24 * 60 });
}
chrome.runtime.onStartup.addListener(scheduleUpdateCheck);
chrome.runtime.onInstalled.addListener(scheduleUpdateCheck);
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === "update-check") checkForUpdate(); });

// Click on the extension icon: rewrites all open groups right now
// and briefly shows the number of renamed groups on the icon.
// While an update is waiting, the click also opens the download page.
chrome.action.onClicked.addListener(async () => {
  const updateWaiting = (await chrome.action.getBadgeText({})) === UPDATE_BADGE;
  if (updateWaiting) chrome.tabs.create({ url: RELEASES });
  const groups = await chrome.tabGroups.query({});
  const changed = groups.filter((g) => {
    const t = g.title || "";
    return t && t !== swapPrefix(t.toLocaleUpperCase());
  }).length;
  await fixAll();
  await chrome.action.setBadgeBackgroundColor({ color: "#2e7d32" });
  await chrome.action.setBadgeText({ text: changed ? String(changed) : "✓" });
  setTimeout(async () => {
    if (updateWaiting) {
      await chrome.action.setBadgeBackgroundColor({ color: "#e65100" });
      await chrome.action.setBadgeText({ text: UPDATE_BADGE });
    } else {
      await chrome.action.setBadgeText({ text: "" });
    }
  }, 2000);
});
