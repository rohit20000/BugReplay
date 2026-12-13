'use strict';

(() => {
  const prefix = 'bugreplay.ticket.';
  const titles = { hypothesis: 'Possible cause', evidence: 'Evidence', check: 'How to check', fix: 'Suggested fix', regression: 'Regression test' };
  const tab = $('[aria-controls="tracker"]');
  const issuePattern = /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/issues\/[1-9]\d*$/i;
  const stamp = date => new Date(date).toLocaleString();
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  let selected;
  let directRepo = '';
  let pending = '';
  let lastDraft;
  function notice(message) {
    $('#notice').textContent = message;
    if (message && $('#notice').getBoundingClientRect().top < 0) $('#notice').scrollIntoView({ block: 'nearest' });
  }
  function read(id) {
    try { return JSON.parse(localStorage.getItem(prefix + id)); } catch { return null; }
  }
  function all() {
    return Object.keys(localStorage).filter(key => key.startsWith(prefix))
      .map(key => read(key.slice(prefix.length))).filter(Boolean).sort((a, b) => b.updated - a.updated);
  }
  function persist(bug, action, note = '') {
    bug.updated = Date.now();
    bug.log.unshift({ time: bug.updated, action, note });
    try {
      localStorage.setItem(prefix + bug.id, JSON.stringify(bug));
      return true;
    } catch {
      const error = 'Storage unavailable. Export your report before leaving.';
      notice(error);
      $('#saveStatus').textContent = error;
      return false;
    }
  }
  function add(data) {
    const bug = { id: crypto.randomUUID(), ...data, status: 'Open', priority: 'Medium', log: [], results: [] };
    if (!persist(bug, 'Report created')) return;
    selected = bug.id;
    $('#query').value = $('#filter').value = '';
    tab.click();
    openCase(bug.id);
    return bug;
  }
  function report(bug) {
    return ['# ' + bug.title, bug.environment, '## Reproduction steps', bug.steps,
      '## Expected', bug.expected, '## Observed', bug.actual].join('\n\n');
  }
  $('#saveCase').onclick = () => {
    preview();
    if (!editor.reportValidity()) return;
    const [title, environment, steps, expected, actual] = fields.map(field => field.value.trim());
    const data = { title, environment, steps, expected, actual };
    if (report(data).length > 10000) {
      $('#saveStatus').textContent = 'Shorten the report to 10,000 characters before saving.';
      return;
    }
    if (lastDraft && report(lastDraft) === report(data) && read(lastDraft.id)) {
      selected = lastDraft.id;
      tab.click();
      openCase(selected);
      return;
    }
    lastDraft = add(data);
  };
  $('#newReport').onclick = () => {
    $('[aria-controls=videoReport]').click();
    window.scrollTo(0, 0);
  };
  $('#addFixture').onclick = () => {
    const existing = all().find(item => item.fixture);
    if (existing) {
      $('#filter').value = $('#query').value = '';
      openCase(existing.id);
      return;
    }
    add({
      fixture: true, title: 'Coupon accepted but total stays at INR 2,000',
      environment: 'Demo checkout /store.html?before (location.search is "?before"). Patched checkout has an empty query.',
      steps: 'Add two headphones at INR 1,000 each. Apply 10% off. Check the confirmation and total.',
      expected: 'Two discounted items should cost INR 1,800.',
      actual: 'The 10% coupon is accepted but the total remains INR 2,000.'
    });
  };

  function list() {
    const bugs = all();
    const filter = $('#filter').value;
    const term = $('#query').value.toLowerCase().trim();
    $('#metrics').replaceChildren();
    for (const status of ['', 'Open', 'Investigating', 'Fixed', 'Verified']) {
      const btn = el('button', status || 'All reports');
      btn.append(el('b', bugs.filter(b => !status || b.status === status).length));
      btn.setAttribute('aria-pressed', filter === status);
      btn.onclick = () => { $('#filter').value = status; refresh(); };
      $('#metrics').append(btn);
    }
    const visible = bugs.filter(b => (!filter || b.status === filter) &&
      (report(b) + b.id + b.priority).toLowerCase().includes(term));
    $('#rows').replaceChildren();
    for (const bug of visible) {
      const item = el('button', '');
      item.setAttribute('aria-pressed', bug.id === selected);
      item.append(el('span', bug.status, 'state ' + bug.status), el('strong', bug.title),
        el('small', bug.priority + ' priority · ' + stamp(bug.updated)));
      item.onclick = () => {
        openCase(bug.id);
        if (innerWidth < 800) $('#ticket').scrollIntoView();
      };
      $('#rows').append(item);
    }
    if (!visible.length) $('#rows').append(el('p', bugs.length ? 'No matching reports.' : 'No reports saved yet.'));
    return visible;
  }
  function refresh() {
    const visible = list();
    if (!visible.some(b => b.id === selected)) openCase(visible[0]?.id);
  }
  function view(name) {
    for (const btn of document.querySelectorAll('#caseTabs button')) {
      const active = btn.dataset.view === name;
      btn.setAttribute('aria-pressed', active);
      $('#' + btn.dataset.view).hidden = !active;
    }
  }
  for (const btn of document.querySelectorAll('#caseTabs button')) btn.onclick = () => view(btn.dataset.view);
  function renderResults(bug) {
    $('#findings').replaceChildren();
    for (const item of bug.results) {
      const box = el('details', '');
      box.open = item === bug.results[0];
      box.append(el('summary', item.provider + ' · ' + stamp(item.time)));
      for (const [key, title] of Object.entries(titles)) box.append(el('b', title), el('pre', item.data[key]));
      $('#findings').append(box);
    }
    $('#history').replaceChildren();
    for (const item of bug.log) {
      const row = el('div', '');
      row.append(el('small', stamp(item.time)), el('strong', item.action), el('div', item.note));
      $('#history').append(row);
    }
    $('#linked').replaceChildren();
    if (issuePattern.test(bug.issue)) {
      const link = el('a', 'View linked issue ↗');
      link.href = bug.issue;
      link.target = '_blank';
      link.rel = 'noreferrer';
      $('#linked').append(link);
    }
    $('#createIssue').disabled = !!bug.issue;
    $('#identity').replaceChildren(el('span', bug.status, 'state ' + bug.status),
      '  ·  ' + bug.priority + ' priority  ·  ' + (bug.fixture ? 'Checkout demo' : bug.id.slice(0, 8)));
    $('#priority').value = bug.priority;
    $('#progress').value = bug.status;
    $('#testDemo').hidden = !bug.fixture;
    list();
  }
  function openCase(id) {
    selected = id;
    notice('');
    const bug = read(id);
    $('#ticket').hidden = !bug;
    $('#emptyBoard').hidden = !!bug;
    list();
    if (!bug) return;
    $('#caseTitle').textContent = bug.title;
    $('#facts').replaceChildren();
    for (const [label, value] of [['Expected', bug.expected], ['Observed', bug.actual]]) {
      const block = el('div', '');
      block.append(el('b', label), value);
      $('#facts').append(block);
    }
    $('#caseSteps').textContent = bug.steps + '\n' + bug.environment;
    $('#snippet').value = bug.fixture ? fixtureCode : '';
    $('#changeNote').value = '';
    $('#diagnostic').textContent = pending === id ? 'Review in progress...' : '';
    $('#issueTitle').value = bug.title.slice(0, 240);
    $('#issueBody').value = report(bug).split('\n').slice(2).join('\n').trim();
    $('#issueURL').value = bug.issue || '';
    renderResults(bug);
    view('diagnose');
  }
  $('#query').oninput = refresh;
  $('#filter').onchange = refresh;
  tab.addEventListener('click', () => {
    refresh();
    window.scrollTo(0, 0);
    fetch('/settings').then(r => r.json()).then(settings => {
      directRepo = settings.repository;
      if (directRepo) $('#repo').value = directRepo;
      publishMode();
    }).catch(() => publishMode());
  });
  window.addEventListener('storage', event => {
    if (event.key?.startsWith(prefix) && !$('#tracker').hidden) {
      if (!read(selected)) refresh();
      else renderResults(read(selected));
    }
  });
  $('#updateBug').onclick = () => {
    const bug = read(selected);
    const note = $('#changeNote').value.trim();
    const status = $('#progress').value;
    if (!note && status !== bug.status) return notice('Add a note explaining this status change.');
    if (status === 'Verified' && bug.status !== status) return notice('Run the checkout verification first.');
    const action = bug.status === status ? 'Updated ' + status : bug.status + ' → ' + status;
    bug.status = status;
    bug.priority = $('#priority').value;
    if (!persist(bug, action + ' · ' + bug.priority, note)) return;
    $('#changeNote').value = $('#filter').value = '';
    renderResults(bug);
    notice('Saved to fix history.');
  };
  $('#deleteCase').onclick = () => {
    if (pending === selected || !confirm('Delete this local report and all its history? This cannot be undone.')) return;
    localStorage.removeItem(prefix + selected);
    refresh();
  };
  $('#exportCase').onclick = () => {
    const bug = read(selected);
    const link = el('a', '');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(bug, null, 2)], { type: 'application/json' }));
    link.download = 'bug-' + bug.id.slice(0, 8) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };
  async function send(route, data) {
    const response = await fetch(route, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data) });
    if (!response.ok) throw Error();
    return response.json();
  }
  async function review(codex) {
    notice('');
    const bug = read(selected);
    const code = $('#snippet').value.trim();
    if (pending) return notice('An investigation is already running.');
    if (codex && !code) return notice('Paste the relevant source excerpt first.');
    if (codex && !confirm('Send the saved report and source excerpt to Codex for read-only review? Remove any private information first.')) return;
    const provider = codex ? 'Codex' : 'Local AI';
    pending = bug.id;
    $('#localReview').disabled = $('#codexReview').disabled = true;
    $('#diagnostic').textContent = provider + ' is checking the evidence. You can switch reports while it runs.';
    try {
      const data = await send(codex ? '/codex' : '/investigate', { report: report(bug), code, confirm: codex });
      const current = read(bug.id);
      if (!current) return;
      current.results.unshift({ data, provider, time: Date.now() });
      if (current.status === 'Open') current.status = 'Investigating';
      if (!persist(current, provider + ' review', data.hypothesis)) return;
      if (selected === bug.id) {
        $('#filter').value = '';
        renderResults(current);
        $('#diagnostic').textContent = 'Hypothesis only. Check the evidence before changing code.';
        if (!$('#diagnose').hidden && !$('#tracker').hidden) $('#findings').scrollIntoView({ block: 'nearest' });
      } else list();
    } catch {
      if (selected === bug.id) $('#diagnostic').textContent = codex ?
        'Codex review failed. Check the CLI installation and sign-in, or try local AI.' :
        'Local analysis unavailable. Check Ollama or wait for another analysis to finish.';
    } finally {
      pending = '';
      $('#localReview').disabled = $('#codexReview').disabled = false;
    }
  }
  $('#localReview').onclick = () => review(false);
  $('#codexReview').onclick = () => review(true);
  $('#testDemo').onclick = async () => {
    const id = selected;
    if (!read(id)?.fixture) return;
    $('#testDemo').disabled = true;
    notice('Running Playwright on the original and patched checkouts...');
    try {
      const { before, after } = await send('/verify', { steps: ['add', 'add', 'discount'], expected: 1800 });
      const bug = read(id);
      if (!bug?.fixture) return;
      const passed = before === 2000 && after === 1800;
      bug.status = passed ? 'Verified' : 'Investigating';
      const proof = 'Original INR ' + before + ' → patch INR ' + after + ' · expected INR 1800';
      if (!persist(bug, passed ? 'Verified by Playwright' : 'Verification failed', proof)) return;
      if (selected === id) {
        $('#filter').value = '';
        renderResults(bug);
        notice(proof);
      } else list();
    } catch { notice('Replay failed to run. The saved status has not changed.'); }
    finally { $('#testDemo').disabled = false; }
  };
  function publishMode() {
    const direct = directRepo && directRepo === $('#repo').value.trim();
    $('#createIssue').textContent = direct ? 'Create GitHub issue' : 'Open GitHub issue form ↗';
    $('#publishHint').textContent = direct ? 'Direct posting configured. Confirm to publish the reviewed text.' :
      'Finish submission on GitHub, then paste the issue URL below. Contents will appear in the browser URL.';
    return direct;
  }
  $('#repo').oninput = publishMode;
  $('#copyIssue').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('#issueBody').value);
      notice('Copied the issue description.');
    } catch { $('#issueBody').select(); notice('Use Ctrl+C to copy the selected text.'); }
  };
  function linkIssue(id, url) {
    const bug = read(id);
    if (!bug || !issuePattern.test(url)) return notice('Enter a github.com issue URL ending in /issues/123.');
    bug.issue = url;
    if (!persist(bug, 'GitHub issue linked', url)) return notice('Save this URL separately. ' + url);
    if (selected === id) {
      $('#issueURL').value = url;
      renderResults(bug);
      notice('GitHub issue linked.');
    }
  }
  $('#linkIssue').onclick = () => linkIssue(selected, $('#issueURL').value.trim());
  $('#createIssue').onclick = async () => {
    const id = selected;
    const repo = $('#repo').value.trim();
    const title = $('#issueTitle').value.trim();
    const body = $('#issueBody').value.trim();
    if (!/^[a-z\d][a-z\d-]{0,38}\/[a-z\d_-][a-z\d._-]{0,99}$/i.test(repo) || !title || !body) {
      return notice('Enter owner/repository, an issue title and a description.');
    }
    if (!publishMode()) {
      const url = new URL('https://github.com/' + repo + '/issues/new');
      url.searchParams.set('title', title);
      url.searchParams.set('body', body);
      if (url.href.length > 7000) {
        url.searchParams.delete('body');
        notice('Long report. Copy the description and paste it in GitHub.');
      }
      window.open(url.href, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!confirm('Publish this issue to ' + repo + '? It may be public.')) return;
    $('#createIssue').disabled = true;
    try {
      const { url } = await send('/issue', { title, body, repo, confirm: true });
      linkIssue(id, url);
    } catch {
      if (selected === id) $('#createIssue').disabled = false;
      notice('Could not confirm publication. Check GitHub before retrying to avoid a duplicate.');
    }
  };
  const fixtureCode = "let qty = 0;\nlet discounted = false;\ndocument.querySelectorAll('button').forEach(button => button.onclick = () => {\n  if (button.id === 'add') qty++;\n  else discounted = true;\n  document.querySelector('#count').textContent = qty;\n  document.querySelector('#total').textContent = qty * (discounted && !location.search ? 900 : 1000);\n  document.querySelector('#feedback').textContent = discounted ? '✓ Coupon accepted · 10% off' : '';\n  if (parent !== window) parent.postMessage(button.id, location.origin);\n});";
})();
