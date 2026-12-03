// End_Card: "Cell 13 is open. You built the hotel.", the Star total and one main button, Play again
// (back to Level 1 with the Stars reset). The sandbox is no longer the ending (handover 18): it opens only
// from the Free play link on the Title_Card.
import { createActionCard, type ActionCard } from './actionCard';

export type EndCardCopy = {
  readonly title: string;
  readonly line: string;
  readonly playAgainLabel: string;
  readonly regionLabel: string;
};

export type EndCard = ActionCard;

export function createEndCard(
  parent: HTMLElement,
  copy: EndCardCopy,
  onPlayAgain: () => void,
  inertTarget?: HTMLElement,
): EndCard {
  return createActionCard(
    parent,
    { title: copy.title, body: copy.line, buttonLabel: copy.playAgainLabel, regionLabel: copy.regionLabel },
    onPlayAgain,
    inertTarget,
  );
}
