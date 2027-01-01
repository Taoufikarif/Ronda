import React, { forwardRef } from 'react';
import Card from './Card';
import { Card as CardType } from '../types';

interface TableProps {
  cards: CardType[];
  deckSize: number;
  onTableCardClick: (targetCard: CardType) => void;
  onTableDiscardClick: () => void;
  deckRef: React.RefObject<HTMLDivElement | null>;
  invisibleCardIds: string[];
  selectedCard?: CardType;
  canDiscard: boolean;
  discardLabel: string;
  hasSideSeats: boolean;
  children?: React.ReactNode;
}

const Table = forwardRef<HTMLDivElement, TableProps>(({ cards, deckSize, onTableCardClick, onTableDiscardClick, deckRef, invisibleCardIds, selectedCard, canDiscard, discardLabel, hasSideSeats, children }, ref) => {
  return (
    <div
      ref={ref}
      data-discard={canDiscard || undefined}
      onClick={canDiscard ? onTableDiscardClick : undefined}
      className={`carpet relative flex h-full w-full flex-col ${canDiscard ? 'cursor-pointer' : ''}`}
    >
      {children}
      <div className={`flex min-h-0 flex-1 flex-wrap content-center items-center justify-center gap-1.5 py-1 tab:gap-3 ${hasSideSeats ? 'px-[36px] tab:px-[68px]' : 'px-1'}`}>
        {cards.map(card => {
          const capturable = selectedCard?.rank === card.rank;
          return (
            <button
              key={card.id}
              type="button"
              data-capture={capturable || undefined}
              tabIndex={capturable ? 0 : -1}
              onClick={capturable ? e => { e.stopPropagation(); onTableCardClick(card); } : undefined}
              className={`rounded-md transition-transform duration-200 ${capturable ? 'z-10 scale-110' : 'cursor-[inherit]'} ${invisibleCardIds.includes(card.id) ? 'invisible' : ''}`}
            >
              <Card card={card} size={hasSideSeats && cards.length > 6 ? 'dense' : 'table'} highlighted={capturable} />
            </button>
          );
        })}
      </div>
      <div className="flex h-[38px] items-end justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-[13px] font-bold">
          <div ref={deckRef} className="h-[36px] w-[24px]">{deckSize > 0 && <Card isFaceUp={false} size="fill" />}</div>
          {deckSize}
        </div>
        {canDiscard && <p className="rise pb-1 text-right text-sm font-bold">{discardLabel}</p>}
      </div>
    </div>
  );
});

Table.displayName = 'Table';

export default Table;
