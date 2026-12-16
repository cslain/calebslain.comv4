// Picture checks done inside the page (no image library needed): decode a screenshot on a canvas.
export async function analyse(page, png) {
  return page.evaluate(async b64 => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
    const c = new OffscreenCanvas(img.width, img.height); const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    // centre 60% only, so overlay buttons at the edges do not count as "picture"
    const x0 = img.width * .2 | 0, y0 = img.height * .2 | 0, w = img.width * .6 | 0, h = img.height * .6 | 0;
    const d = g.getImageData(x0, y0, w, h).data, seen = new Set(); let sum = 0, sum2 = 0, n = 0;
    for (let i = 0; i < d.length; i += 4 * 7) {
      seen.add((d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4);
      const l = .3 * d[i] + .59 * d[i + 1] + .11 * d[i + 2]; sum += l; sum2 += l * l; n++;
    }
    const mean = sum / n;
    return { colours: seen.size, mean: +mean.toFixed(1), std: +Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(1) };
  }, png.toString('base64'));
}

// Mean difference (0-255) between two screenshots, sampled coarsely.
export async function difference(page, a, b) {
  return page.evaluate(async ([x, y]) => {
    const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
    const [i, j] = await Promise.all([load(x), load(y)]);
    const get = im => { const c = new OffscreenCanvas(160, 90); const g = c.getContext('2d'); g.drawImage(im, 0, 0, 160, 90); return g.getImageData(0, 0, 160, 90).data; };
    const p = get(i), q = get(j); let s = 0;
    for (let k = 0; k < p.length; k += 4) s += Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]);
    return +(s / (p.length / 4) / 3).toFixed(2);
  }, [a.toString('base64'), b.toString('base64')]);
}

// The same on a coarse grid (cols x rows blocks, each the mean colour of its area): for pictures whose detail moves (scenery passing a
// train window) but whose overall light and colour must be the same. A black or flat picture against a drawn one scores about 100.
export async function differenceBlocks(page, a, b, cols = 2, rows = 2) {
  return page.evaluate(async ([x, y, cols, rows]) => {
    const load = async s => createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob());
    const [i, j] = await Promise.all([load(x), load(y)]);
    const get = im => { const c = new OffscreenCanvas(cols, rows); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cols, rows); return g.getImageData(0, 0, cols, rows).data; };
    const p = get(i), q = get(j); let s = 0;
    for (let k = 0; k < p.length; k += 4) s += Math.abs(p[k] - q[k]) + Math.abs(p[k + 1] - q[k + 1]) + Math.abs(p[k + 2] - q[k + 2]);
    return +(s / (p.length / 4) / 3).toFixed(2);
  }, [a.toString('base64'), b.toString('base64'), cols, rows]);
}

// A picture counts as "drawn" when it has plenty of colours and real contrast.
export const looksDrawn = a => a.colours > 150 && a.std > 12;
