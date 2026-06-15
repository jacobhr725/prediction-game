import type { CardView } from "@draft/shared";

let currentCard: CardView | null = null;

export function setRevealCard(card: CardView) {
  currentCard = card;
}

export function consumeRevealCard() {
  const card = currentCard;
  currentCard = null;
  return card;
}

export function peekRevealCard() {
  return currentCard;
}
