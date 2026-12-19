/** Démo MemStack : une vraie carte de révision, et l'effet de la réponse sur la prochaine échéance. */
import { useState } from 'preact/hooks';
import type { Lang } from '@/config/site';
import { INTERVALS_DAYS, intervalFor, nextLevel } from '@/lib/demo/srs';
import './demos.css';

const copy = {
  fr: {
    title: 'Carte de révision',
    reveal: 'Retourner la carte',
    ask: 'Avais-tu retrouvé la réponse ?',
    yes: 'Oui',
    no: 'Non',
    next: 'Carte suivante',
    due: (d: number) => (d === 1 ? 'Prochaine révision : demain' : `Prochaine révision : dans ${d} jours`),
    upMsg: 'Retrouvée : l’intervalle double.',
    downMsg: 'Oubliée : elle revient dès demain.',
    rail: 'Paliers de révision',
    day: (d: number) => `J+${d}`,
    note: 'Règle de MemStack, pour une carte révisée le jour prévu. L’intervalle réel dépend du temps écoulé et plafonne à 365 jours.',
    hint: 'Clique sur la carte, ou appuie sur Entrée.',
    question: 'Question',
    answer: 'Réponse',
    cards: [
      {
        q: 'En JavaScript, que renvoie `typeof null` ?',
        a: '`"object"`. Un héritage de la toute première implémentation du langage, jamais corrigé pour ne pas casser le Web.',
      },
      {
        q: 'Quelle est la différence entre `PUT` et `PATCH` ?',
        a: '`PUT` remplace la ressource entière ; `PATCH` n’en modifie qu’une partie.',
      },
      {
        q: 'En SQL, à quoi sert `GROUP BY` ?',
        a: 'À regrouper les lignes qui partagent une valeur, pour leur appliquer une agrégation (`SUM`, `COUNT`…).',
      },
      {
        q: 'Que garantit une opération idempotente ?',
        a: 'L’exécuter plusieurs fois produit le même état que l’exécuter une seule fois.',
      },
    ],
  },
  en: {
    title: 'Review card',
    reveal: 'Flip the card',
    ask: 'Did you recall the answer?',
    yes: 'Yes',
    no: 'No',
    next: 'Next card',
    due: (d: number) => (d === 1 ? 'Next review: tomorrow' : `Next review: in ${d} days`),
    upMsg: 'Recalled: the interval doubles.',
    downMsg: 'Forgotten: it comes back tomorrow.',
    rail: 'Review steps',
    day: (d: number) => `D+${d}`,
    note: 'MemStack’s rule, for a card reviewed on its due day. The real interval depends on elapsed time and is capped at 365 days.',
    hint: 'Click the card, or press Enter.',
    question: 'Question',
    answer: 'Answer',
    cards: [
      {
        q: 'In JavaScript, what does `typeof null` return?',
        a: '`"object"`. A leftover from the very first implementation, never fixed so as not to break the Web.',
      },
      {
        q: 'What is the difference between `PUT` and `PATCH`?',
        a: '`PUT` replaces the whole resource; `PATCH` changes only part of it.',
      },
      {
        q: 'In SQL, what is `GROUP BY` for?',
        a: 'Grouping rows that share a value so you can aggregate them (`SUM`, `COUNT`…).',
      },
      {
        q: 'What does an idempotent operation guarantee?',
        a: 'Running it several times leaves the same state as running it once.',
      },
    ],
  },
};

/** Rend le texte en balisant les `extraits de code`. */
function Rich({ text }: { text: string }) {
  return (
    <>{text.split('`').map((part, i) => (i % 2 ? <code key={i}>{part}</code> : <span key={i}>{part}</span>))}</>
  );
}

export default function SpacedRepetition({ lang }: { lang: Lang }) {
  const c = copy[lang];
  const [card, setCard] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => c.cards.map((_, i) => (i === 0 ? 1 : 0)));
  const [flipped, setFlipped] = useState(false);
  const [answered, setAnswered] = useState<null | boolean>(null);

  const level = levels[card] ?? 0;
  const current = c.cards[card]!;

  const answer = (recalled: boolean) => {
    setLevels((ls) => ls.map((l, i) => (i === card ? nextLevel(l, recalled) : l)));
    setAnswered(recalled);
  };
  const next = () => {
    setFlipped(false);
    setAnswered(null);
    // On attend la fin du retournement pour changer le texte, sinon la réponse suivante apparaît.
    window.setTimeout(() => setCard((i) => (i + 1) % c.cards.length), 180);
  };

  return (
    <div class="demo srs">
      <div class="srs__stage">
        <button
          type="button"
          class="srs__card"
          data-flipped={flipped}
          aria-label={flipped ? `${c.answer} : ${current.a}` : `${c.question} : ${current.q}. ${c.reveal}`}
          onClick={() => answered === null && setFlipped((f) => !f)}
        >
          <span class="srs__face srs__face--front" aria-hidden={flipped}>
            <span class="eyebrow">
              {c.question} {card + 1}/{c.cards.length}
            </span>
            <span class="srs__text">
              <Rich text={current.q} />
            </span>
            <span class="srs__hint">{c.hint}</span>
          </span>
          <span class="srs__face srs__face--back" aria-hidden={!flipped}>
            <span class="eyebrow">{c.answer}</span>
            <span class="srs__text srs__text--answer">
              <Rich text={current.a} />
            </span>
          </span>
        </button>
      </div>

      <div class="srs__controls" aria-live="polite">
        {!flipped && (
          <button type="button" class="btn" onClick={() => setFlipped(true)}>
            {c.reveal}
          </button>
        )}
        {flipped && answered === null && (
          <>
            <span class="srs__ask">{c.ask}</span>
            <button type="button" class="btn" onClick={() => answer(false)}>
              {c.no}
            </button>
            <button type="button" class="btn btn--primary" onClick={() => answer(true)}>
              {c.yes}
            </button>
          </>
        )}
        {answered !== null && (
          <>
            <span class="srs__ask">
              <strong>{c.due(intervalFor(level))}</strong>
              <br />
              {answered ? c.upMsg : c.downMsg}
            </span>
            <button type="button" class="btn" onClick={next}>
              {c.next} <span class="arrow" aria-hidden="true">→</span>
            </button>
          </>
        )}
      </div>

      <ol class="srs__rail" aria-label={c.rail}>
        {INTERVALS_DAYS.map((d, i) => (
          <li key={d} style={{ flexGrow: Math.sqrt(d) }} data-on={i <= level} data-current={i === level}>
            <span>{c.day(d)}</span>
          </li>
        ))}
      </ol>
      <p class="sim-note">{c.note}</p>
    </div>
  );
}
