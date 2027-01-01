import React, { forwardRef } from 'react';
import Card from './Card';
import { Card as CardType } from '../types';

interface HandProps {
  cards: CardType[];
  isPlayerHand: boolean;
  onCardClick?: (card: CardType) => void;
  selectedCardId?: string | null;
  isPlayerTurn?: boolean;
  compact?: boolean; // cartes de l'adversaire qui se chevauchent, à côté de son nom
}

const Hand = forwardRef<HTMLDivElement, HandProps>(({ cards, isPlayerHand, onCardClick, selectedCardId, isPlayerTurn, compact }, ref) => {
  if (compact) {
    return (
      <div ref={ref} className="flex h-[46px] w-[82px] shrink-0 items-center justify-center tab:h-[70px] tab:w-[130px]">
        {cards.map((card, i) => <div key={card.id} className={i ? '-ml-[11px] tab:-ml-[16px]' : ''}><Card card={card} isFaceUp={false} size="tiny" /></div>)}
      </div>
    );
  }
  if (!isPlayerHand) {
    return (
      <div ref={ref} className="flex h-[62px] w-full items-center justify-center gap-1.5 tab:h-[94px]">
        {cards.map(card => <Card key={card.id} card={card} isFaceUp={false} size="mini" />)}
      </div>
    );
  }
  return (
    <div ref={ref} className="flex h-[122px] w-full items-end justify-center gap-1.5 tab:h-[204px] tab:gap-3">
      {cards.map(card => {
        const selected = card.id === selectedCardId;
        return (
          <button
            key={card.id}
            type="button"
            data-hand-card
            aria-pressed={selected}
            disabled={!isPlayerTurn}
            onClick={() => onCardClick?.(card)}
            className={`rounded-md transition-transform duration-200 ${selected ? '-translate-y-4' : isPlayerTurn ? 'hover:-translate-y-1.5' : ''}`}
          >
            <Card card={card} size="hand" highlighted={selected} />
          </button>
        );
      })}
    </div>
  );
});

Hand.displayName = 'Hand';

export default Hand;
