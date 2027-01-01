import React from 'react';
import { cardFileUrl, useCardSet } from '../cardSets';
import { Lang, suitName, useText } from '../i18n';
import { Suit } from '../types';
import Modal from './Modal';

interface Section { title: string; cards?: string[]; captions?: Suit[]; items: string[] }

const SUITS = { cards: ['oros_1', 'bastos_1', 'copas_1', 'espadas_1'], captions: [Suit.Coins, Suit.Clubs, Suit.Cups, Suit.Swords] };

const RULES: Record<Lang, Section[]> = {
  fr: [
    { title: 'Le but', items: ['Arriver le premier à 41 points, en prenant des cartes et en faisant des annonces.'] },
    { title: 'Les 40 cartes', ...SUITS, items: ['Quatre familles, numérotées 1 à 7, puis 10 (Sota), 11 (Cabal) et 12 (Rey). Il n’y a ni 8 ni 9 : après le 7 vient le 10.'] },
    { title: 'La donne', items: ['On joue à 2, 3 ou 4, chacun pour soi, dans le sens des aiguilles d’une montre. Le joueur après le donneur commence.', 'À 2 : 4 cartes par donne, tapis vide au départ.', 'À 3 : 4 cartes sur le tapis, puis 3 cartes par donne.', 'À 4 : 4 cartes à la première donne, tapis vide, puis 3 cartes par donne.'] },
    { title: 'Prendre', cards: ['copas_2', 'oros_2', 'espadas_3', 'bastos_4'], items: ['Joue une carte pareille à une carte du tapis : tu prends les deux.', 'Tu prends aussi la suite. Avec un 2, tu ramasses 2, 3 et 4.', 'Si aucune carte ne correspond, ta carte reste sur le tapis.'] },
    { title: 'Ronda et Tringa', cards: ['oros_5', 'copas_5', 'espadas_5'], items: ['Ronda, deux cartes pareilles en main : 1 point.', 'Tringa, trois cartes pareilles en main : 5 points.', 'Annonce avant de jouer ta première carte de la donne. Après, c’est perdu.', 'La carte annoncée reste secrète. Elle est montrée seulement si un autre joueur annonce aussi.', 'Si plusieurs joueurs annoncent, le plus fort prend la somme des points. La Tringa bat la Ronda, puis la carte la plus haute gagne.', 'À égalité en tête, les joueurs à égalité gardent leurs points.'] },
    { title: 'Bouahed, Bkhamsa, Baachra', cards: ['oros_5', 'copas_5', 'espadas_5', 'bastos_5'], items: ['Bouahed : tu prends la carte que le joueur avant toi vient de poser. 1 point.', 'Bkhamsa, à 3 ou 4 joueurs : le suivant joue encore la même carte. Il reprend tout et marque 5 points ; le Bouahed est perdu.', 'Baachra, à 4 joueurs : le dernier a lui aussi la même carte. Il reprend tout et marque 10 points.'] },
    { title: 'Missa, B’Zouje', items: ['Missa : tu vides le tapis. 1 point.', 'B’Zouje : tu fais un Bouahed et une Missa avec la même carte. 2 points.'] },
    { title: 'La dernière main (L9a3a)', cards: ['oros_12', 'oros_1'], items: ['Le dernier à prendre ramasse les cartes restantes.', 'Si ce n’est pas le donneur, ce joueur marque 5 points.', 'Si le donneur finit avec un Rey : 5 points pour lui.', 'Si le donneur finit avec un As : 5 points pour chaque adversaire.'] },
    { title: 'Compter les cartes', items: ['À la fin de la manche, chaque carte prise au-delà de 20 à deux joueurs, 13 à trois ou 10 à quatre vaut 1 point.', 'Exemple à deux : avec 25 cartes, tu marques 5 points.'] },
  ],
  en: [
    { title: 'Goal', items: ['Be the first to reach 41 points by taking cards and making announcements.'] },
    { title: 'The 40 cards', ...SUITS, items: ['Four suits numbered 1 to 7, then 10 (Sota), 11 (Cabal) and 12 (Rey). There is no 8 or 9: 10 follows 7.'] },
    { title: 'The deal', items: ['2, 3 or 4 players, every player for themselves, clockwise. The player after the dealer starts.', 'With 2: 4 cards per deal, empty table at the start.', 'With 3: 4 cards on the table, then 3 cards per deal.', 'With 4: 4 cards on the first deal, empty table, then 3 cards per deal.'] },
    { title: 'Taking cards', cards: ['copas_2', 'oros_2', 'espadas_3', 'bastos_4'], items: ['Play a card that matches one on the table: you take both.', 'You also take the cards that follow. With a 2, you pick up 2, 3 and 4.', 'If nothing matches, your card stays on the table.'] },
    { title: 'Ronda and Tringa', cards: ['oros_5', 'copas_5', 'espadas_5'], items: ['Ronda, two matching cards in hand: 1 point.', 'Tringa, three matching cards in hand: 5 points.', 'Announce before playing your first card of the deal. After that, it is lost.', 'The announced card stays secret. It is shown only if another player announces too.', 'If several players announce, the strongest takes all the points. A Tringa beats a Ronda, then the highest card wins.', 'If the strongest are equal, those players keep their points.'] },
    { title: 'Bouahed, Bkhamsa, Baachra', cards: ['oros_5', 'copas_5', 'espadas_5', 'bastos_5'], items: ['Bouahed: you take the card the player before you just played. 1 point.', 'Bkhamsa, with 3 or 4 players: the next player plays the same card again. They take everything and score 5 points; the Bouahed is lost.', 'Baachra, with 4 players: the last one has the same card too. They take everything and score 10 points.'] },
    { title: 'Missa, B’Zouje', items: ['Missa: you clear the table. 1 point.', 'B’Zouje: you make a Bouahed and a Missa with the same card. 2 points.'] },
    { title: 'The last hand (L9a3a)', cards: ['oros_12', 'oros_1'], items: ['The last player to capture takes the remaining cards.', 'If that is not the dealer, that player scores 5 points.', 'If the dealer finishes with a Rey: 5 points for the dealer.', 'If the dealer finishes with an As: 5 points for each opponent.'] },
    { title: 'Counting cards', items: ['At the end of the round, each card taken beyond 20 with two players, 13 with three or 10 with four is worth 1 point.', 'Example with two: 25 cards score 5 points.'] },
  ],
  ar: [
    { title: 'الهدف', items: ['تكون نتا اللول لي يوصل ل 41 نقطة: كول الكارطات وقول «عندي روندا».'] },
    { title: '40 كارطة', ...SUITS, items: ['ربعة ديال الأنواع، من 1 حتى ل 7، ومن بعد 10 (السوطة)، 11 (الكابال) و 12 (الراي). ما كاينش 8 و 9: من بعد 7 كتجي 10.'] },
    { title: 'التفريقة', items: ['كيلعبو 2، 3 ولا 4، كل واحد على راسو، فاتجاه عقارب الساعة. كيبدا لي من بعد لي كيفرق.', '2 د اللعابة: 4 دلورقات لكل واحد فكل مرة، والزربية خاوية فالبدية.', '3 د اللعابة: 4 كارطات فالزربية، ومن بعد 3 دلورقات لكل واحد فكل مرة.', '4 د اللعابة: 4 دلورقات لكل واحد فالمرة اللولة والزربية خاوية، ومن بعد 3 دلورقات لكل واحد فكل مرة.'] },
    { title: 'كيفاش تاكل', cards: ['copas_2', 'oros_2', 'espadas_3', 'bastos_4'], items: ['لعب كارطة بحال شي وحدة فالزربية: كتاكلهم بجوج.', 'كتاكل حتى لي تابعينها. ب 2 كتجمع 2، 3 و 4.', 'إلا ما كانت حتى وحدة بحالها، الكارطة ديالك كتبقى فالزربية.'] },
    { title: 'روندا و طرينگا', cards: ['oros_5', 'copas_5', 'espadas_5'], items: ['روندا، جوج كارطات بحال بحال فيدك: نقطة.', 'طرينگا، تلاتة بحال بحال فيدك: 5 نقط.', 'ملي تشد الكارطات، قول «عندي روندا» قبل ما تلعب الكارطة اللولة. من بعد، مشات عليك.', 'الكارطة ديال الروندا كتبقى سر. كتبان غير إلا قالها حتى شي واحد آخر.', 'إلا كانت عند كتر من واحد، لي عندو الكبيرة كياخد النقط كاملين. الطرينگا كتغلب الروندا، ومن بعد الكارطة الكبيرة هي لي كتربح.', 'إلا كانو بحال بحال، كل واحد كيبقى بنقطو.'] },
    { title: 'بواحد، بخمسة، بعشرة', cards: ['oros_5', 'copas_5', 'espadas_5', 'bastos_5'], items: ['بواحد: كتاكل الكارطة لي يالاه حطها لي قبل منك. نقطة.', 'بخمسة، ب 3 ولا 4 د اللعابة: لي من بعد كيلعب حتى هو نفس الكارطة. كياخد كلشي وكيربح 5 نقط، ولي دار بواحد كتمشي ليه النقطة.', 'بعشرة، ب 4 د اللعابة: اللخر حتى هو عندو نفس الكارطة. كياخد كلشي وكيربح 10 نقط.'] },
    { title: 'ميسة، بجوج', items: ['ميسة: كتخوي الزربية. نقطة.', 'بجوج: كتدير بواحد وميسة بنفس الكارطة. 2 نقط.'] },
    { title: 'القاعة (آخر لعبة)', cards: ['oros_12', 'oros_1'], items: ['اللخر لي كلا كيجمع الكارطات لي بقاو.', 'إلا ماشي هو لي كيفرق، كيربح 5 نقط.', 'إلا لي كيفرق سالا ب الراي: 5 نقط ليه.', 'إلا لي كيفرق سالا ب لاص: 5 نقط لكل واحد من الخصوم.'] },
    { title: 'حساب الكارطات', items: ['فآخر التفريقة، كل كارطة فوق 20 (2 د اللعابة)، 13 (3 د اللعابة) ولا 10 (4 د اللعابة) بنقطة.', 'مثال ب 2 د اللعابة: ب 25 كارطة كتربح 5 نقط.'] },
  ],
};

const TutorialModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { t, lang } = useText();
  const cardSet = useCardSet();
  return (
    <Modal title={t('rules')} onClose={onClose}>
      <div className="space-y-6">
        {RULES[lang].map(section => (
          <section key={section.title}>
            <h3 className="display mb-2 text-xl text-[var(--color-accent)]">{section.title}</h3>
            {section.cards && (
              <div className="mb-3 flex gap-2">
                {section.cards.map((file, i) => (
                  <figure key={file} className="w-16 text-center text-sm">
                    <img src={cardFileUrl(cardSet, file)} alt="" className="aspect-[2/3] w-full rounded-md object-cover" />
                    {section.captions && <figcaption>{suitName(section.captions[i], lang)}</figcaption>}
                  </figure>
                ))}
              </div>
            )}
            <ul className="space-y-1.5">{section.items.map(item => <li key={item}>{item}</li>)}</ul>
          </section>
        ))}
      </div>
    </Modal>
  );
};

export default TutorialModal;
