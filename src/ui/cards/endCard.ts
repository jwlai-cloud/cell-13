// End_Card: "Cell 13 is open. You built the hotel." and a button that opens the free-play sandbox.
import { createActionCard, type ActionCard } from './actionCard';

export type EndCardCopy = {
  readonly title: string;
  readonly line: string;
  readonly sandboxLabel: string;
  readonly regionLabel: string;
};

export type EndCard = ActionCard;

export function createEndCard(
  parent: HTMLElement,
  copy: EndCardCopy,
  onSandbox: () => void,
  inertTarget?: HTMLElement,
): EndCard {
  return createActionCard(
    parent,
    { title: copy.title, body: copy.line, buttonLabel: copy.sandboxLabel, regionLabel: copy.regionLabel },
    onSandbox,
    inertTarget,
  );
}
