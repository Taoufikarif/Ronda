import React from 'react';
import { Card as CardType } from '../types';
import { cardImageUrl, CARD_BACK_URL, useCardSet } from '../cardSets';
import { rankName, suitName, useText } from '../i18n';

const SIZES = {
  tiny: 'w-[28px] h-[42px] tab:w-[44px] tab:h-[66px]',
  mini: 'w-[40px] h-[60px] tab:w-[60px] tab:h-[90px]',
  dense: 'w-[48px] h-[72px] tab:w-[88px] tab:h-[132px]',
  table: 'w-[59px] h-[88px] tab:w-[112px] tab:h-[168px]',
  hand: 'w-[78px] h-[117px] tab:w-[132px] tab:h-[198px]',
  fill: 'w-full h-full',
};
export type CardSize = keyof typeof SIZES;

interface CardProps {
  card?: CardType;
  isFaceUp?: boolean;
  size?: CardSize;
  highlighted?: boolean;
}

const Card: React.FC<CardProps> = ({ card, isFaceUp = true, size = 'table', highlighted = false }) => {
  const cardSet = useCardSet();
  const { lang } = useText();
  const showFace = isFaceUp && card;
  return (
    <div
      data-card-id={card?.id}
      className={`${SIZES[size]} overflow-hidden rounded-md bg-white ${highlighted ? 'ring-4 ring-[#FFD23F]' : 'ring-1 ring-black/40'}`}
      style={{ boxShadow: '0 3px 6px rgba(0,0,0,.35)' }}
    >
      <img
        src={showFace ? cardImageUrl(cardSet, card) : CARD_BACK_URL}
        alt={showFace ? `${rankName(card.rank, lang)} ${suitName(card.suit, lang)}` : ''}
        draggable={false}
        className="h-full w-full object-cover"
      />
    </div>
  );
};

export default Card;
