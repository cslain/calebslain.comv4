'use strict';

// Unmodified npm opus-recorder@8.0.5 (Chris Rudmin). MIT and bundled
// libopus / Speex BSD notices are in opus-recorder-8.0.5/LICENSE.md.
importScripts('opus-recorder-8.0.5/encoderWorker.min.js');

// The bundled recorder assumes an 80 ms lead-in. Our WAV begins on the
// first attack, so use libopus's actual delay for OpusHead and end trimming.
function lookahead(codec) {
  const ptr = codec._malloc(8);
  try {
    // The third argument to Emscripten's variadic ctl points to the arguments.
    codec.HEAP32[ptr >> 2] = ptr + 4;
    if (codec._opus_encoder_ctl(codec.encoder, 4027, ptr)) throw Error('OPUS_GET_LOOKAHEAD');
    return codec.HEAP32[(ptr + 4) >> 2];
  } finally {
    codec._free(ptr);
  }
}

async function encode(wav) {
  const header = new DataView(await wav.slice(0, 44).arrayBuffer());
  if (header.getUint32(0) !== 0x52494646 || header.getUint32(8) !== 0x57415645 ||
      header.getUint32(12) !== 0x666d7420 || header.getUint16(20, true) !== 1 ||
      header.getUint16(22, true) !== 2 || header.getUint32(24, true) !== 48000 ||
      header.getUint16(34, true) !== 16 || header.getUint32(36) !== 0x64617461 ||
      header.getUint32(40, true) !== wav.size - 44) throw Error('WAV');

  // Each file has a single stream. Keep its serial stable so the server can
  // recognize retries after an interrupted upload by the signed bytes.
  const codec = new OggOpusEncoder({
    numberOfChannels: 2, originalSampleRate: 48000, encoderSampleRate: 48000,
    encoderBitRate: 160000, encoderComplexity: 8, encoderFrameSize: 20, serial: 1
  }, Module);
  try {
    codec.setOpusControl(4006, 0); // OPUS_SET_VBR(false). 4 minutes fits in 6 MiB.
    const skip = lookahead(codec);
    const id = codec.generateIdPage().page;
    const head = new DataView(id.buffer);
    head.setUint16(27 + id[26] + 10, skip, true);
    head.setUint32(22, 0, true);
    head.setUint32(22, codec.getChecksum(id), true);
    const pages = [id, codec.generateCommentPage().page];

    // Read a second at a time. PCM is already interleaved at the output rate,
    // so copy straight into libopus, bypassing the recorder's resampler.
    const end = (wav.size - 44) / 4 + skip;
    const frame = codec.encoderSamplesPerChannel;
    for (let start = 0; start < end; start += 48000) {
      const pos = 44 + start * 4;
      const pcm = new Int16Array(await wav.slice(pos, pos + 48000 * 4).arrayBuffer());
      for (let i = 0; i < 48000 && start + i < end; i += frame) {
        const input = codec.encoderBuffer;
        const count = Math.max(0, Math.min(input.length, pcm.length - i * 2));
        for (let j = 0; j < count; j++) input[j] = pcm[i * 2 + j] / 32768;
        if (count < input.length) input.fill(0, count);
        const bytes = codec._opus_encode_float(codec.encoder, codec.encoderBufferPointer,
          frame, codec.encoderOutputPointer, codec.encoderOutputMaxLength);
        if (bytes !== 400) throw Error('Opus packet');
        codec.segmentPacket(bytes);
      }
      // 50 packets of 400 bytes use 100 of the page's 255 available segments.
      // Mark the final audio page itself and discard its last frame's padding.
      if (start + 48000 >= end) {
        codec.headerType = 4;
        codec.granulePosition = end;
      }
      pages.push(codec.generatePage().page);
    }
    return new Blob(pages, {type: 'audio/ogg'});
  } finally {
    codec.destroy();
  }
}

self.onmessage = async ({data}) => {
  try { self.postMessage(await encode(data)); }
  catch { self.postMessage(null); }
};
