(() => {
  'use strict';

  const workerURL = new URL('take-encode-worker.js', document.currentScript?.src || new URL('/calebslain.comv4/secretgallerylab3/lab/', location.href));

  // Only the signed copy needs compression. Pass the immutable Blob through
  // to a short-lived worker so the WAV stays available even if encoding fails.
  async function ogg(wav) {
    if (!(wav instanceof Blob) || wav.size <= 44 || (wav.size - 44) % 4 ||
        typeof Worker !== 'function' || typeof WebAssembly !== 'object') throw Error('format');
    const frames = (wav.size - 44) / 4;
    if (frames < 4800 || frames > 240 * 48000) throw Error('details');

    let worker, timeout;
    try {
      worker = new Worker(workerURL);
      return await new Promise((resolve, reject) => {
        const fail = () => reject(Error('format'));
        timeout = setTimeout(fail, 45000);
        worker.onerror = worker.onmessageerror = fail;
        worker.onmessage = ({data}) => {
          if (data instanceof Blob && data.type === 'audio/ogg' && data.size > 64) resolve(data);
          else fail();
        };
        worker.postMessage(wav);
      });
    } catch {
      throw Error('format');
    } finally {
      clearTimeout(timeout);
      worker?.terminate();
    }
  }

  window.PianoEncode = {ogg};
})();
