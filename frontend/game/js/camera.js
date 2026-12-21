// camera.js - follows the player (crisp, integer offsets) and can lean in on a point:
// focus(point, zoom) eases the view toward `point` while zooming; unfocus() eases back.
// Used by the photo examine view, the clue scroll and the TV watch mode.

import { clamp, lerp, easeInOut } from './draw.js';

const FOCUS_TIME = 0.45; // seconds for a full zoom in/out

export function createCamera() {
  let k = 0;              // 0 = following the player, 1 = fully focused
  let target = null;      // focus point (world px) or null
  let zoomTo = 1;
  let fx = 0, fy = 0;     // current (smoothed) focus point
  let last = { z: 1, tx: 0, ty: 0 };

  // classic follow camera: centre on the player, clamp to the scene, centre small scenes
  function follow(scene, player, view) {
    const axis = (center, v, size) =>
      size <= v ? Math.round((size - v) / 2) : Math.round(Math.min(size - v, Math.max(0, center - v / 2)));
    const camX = axis(player.x + 8, view.w, scene.width);
    const camY = axis(player.y + 8, view.h, scene.height);
    return [camX + view.w / 2, camY + view.h / 2];
  }

  return {
    get k() { return k; },
    get focused() { return !!target; },
    focus(pt, zoom = 2) {
      if (!target) { fx = pt.x; fy = pt.y; }
      target = { x: pt.x, y: pt.y };
      zoomTo = Math.max(1, zoom);
    },
    unfocus() { target = null; },
    reset() { target = null; k = 0; zoomTo = 1; },
    update(dt) {
      k = clamp(k + (target ? dt : -dt) / FOCUS_TIME, 0, 1);
      if (target) {
        const a = Math.min(1, dt * 10);
        fx += (target.x - fx) * a;
        fy += (target.y - fy) * a;
      }
    },
    // returns the transform for this frame: screen = world * z + (tx, ty)
    compute(scene, player, view) {
      const [bx, by] = follow(scene, player, view);
      const e = easeInOut(k);
      const z = e >= 1 ? zoomTo : Math.exp(Math.log(zoomTo) * e);
      const cx = lerp(bx, fx, e), cy = lerp(by, fy, e);
      last = { z, tx: Math.round(view.w / 2 - cx * z), ty: Math.round(view.h / 2 - cy * z) };
      return last;
    },
    transform: () => last,
    toScreen: (x, y) => [x * last.z + last.tx, y * last.z + last.ty],
  };
}
