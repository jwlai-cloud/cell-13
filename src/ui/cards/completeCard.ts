// Complete_Card: "Level complete", the Level's `solved` note and a Next_Room_Button. The button is
// focused on show, so Enter works. Nothing advances by itself.
import { createActionCard, type ActionCard } from './actionCard';

export type CompleteCardCopy = {
  readonly title: string;
  readonly nextLabel: string;
  readonly regionLabel: string;
};

export type CompleteCard = ActionCard;

export function createCompleteCard(
  parent: HTMLElement,
  copy: CompleteCardCopy,
  onNext: () => void,
  inertTarget?: HTMLElement,
): CompleteCard {
  return createActionCard(
    parent,
    { title: copy.title, body: '', buttonLabel: copy.nextLabel, regionLabel: copy.regionLabel },
    onNext,
    inertTarget,
  );
}
