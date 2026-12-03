// Title_Backdrop (Mansion design N, Requirement 19.2, 19.5): the resized concept art across the whole
// 1280 by 720 frame with `object-fit: cover`, darkened by a navy scrim so the Title_Card stays readable.
// It shows only while the Phase is `title` and covers the Ledger, which the Title_Card makes inert. It is
// decoration only: `aria-hidden`, an empty `alt` and no focusable part. If the image fails to load, the
// backdrop hides for good and `onFail` runs, so the Title_Card can show over the live Hotel as before.
// The image is only requested the first time the backdrop shows, so a `title=0` start loads nothing.

/** The navy scrim over the art (design N). */
export const BACKDROP_SCRIM = 'rgba(15, 29, 56, 0.55)';

export const TITLE_BACKDROP_CSS = `
.c13-title-backdrop { position: absolute; inset: 0; z-index: 1; pointer-events: auto; overflow: hidden;
  background: #0f1d38; }
.c13-title-backdrop[hidden] { display: none; }
.c13-title-backdrop img { display: block; width: 100%; height: 100%; object-fit: cover; }
.c13-title-backdrop .c13-title-scrim { position: absolute; inset: 0; background: ${BACKDROP_SCRIM}; }
`;

export type TitleBackdrop = {
  readonly element: HTMLElement;
  readonly image: HTMLImageElement;
  /** True once the image has fired `error`; the backdrop then never shows again. */
  readonly failed: boolean;
  /** Show the backdrop while `phase` is `title` (and the image has not failed), hide it otherwise. */
  update(phase: string): void;
  dispose(): void;
};

export function createTitleBackdrop(parent: HTMLElement, src: string, onFail?: () => void): TitleBackdrop {
  const style = document.createElement('style');
  style.textContent = TITLE_BACKDROP_CSS;
  document.head.appendChild(style);

  const element = document.createElement('div');
  element.className = 'c13-title-backdrop';
  element.setAttribute('aria-hidden', 'true');
  element.hidden = true;

  const image = document.createElement('img');
  image.alt = '';
  image.decoding = 'async';
  image.draggable = false;
  const scrim = document.createElement('div');
  scrim.className = 'c13-title-scrim';
  element.append(image, scrim);
  // First child of the overlay, so the cards and the Coach_Mark layer sit above it.
  parent.prepend(element);

  let failed = false;
  let requested = false;
  image.addEventListener('error', () => {
    if (failed) return;
    failed = true;
    element.hidden = true;
    onFail?.();
  });

  return {
    element,
    image,
    get failed() {
      return failed;
    },
    update(phase) {
      const show = phase === 'title' && !failed;
      if (show && !requested) {
        requested = true;
        image.src = src;
      }
      element.hidden = !show;
    },
    dispose() {
      element.remove();
      style.remove();
    },
  };
}
