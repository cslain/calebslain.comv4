// node:test reporter: plain lines on stdout, plus a JSON list of results in $TEST_RESULTS.
import fs from 'node:fs';

export default async function* reporter(source) {
  const results = [];
  for await (const ev of source) {
    if (ev.type === 'test:pass' || ev.type === 'test:fail') {
      if (ev.data.details && ev.data.details.type === 'suite') continue;
      const ok = ev.type === 'test:pass';
      const secs = +((ev.data.details.duration_ms || 0) / 1000).toFixed(1);
      const err = ok ? null : String((ev.data.details.error && (ev.data.details.error.cause || ev.data.details.error).message) || 'failed').split('\n').slice(0, 6).join('\n');
      const skipped = ok && ev.data.skip != null && ev.data.skip !== false;   // a test left out on purpose (say why in the line)
      results.push({ name: ev.data.name, ok, secs, error: err, ...(skipped ? { skipped: typeof ev.data.skip === 'string' ? ev.data.skip : true } : {}) });
      yield `${skipped ? 'SKIP' : ok ? 'PASS' : 'FAIL'}  ${ev.data.name} (${secs}s)${skipped && typeof ev.data.skip === 'string' ? ' ' + ev.data.skip : ''}\n${err ? '      ' + err.replace(/\n/g, '\n      ') + '\n' : ''}`;
    } else if (ev.type === 'test:diagnostic' && ev.data.message.startsWith('NOTE')) {
      yield ev.data.message + '\n';
    }
  }
  if (process.env.TEST_RESULTS) fs.writeFileSync(process.env.TEST_RESULTS, JSON.stringify(results, null, 1));
}
