'use strict';
const prepare = $('#prepare');
const analyze = $('#analyze');
const aiStatus = $('#aiStatus');
const frames = $('#frames');
let run = 0;
let candidate;


const focusFrame = $('#focusFrame');
function addFrame(video) {
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 960 / video.videoWidth, 720 / video.videoHeight);
  canvas.width = Math.round(scale * video.videoWidth);
  canvas.height = Math.round(scale * video.videoHeight);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const label = document.createElement('label');
  const image = new Image();
  image.src = canvas.toDataURL('image/jpeg', 0.78);
  image.alt = 'Frame at ' + video.currentTime.toFixed(1) + 's';
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.checked = true;
  label.append(image, check, video.currentTime.toFixed(1) + 's');
  label.dataset.time = video.currentTime;
  const labels = [...frames.children];
  if (labels.length === 5) {
    const distance = el => Math.abs(Number(el.dataset.time) - video.currentTime);
    labels.sort((a, b) => distance(a) - distance(b))[0].remove();
  }
  const next = [...frames.children].find(el => Number(el.dataset.time) > video.currentTime);
  frames.insertBefore(label, next || null);
}

focusFrame.onclick = () => {
  player.pause();
  if (player.readyState < 2 || player.seeking) {
    aiStatus.textContent = 'Play the clip, then pause when the bug is visible and try again.';
    return;
  }
  addFrame(player);
  analyze.hidden = analyze.disabled = false;
  $('#review').hidden = true;
  aiStatus.textContent = 'Added the paused moment. The closest preview is replaced when all five slots are full. Review the selected frames before analysis.';
};

function resetAI() {
  run++;
  $('#assist').hidden = true;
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
  $('#assist').hidden = false;
  prepare.click();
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
  focusFrame.disabled = prepare.disabled = true;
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
    for (const portion of [0.01, 0.25, 0.5, 0.75, 0.99]) {
      video.currentTime = video.duration * portion;
      await waitFor(video, 'seeked');
      if (token !== run) return;
      addFrame(video);
    }
    aiStatus.textContent = 'Describe what you expected. Uncheck private frames. Only selected images and your expectation go to local AI when you click Analyze.';
    analyze.hidden = false;
    analyze.disabled = false;
  } catch {
    if (token === run) aiStatus.textContent = 'Automatic previews failed. Pause on the bug and choose Use paused moment.';
  } finally {
    video.removeAttribute('src');
    video.load();
    if (token === run) focusFrame.disabled = prepare.disabled = false;
  }
};

analyze.onclick = async () => {
  const images = [...frames.querySelectorAll('input:checked')].map(el => el.previousElementSibling.src.split(',')[1]);
  if (!images.length) {
    aiStatus.textContent = 'Select at least one frame.';
    return;
  }
  const token = ++run;
  focusFrame.disabled = analyze.disabled = prepare.disabled = true;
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
    $('#review').scrollIntoView({ block: 'nearest' });
    aiStatus.textContent = 'AI draft only. Verify every step and value against the clip before applying.';
  } catch {
    if (token === run) aiStatus.textContent = 'No draft received. Check that Ollama is running with a local vision model, then retry with fewer frames. Manual editing is available.';
  } finally {
    if (token === run) focusFrame.disabled = analyze.disabled = prepare.disabled = false;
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
  $('#summary').focus();
  aiStatus.textContent = 'Applied. Edit the report and confirm the expected result below.';
};