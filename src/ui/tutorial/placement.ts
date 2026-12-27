// Where to put the tutorial card so it doesn't cover the thing it's explaining.

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Size {
  width: number;
  height: number;
}

const EDGE = 8;
const GAP = 14;
/** Below this width the card is docked to the top or bottom, full width. */
export const NARROW = 700;

/** The smallest box around all the given ones. */
export function union(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null;
  return {
    left: Math.min(...boxes.map((b) => b.left)),
    top: Math.min(...boxes.map((b) => b.top)),
    right: Math.max(...boxes.map((b) => b.right)),
    bottom: Math.max(...boxes.map((b) => b.bottom)),
  };
}

/** The box with a little room around it, cut to the screen. null if it's off screen. */
export function visiblePart(box: Box, screen: Size, pad = 6): Box | null {
  const b = {
    left: Math.max(2, box.left - pad),
    top: Math.max(2, box.top - pad),
    right: Math.min(screen.width - 2, box.right + pad),
    bottom: Math.min(screen.height - 2, box.bottom + pad),
  };
  return b.right > b.left && b.bottom > b.top ? b : null;
}

/** `reserved` is height to keep free at the bottom (the budget meter, when it should stay visible). */
export function placeCard(target: Box | null, card: Size, screen: Size, reserved = 0): { left: number; top: number } {
  const floor = screen.height - reserved - EDGE;
  const clampTop = (top: number) => Math.max(EDGE, Math.min(top, floor - card.height));
  const clampLeft = (left: number) => Math.max(EDGE, Math.min(left, screen.width - EDGE - card.width));
  const centered = clampLeft((screen.width - card.width) / 2);
  if (!target) return { left: centered, top: clampTop((screen.height - card.height) / 2) };

  const fitsBelow = target.bottom + GAP + card.height <= floor;
  const fitsAbove = target.top - GAP - card.height >= EDGE;
  if (screen.width < NARROW) {
    // Bottom, unless that would cover a target that sits in the lower part of the screen.
    const low = !fitsBelow && (fitsAbove || target.top > screen.height / 2);
    return { left: centered, top: low ? EDGE : clampTop(floor) };
  }
  // Next to wide things (the week table), keep to the right: people start working on the left.
  const wide = target.right - target.left > card.width * 2;
  const left = clampLeft(wide ? target.right - card.width : target.left);
  if (fitsBelow) return { left, top: target.bottom + GAP };
  if (fitsAbove) return { left, top: target.top - GAP - card.height };
  if (target.right + GAP + card.width <= screen.width - EDGE) return { left: target.right + GAP, top: clampTop(target.top) };
  if (target.left - GAP - card.width >= EDGE) return { left: target.left - GAP - card.width, top: clampTop(target.top) };
  return { left: clampLeft(screen.width), top: clampTop(floor) };
}
