// The canvases that everything is painted on. The graphics chip draws them, except in browsers where
// that leaves gaps: inside a tilted clip, the edge of one shape cuts through the shape under it.

const context = (inMemory) => document.createElement('canvas').getContext('2d', { alpha: false, willReadFrequently: inMemory });

// Paints white bars that overlap inside a tilted clip, then looks for anything else between them.
function leavesGaps() {
  const ctx = context(false);
  ctx.canvas.width = ctx.canvas.height = 16;
  ctx.translate(8, 8);
  ctx.rotate(0.3);
  ctx.beginPath();
  ctx.rect(-6, -6, 12, 12);
  ctx.clip();
  ctx.fillStyle = '#fff';
  for (let x = -7; x < 7; x += 1.3) ctx.fillRect(x, -8, 2.7, 16);
  return ctx.getImageData(5, 5, 6, 6).data.some((value) => value < 250);
}

const inMemory = leavesGaps();

/** A canvas to paint on, as its drawing context. */
export const createPlate = () => context(inMemory);
