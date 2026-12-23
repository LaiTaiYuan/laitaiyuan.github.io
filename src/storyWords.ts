// The dots of the story, flat (storyDots.ts) or in 3D (storyCloud.ts), come
// from all over its stage, swirl from one character into the next and burst on
// a tap. They make way for the words there: at NEAR pixels from them a dot has
// shrunk to nothing, from CLEAR pixels on it has its full size.
export const NEAR = 4;
export const CLEAR = 20;

// The heading, the chapters and the steps: left, top, right and bottom from the
// middle of the character's box, in pixels. From the layout, since the heading
// comes in with a flip.
export function wordBoxes(glyphBox: HTMLElement) {
  const x = glyphBox.offsetLeft + glyphBox.offsetWidth / 2;
  const y = glyphBox.offsetTop + glyphBox.offsetHeight / 2;
  return [...(glyphBox.parentElement?.children ?? [])]
    .filter((part): part is HTMLElement => part !== glyphBox)
    .map(({ offsetLeft, offsetTop, offsetWidth, offsetHeight }) => [
      offsetLeft - x,
      offsetTop - y,
      offsetLeft + offsetWidth - x,
      offsetTop + offsetHeight - y,
    ]);
}
