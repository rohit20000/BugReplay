const dashboardUrl = 'http://127.0.0.1:4173/#capture';
const cache = chrome.storage.session;
async function reset() {
  await cache.clear();
  await chrome.action.setBadgeText({ text: '' });
}
async function handle(message, sender) {
  const { dashboard, source } = await cache.get(['dashboard', 'source']);
  if (sender.url === chrome.runtime.getURL('popup.html')) {
    if (message.action === 'record' && !dashboard) {
      await cache.set({ source: message.source });
      const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
      await cache.set({ dashboard: tab.id });
      await chrome.tabs.update(tab.id, { url: dashboardUrl });
      return true;
    }
    if (message.action === 'report' && dashboard) {
      try {
        await chrome.tabs.update(dashboard, { active: true });
        await chrome.tabs.sendMessage(dashboard, { captureCommand: 'stop' });
      } catch { await reset(); }
      return true;
    }
  }
  if (sender.url !== dashboardUrl || sender.tab?.id !== dashboard) return false;
  if (message.state === 'ready' && source) {
    try {
      const id = await chrome.tabCapture.getMediaStreamId({ targetTabId: source, consumerTabId: dashboard });
      await chrome.tabs.sendMessage(dashboard, { captureCommand: 'start', id });
      await cache.remove('source');
    } catch {
      await reset();
      await chrome.tabs.update(dashboard, { active: true });
      await chrome.tabs.sendMessage(dashboard, { captureCommand: 'choose' });
    }
  } else if (message.state === 'started') {
    await chrome.action.setBadgeBackgroundColor({ color: '#bb382b' });
    await chrome.action.setBadgeText({ text: 'REC' });
  } else if (message.state === 'finished' || message.state === 'ready') {
    await reset();
    await chrome.tabs.update(dashboard, { active: true });
  }
  return true;
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  handle(message, sender).then(respond, () => respond(false));
  return true;
});
chrome.tabs.onRemoved.addListener(async id => {
  if ((await cache.get('dashboard')).dashboard === id) await reset();
});