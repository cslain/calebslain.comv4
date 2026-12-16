// Page-side functions for tests/published-*.test.mjs. Each runs inside the page (page.evaluate) and needs the test hook window.__T
// (openPage({ hook: true })). Nothing here changes the page except opening the train's lock door as a control, last.

// docs/todo.md row 8. The lock door sits in the train corridor at x 1.0, z -21 (measured Dec 16: the one cell on the grid that
// canStand answers differently with Ft.setDoor(true) on and off). A flood fill over canStand from the corridor must not reach
// the room beyond it (x 3, z -21) while the door is closed, and must reach it once it is opened.
export function lockDoorChecks() {
  const g = window.__gallery;
  const reach = () => {
    const step = 0.25, key = (x, z) => Math.round(x / step) + ',' + Math.round(z / step), seen = new Set(), q = [[0, -19.2]];
    seen.add(key(0, -19.2));
    while (q.length) {
      const [x, z] = q.pop();
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const nx = x + dx, nz = z + dz;
        if (nx < -2 || nx > 8 || nz < -33 || nz > -12) continue;
        const k = key(nx, nz);
        if (seen.has(k) || !g.canStand(nx, nz)) continue;
        seen.add(k); q.push([nx, nz]);
      }
    }
    return seen.has(key(3, -21));
  };
  const out = { stored: localStorage.getItem('slain-galleries-door-open'), closed: {}, open: {} };
  out.closed = { reported: g.clues().door, doorCell: g.canStand(1.0, -21), reach: reach() };
  window.__T('Ft.setDoor(true,true)');
  out.open = { reported: g.clues().door, doorCell: g.canStand(1.0, -21), reach: reach() };
  window.__T('Ft.setDoor(false,true)');
  return out;
}

// docs/todo.md row 11: elements that show the ?dbg=1 readout or the Close test box. Empty when neither is visible.
export function debugBoxesShown() {
  const shown = [], vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
  const cl = document.getElementById('cldiag');
  if (cl && vis(cl)) shown.push('#cldiag');
  for (const d of document.querySelectorAll('div')) if (/^m=[\d-]/.test(d.textContent) && /tex=\d+ geo=\d+/.test(d.textContent) && vis(d)) shown.push('readout: ' + d.textContent.slice(0, 80));
  return shown;
}
