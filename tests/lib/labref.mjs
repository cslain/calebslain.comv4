// TEST_LAB_REF=<git ref>: serve the lab folder as it was at that commit, from a copy unpacked under tests/.out.
// The working tree is not touched. Everything outside lab/ (media, data, the live page) still comes from the working tree.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function labFromRef(root, ref) {
  if (!ref) return null;
  const sha = execFileSync('git', ['rev-parse', '--verify', `${ref}^{commit}`], { cwd: root, encoding: 'utf8' }).trim();
  const dir = path.join(root, 'tests/.out/labref', sha.slice(0, 9));
  if (!fs.existsSync(path.join(dir, 'lab/index.html'))) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const tar = execFileSync('git', ['archive', sha, 'lab'], { cwd: root, maxBuffer: 1 << 30 });
    execFileSync('tar', ['-x', '-C', dir], { input: tar });
  }
  return { sha, short: sha.slice(0, 9), dir };
}
