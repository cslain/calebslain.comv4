// The three handgun recordings in Lab.1, with both mic positions for each.
// Shuffle the takes, switching mic each time a particular sound comes back.
// Original CC0 samples, The Free Firearm Sound Library (OpenGameArt).
// Keep gunfire on the gallery compressor, outside the piano recording bus.
export function createSound(getContext, getBus, soundOn = () => true) {
  const names = ['revolver-38', 'revolver-22', 'pistol-45'];
  const cache = Array(7).fill(null), loading = cache.slice(), voices = new Set();
  const mic = names.map(() => Math.random() < .5 ? 0 : 1);
  let previous = -1, remaining = 7;
  function choose(){
    let available = 0;
    for(let i=0;i<3;i++)if(cache[i]||cache[i+3])available |= 1<<i;
    if(!available)return null;
    if(!(remaining & available))remaining = 7;
    let options = remaining & available;
    const different = previous<0?7:7^(1<<previous);
    if(options & different)options &= different;
    // Before the final sample arrives, skip a repeat if another is ready.
    else if(available & different)options = available & different;
    const picks=[];
    for(let i=0;i<3;i++)if(options & (1<<i))picks.push(i);
    const n=picks[Math.floor(Math.random()*picks.length)];
    previous=n;remaining &= ~(1<<n);
    const slot=cache[n+3*mic[n]] ? mic[n] : 1-mic[n];
    mic[n]=1-slot;
    return cache[n+3*slot]
  }
  const requests = new AbortController();
  let out, backup, dead = false, retryAfter = 0;

  function context() {
    if (dead || !soundOn()) return null;
    try {
      const ac = getContext();
      if (!ac || ac.state === 'closed') return null;
      if (ac.state !== 'running') ac.resume().catch(() => {});
      return ac;
    } catch { return null; }
  }

  function load(ac) {
    return Promise.all(cache.map((buffer, i) => {
      if (buffer) return buffer;
      if (loading[i]) return loading[i];
      const url = i===6 ? new URL('./audio/headlamp-glass.mp3', import.meta.url) : new URL('./audio/' + names[i%3] + '-' + (i<3?1:2) + '.mp3', import.meta.url);
      return loading[i] = fetch(url, {signal: requests.signal})
        .then(response => {
          if (!response.ok) throw Error('Sample unavailable');
          return response.arrayBuffer();
        })
        .then(data => ac.decodeAudioData(data))
        .then(decoded => { if (!dead) cache[i] = decoded; return decoded; })
        .catch(() => { retryAfter = performance.now() + 8000; return null; })
        .finally(() => { loading[i] = null; });
    }));
  }

  function warm() {
    const ac = context();
    return ac ? load(ac) : Promise.resolve([]);
  }

  // Build a single pair of distant, low-passed reflections for all voices.
  function mix(ac) {
    const input = ac.createGain(), bus = ac.createGain();
    bus.connect(getBus?.() || ac.destination);
    input.gain.value = .9;
    input.connect(bus);
    for (const [dt, level, hz] of [[.42, .26, 2200], [.95, .11, 1200]]) {
      const delay = ac.createDelay(1), filter = ac.createBiquadFilter(), g = ac.createGain();
      delay.delayTime.value = dt;
      filter.type = 'lowpass';
      filter.frequency.value = hz;
      g.gain.value = level / .9;
      input.connect(delay).connect(filter).connect(g).connect(bus);
    }
    return { input, bus };
  }

  // Only while offline or the first shot beats decode. No delayed double shot.
  function fallback(ac) {
    const b = ac.createBuffer(1, Math.ceil(.26 * ac.sampleRate), ac.sampleRate);
    const d = b.getChannelData(0);
    let phase = 0, lo = 0;
    for (let j = 0; j < d.length; j++) {
      const t = j / ac.sampleRate, v = Math.random() * 2 - 1;
      lo += (v - lo) * .23;
      phase += 2 * Math.PI * (42 + 128 * Math.exp(-t * 16)) / ac.sampleRate;
      d[j] = .72 * v * Math.exp(-t * 75) + (.6 * lo + .28 * Math.sin(phase)) * Math.exp(-t * 20);
    }
    return b;
  }

  function fire() {
    const ac = context();
    if (!ac) return false;
    const sample = choose();
    if (performance.now() >= retryAfter && cache.some((v,i)=>!v&&!loading[i])) load(ac);
    if (!out) out = mix(ac);
    const source = ac.createBufferSource();
    source.buffer = sample || (backup ||= fallback(ac));
    source.playbackRate.value = 1 + (Math.random() - .5) * .05;
    source.connect(out.input);
    source.onended = () => { source.disconnect(); voices.delete(source); };
    voices.add(source);
    // The earliest measured onset across the six takes is 14.8 ms.
    source.start(ac.currentTime, sample ? .012 : 0);
    return true;
  }

  let generation=0;
  async function shatter(distance,side) {
    const ac=context();
    if(!ac)return;
    const start=ac.currentTime,session=generation;
    // Capture the shot time before any pending sample decode. Mute, pause
    // and room changes invalidate pending hits along with playing voices.
    const sample=cache[6]||await (loading[6]||load(ac).then(samples=>samples[6]));
    if(!sample||generation!==session||dead||!soundOn()||ac.state==='closed')return;
    const range=Math.max(0,Math.min(distance,72));
    const when=start+.06+range/343;
    if(ac.currentTime-when>.42)return;
    if(!out)out=mix(ac);
    const source=ac.createBufferSource(),tone=ac.createBiquadFilter(),level=ac.createGain();
    source.buffer=sample;
    source.playbackRate.value=side<0?.921:1.047;
    tone.type='lowpass';tone.frequency.value=12000-78*range;tone.Q.value=.48;
    level.gain.value=1.04/(1+range*.009);
    source.connect(tone).connect(level).connect(out.input);
    source.onended=()=>{source.disconnect();tone.disconnect();level.disconnect();voices.delete(source)};
    voices.add(source);
    source.start(Math.max(when,ac.currentTime))
  }

  function stop() {
    generation++;
    for (const voice of voices) {
      voice.onended = null;
      voice.stop();
      voice.disconnect();
    }
    voices.clear();
    if (out) { out.input.disconnect(); out.bus.disconnect(); out = null; }
  }

  function dispose() {
    dead = true;
    requests.abort();
    stop();
    cache.fill(null);
    backup = null;
  }
  return { warm, fire, shatter, stop, dispose };
}
