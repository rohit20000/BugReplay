'use strict';
const prepare = $('#prepare');
const analyze = $('#analyze');
const aiStatus = $('#aiStatus');
const frames = $('#frames');
let run = 0;
let candidate;


function resetAI() {
  run++;
  if (!clipUrl) aiUsed = false;
  candidate = null;
  prepare.disabled = false;
  frames.replaceChildren();
  $('#review').hidden = analyze.hidden = prepare.hidden = true;
  aiStatus.textContent = 'Open a recording to preview frames for local analysis.';
}
clip.addEventListener('change', resetAI);
player.addEventListener('loadedmetadata', () => {
  if (!ready) return;
  prepare.hidden = false;
  aiStatus.textContent = 'Choose the frames to analyze. Short clips work best.';
});
player.addEventListener('error', resetAI);
editor.addEventListener('reset', resetAI);

function waitFor(media, name) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(fail, 8000);
    function fail() {
      cleanup();
      reject(Error('Frame unavailable'));
    }
    function done() { cleanup(); resolve(); }
    function cleanup() {
      clearTimeout(timer);
      media.removeEventListener('error', fail);
      media.removeEventListener(name, done);
    }
    media.addEventListener(name, done);
    media.addEventListener('error', fail);
  });
}

prepare.onclick = async () => {
  const token = ++run;
  const video = document.createElement('video');
  video.muted = true;
  prepare.disabled = true;
  frames.replaceChildren();
  $('#review').hidden = analyze.hidden = true;
  aiStatus.textContent = 'Sampling the video on this device...';
  try {
    video.src = clipUrl;
    await waitFor(video, 'loadeddata');
    if (!Number.isFinite(video.duration)) {
      video.currentTime = 1e8;
      await waitFor(video, 'seeked');
    }
    if (!Number.isFinite(video.duration)) throw Error();
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 960 / video.videoWidth, 720 / video.videoHeight);
    canvas.width = Math.round(scale * video.videoWidth);
    canvas.height = Math.round(scale * video.videoHeight);
    const ctx = canvas.getContext('2d');
    for (const portion of [0.01, 0.25, 0.5, 0.75, 0.99]) {
      video.currentTime = video.duration * portion;
      await waitFor(video, 'seeked');
      if (token !== run) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const label = document.createElement('label');
      const image = new Image();
      image.src = canvas.toDataURL('image/jpeg', 0.78);
      image.alt = 'Frame at ' + video.currentTime.toFixed(1) + 's';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = true;
      label.append(image, check, video.currentTime.toFixed(1) + 's');
      frames.append(label);
    }
    aiStatus.textContent = 'Uncheck private frames. Only selected images and your expected result go to Ollama on this computer.';
    analyze.hidden = false;
    analyze.disabled = false;
  } catch {
    if (token === run) aiStatus.textContent = 'Could not sample this clip. Try a seekable WebM or MP4.';
  } finally {
    video.removeAttribute('src');
    video.load();
    if (token === run) prepare.disabled = false;
  }
};

analyze.onclick = async () => {
  const images = [...frames.querySelectorAll('input:checked')].map(el => el.previousElementSibling.src.split(',')[1]);
  if (!images.length) {
    aiStatus.textContent = 'Select at least one frame.';
    return;
  }
  const token = ++run;
  analyze.disabled = prepare.disabled = true;
  $('#review').hidden = true;
  aiStatus.textContent = 'Local AI is reviewing the frames. This can take up to three minutes.';
  try {
    const response = await fetch('/analyze', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ images, expected: $('#expected').value.slice(0, 1000) })
    });
    if (!response.ok) throw Error();
    const draft = await response.json();
    if (token !== run) return;
    candidate = draft;
    $('#suggestion').textContent = [draft.title, ...draft.steps.map((step, i) => (i + 1) + '. ' + step), draft.observed].join('\n');
    $('#review').hidden = false;
    aiStatus.textContent = 'AI draft only. Verify every step and value against the clip before applying.';
  } catch {
    if (token === run) aiStatus.textContent = 'No draft received. Check that Ollama is running with a local vision model, then retry with fewer frames. Manual editing is available.';
  } finally {
    if (token === run) analyze.disabled = prepare.disabled = false;
  }
};

$('#apply').onclick = () => {
  if (!candidate) return;
  if ([$('#summary'), notes, $('#actual')].some(field => field.value.trim()) &&
      !confirm('Replace your title, steps and actual result with the draft?')) return;
  $('#summary').value = candidate.title;
  notes.value = candidate.steps.join('\n');
  $('#actual').value = candidate.observed;
  aiUsed = true;
  preview();
  $('#review').hidden = true;
  aiStatus.textContent = 'Applied. Edit the report and confirm the expected result below.';
};