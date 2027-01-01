import React, { forwardRef } from 'react';
import Card from './Card';
import { Card as CardType } from '../types';
import { useText } from '../i18n';

interface TableProps {
  cards: CardType[];
  onTableCardClick: (targetCard: CardType) => void;
  onTableDiscardClick: () => void;
  invisibleCardIds: string[];
  selectedCard?: CardType;
  canDiscard: boolean;
  discardLabel: string;
  hasSideSeats: boolean;
  children?: React.ReactNode;
}

const Table = forwardRef<HTMLDivElement, TableProps>(({ cards, onTableCardClick, onTableDiscardClick, invisibleCardIds, selectedCard, canDiscard, discardLabel, hasSideSeats, children }, ref) => {
  const { dir } = useText();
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
              className={`rounded-md transition-transform duration-200 ${capturable ? 'capturable z-10' : 'cursor-[inherit]'} ${invisibleCardIds.includes(card.id) ? 'invisible' : ''}`}
            >
              <Card card={card} size={hasSideSeats && cards.length > 6 ? 'dense' : 'table'} highlighted={capturable} />
            </button>
          );
        })}
      </div>
      <div className="flex h-[38px] items-end pl-1 pr-8 tab:pr-14">
        {canDiscard && <p dir={dir} className="rise pb-1 text-sm font-bold">{discardLabel}</p>}
      </div>
    </div>
  );
});

Table.displayName = 'Table';

export default Table;
