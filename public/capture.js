'use strict';
const recordButton = $('#record');
const stopButton = $('#stopCapture');
const captureStatus = $('#captureStatus');
let session;
function notifyExtension(state) {
  if (location.hash === '#capture') window.postMessage({ bugReplayState: state }, location.origin);
}
function setCaptureUI(active) {
  recordButton.hidden = active;
  stopButton.hidden = !active;
  $('#cancelCapture').hidden = !active;
  for (const control of [clip, $('#openDemo'), $('#discard'), $('#example'), ...tabs]) control.disabled = active;
  document.title = active ? 'REC | BugReplay' : 'BugReplay | Video report';
}
function cleanupCapture(message) {
  if (session) {
    clearTimeout(session.timeout);
    session.worker.terminate();
    session.track.stop();
    session = null;
  }
  setCaptureUI(false);
  recordButton.disabled = false;
  captureStatus.textContent = message;
  notifyExtension('finished');
}
function stopCapture() {
  if (!session || session.stopping) return;
  session.stopping = true;
  captureStatus.textContent = 'Preparing your replay...';
  session.worker.postMessage('stop');
  session.track.stop();
  clearTimeout(session.timeout);
  session.timeout = setTimeout(() => cleanupCapture('Could not finish encoding. Try again.'), 15000);
}
async function startCapture(id) {
  if (session || recordButton.disabled || $('#openDemo').disabled) return;
  if (clipUrl && !confirm('Replace the current clip? Save it first if you need it.')) return;
  let stream;
  recordButton.disabled = true;
  captureStatus.textContent = 'Waiting for a tab...';
  try {
    if (!window.MediaStreamTrackProcessor || !window.VideoEncoder) throw Error('unsupported');
    stream = id ? await navigator.mediaDevices.getUserMedia({
      audio: false, video: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: id } }
    }) : await navigator.mediaDevices.getDisplayMedia({
      video: { displaySurface: 'browser', frameRate: { ideal: 12, max: 15 } },
      audio: false, selfBrowserSurface: 'exclude', monitorTypeSurfaces: 'exclude', surfaceSwitching: 'exclude'
    });
    const track = stream.getVideoTracks()[0];
    if (!id && track.getSettings().displaySurface !== 'browser') throw Error('tab');
    const worker = new Worker('/encoder.js');
    session = { worker, track };
    setCaptureUI(true);
    player.pause();
    track.onended = stopCapture;
    session.timeout = setTimeout(() => cleanupCapture('No video frames received. Try again.'), 12000);
    worker.onerror = () => cleanupCapture('Recording failed. Try Chrome or import a WebM.');
    worker.onmessage = ({ data }) => {
      if (session?.worker !== worker) return;
      if (data.error) return cleanupCapture(data.error);
      if (data.buffer) {
        const transfer = new DataTransfer();
        transfer.items.add(new File([data.buffer], 'bugreplay-' + Date.now() + '.webm', { type: 'video/webm' }));
        cleanupCapture('Recording ready. Save the video before leaving.');
        clip.files = transfer.files;
        clip.dispatchEvent(new Event('change'));
        return;
      }
      if (!session.stopping) {
        clearTimeout(session.timeout);
        if (!data.seconds) notifyExtension('started');
        captureStatus.textContent = 'Recording • ' + data.seconds + 's elapsed · keeping the latest 60s';
      }
    };
    const { readable } = new MediaStreamTrackProcessor({ track });
    worker.postMessage(readable, [readable]);
  } catch (error) {
    stream?.getTracks().forEach(track => track.stop());
    cleanupCapture(error.message === 'unsupported' ? 'Use a current desktop Chrome browser to record.' :
      error.message === 'tab' ? 'Choose a browser tab. Windows and screens are excluded.' :
      error.name === 'NotAllowedError' ? 'Sharing was cancelled or denied. Open the site in a second Chrome tab, choose Record tab and select that site in the sharing window.' :
      error.name === 'NotReadableError' ? 'Chrome could not read this tab. Stop any other capture and retry.' :
      'Recording did not start. Open the dashboard in desktop Chrome and select a different browser tab.');
  }
}
recordButton.onclick = () => startCapture();
stopButton.onclick = stopCapture;
$('#cancelCapture').onclick = () => cleanupCapture('Recording discarded.');
window.addEventListener('pagehide', () => { if (session) cleanupCapture('Capture ended.'); });
window.addEventListener('message', event => {
  if (event.origin !== location.origin || event.source !== window || location.hash !== '#capture') return;
  if (event.data?.captureCommand === 'choose') {
    captureStatus.textContent = 'Chrome needs a tab selection. Click Record tab and choose the page you want to test.';
    recordButton.focus();
  }
  if (event.data?.captureCommand === 'stop') stopCapture();
  if (event.data?.captureCommand === 'start' && typeof event.data.id === 'string') startCapture(event.data.id);
});
$('#saveVideo').onclick = () => {
  if (!ready) return;
  const link = document.createElement('a');
  link.href = clipUrl;
  link.download = clip.files[0].name;
  link.click();
};
$('#openDemo').onclick = async () => {
  const button = $('#openDemo');
  button.disabled = true;
  try {
    const response = await fetch('/example.webm');
    if (!response.ok) throw Error();
    const data = await response.blob();
    if (!clearDraft()) return;
    const transfer = new DataTransfer();
    transfer.items.add(new File([data], 'checkout.webm', { type: 'video/webm' }));
    clip.files = transfer.files;
    clip.dispatchEvent(new Event('change'));
    $('#environment').value = 'Studio Supply demo checkout, Chromium';
    $('#expected').value = 'After applying 10% off to two headphones the total should fall from INR 2,000 to INR 1,800.';
    captureStatus.textContent = 'Demo loaded. Review the selected moments, then choose Analyze video & draft report.';
    preview();
  } catch { captureStatus.textContent = 'Could not load the sample. Restart the local server and retry.'; }
  finally { button.disabled = false; }
};
