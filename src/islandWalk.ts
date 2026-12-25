// How the explorer lion of 「LAI 群島」 finds its way: the ground is a grid in
// the logo's coordinates, a route over it goes round landmarks and trees and
// over the bridges, and is then pulled straight wherever nothing stands in
// between, so that it walks like someone who knows the island.

export type Spot = readonly [number, number];

const MIN = [12, 26] as const;
const STEP = 1.5;
const COLUMNS = 130;
const ROWS = 126;

export type Ground = {
  // The nearest place to stand, if there is one within `reach`.
  nearest(x: number, y: number, reach?: number): Spot | null;
  // Corner to corner from one place to another; null over open water.
  route(from: Spot, to: Spot): Spot[] | null;
};

export function footing(free: (x: number, y: number) => boolean): Ground {
  const open = new Uint8Array(COLUMNS * ROWS);
  const at = (k: number): Spot => [
    MIN[0] + (k % COLUMNS) * STEP,
    MIN[1] + Math.floor(k / COLUMNS) * STEP,
  ];
  for (let k = 0; k < open.length; k++) open[k] = free(...at(k)) ? 1 : 0;

  const nearestCell = (x: number, y: number, reach = 40) => {
    let best = -1;
    let least = reach;
    for (let k = 0; k < open.length; k++) {
      if (!open[k]) continue;
      const [cx, cy] = at(k);
      const far = Math.hypot(cx - x, cy - y);
      if (far < least) {
        least = far;
        best = k;
      }
    }
    return best;
  };
  const clear = (a: Spot, b: Spot) => {
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = Math.ceil(far / 0.7);
    for (let k = 1; k < count; k++)
      if (
        !free(
          a[0] + ((b[0] - a[0]) * k) / count,
          a[1] + ((b[1] - a[1]) * k) / count,
        )
      )
        return false;
    return true;
  };

  return {
    nearest(x, y, reach) {
      if (free(x, y)) return [x, y];
      const cell = nearestCell(x, y, reach);
      return cell < 0 ? null : at(cell);
    },
    route(from, to) {
      if (clear(from, to)) return [from, to];
      const start = nearestCell(...from);
      const goal = nearestCell(...to);
      if (start < 0 || goal < 0) return null;
      const [gx, gy] = [goal % COLUMNS, Math.floor(goal / COLUMNS)];
      const ahead = (k: number) =>
        Math.hypot((k % COLUMNS) - gx, Math.floor(k / COLUMNS) - gy);
      const cost = new Float32Array(open.length).fill(Infinity);
      const back = new Int32Array(open.length).fill(-1);
      const edge = new Set([start]);
      cost[start] = 0;
      while (edge.size) {
        let here = -1;
        let least = Infinity;
        for (const k of edge) {
          const total = cost[k] + ahead(k);
          if (total < least) {
            least = total;
            here = k;
          }
        }
        if (here === goal) break;
        edge.delete(here);
        const column = here % COLUMNS;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const next = here + dx + dy * COLUMNS;
            if (
              !open[next] ||
              column + dx < 0 ||
              column + dx >= COLUMNS ||
              // No squeezing through between two corners
              (dx && dy && (!open[here + dx] || !open[here + dy * COLUMNS]))
            )
              continue;
            const far = cost[here] + Math.hypot(dx, dy);
            if (far >= cost[next]) continue;
            cost[next] = far;
            back[next] = here;
            edge.add(next);
          }
      }
      if (back[goal] < 0 && goal !== start) return null;
      const cells: Spot[] = [to];
      for (let k = goal; k >= 0; k = back[k]) cells.push(at(k));
      cells.push(from);
      cells.reverse();
      const path: Spot[] = [from];
      for (let k = 0; k < cells.length - 1; ) {
        let far = k + 1;
        for (let n = cells.length - 1; n > far; n--)
          if (clear(cells[k], cells[n])) {
            far = n;
            break;
          }
        path.push(cells[far]);
        k = far;
      }
      return path;
    },
  };
}
