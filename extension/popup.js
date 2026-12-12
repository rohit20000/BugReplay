const info = document.querySelector('#info');
async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const { dashboard } = await chrome.storage.session.get('dashboard');
  if (dashboard) {
    info.textContent = 'Stop the active recording and review the latest minute in BugReplay.';
    document.querySelector('#stop').hidden = false;
    document.querySelector('#stop').onclick = async () => {
      await chrome.runtime.sendMessage({ action: 'report' });
      window.close();
    };
    return;
  }
  const start = document.querySelector('#start');
  const clicks = document.querySelector('#clicks');
  start.hidden = clicks.hidden = false;
  start.onclick = async () => {
    start.disabled = true;
    const ok = await chrome.runtime.sendMessage({ action: 'record', source: tab.id });
    if (ok) window.close();
    else info.textContent = 'Start BugReplay at http://127.0.0.1:4173 and try again.';
  };
  clicks.onclick = async () => {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['record.js'] });
      window.close();
    } catch { info.textContent = 'Open a regular web page first.'; }
  };
}
init();