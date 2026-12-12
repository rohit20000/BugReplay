(() => {
  if (globalThis.bugReplayActive) return;
  globalThis.bugReplayActive = true;
  const steps = [];
  const panel = document.createElement('div');
  panel.style.cssText = 'all:initial!important;position:fixed!important;right:14px!important;bottom:14px!important;z-index:2147483647!important';
  const shadow = panel.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `<style>
    section{font:14px system-ui;background:#10382f;color:white;padding:15px;border-radius:16px;box-shadow:0 6px 30px #0003}
    b{display:block;margin-bottom:10px}
    button{border:0;border-radius:8px;background:#b7f680;color:#14372e;padding:9px;cursor:pointer;font-weight:bold}
    button+button{background:transparent;color:white}
  </style><section><b>● BugReplay · 0 clicks</b>
  <button>Stop &amp; save</button> <button>Discard</button></section>`;
  document.documentElement.append(panel);

  function record(event) {
    if (!event.isTrusted || event.target === panel || steps.length >= 100) return;
    const target = event.target.closest('button,a[href],[role="button"]');
    if (!target || target.isContentEditable || event.target.closest('input,textarea,select,[contenteditable]')) return;
    const path = [];
    for (let node = target; node.parentElement; node = node.parentElement) {
      path.unshift(Array.prototype.indexOf.call(node.parentElement.children, node) + 1);
    }
    steps.push({ action: 'click', kind: target.matches('a[href]') ? 'link' : 'button', path });
    shadow.querySelector('b').textContent = '● BugReplay · ' + steps.length +
      (steps.length === 100 ? ' clicks · limit reached' : steps.length === 1 ? ' click' : ' clicks');
  }

  function stop() {
    window.removeEventListener('click', record, true);
    window.removeEventListener('pagehide', stop);
    panel.remove();
    delete globalThis.bugReplayActive;
  }

  const [save, discard] = shadow.querySelectorAll('button');
  discard.onclick = stop;
  save.onclick = () => {
    stop();
    const link = document.createElement('a');
    link.download = 'bugreplay-clicks.json';
    link.href = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, steps }, null, 2)], { type: 'application/json' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };
  window.addEventListener('click', record, true);
  window.addEventListener('pagehide', stop);
})();
