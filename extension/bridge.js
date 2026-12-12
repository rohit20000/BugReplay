if (location.href === 'http://127.0.0.1:4173/#capture' && window === top) {
  chrome.runtime.onMessage.addListener(message => window.postMessage(message, location.origin));
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window) return;
    const state = event.data?.bugReplayState;
    if (state === 'started' || state === 'finished') chrome.runtime.sendMessage({ state });
  });
  chrome.runtime.sendMessage({ state: 'ready' });
}