/**
 * Démo de l'étude de cas « automatisation documentaire » : des documents sources
 * aux livrables, en trois temps. Produit, documents et valeurs entièrement fictifs.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Lang } from '@/config/site';
import './demos.css';

const SOURCES = [
  { name: 'termsheet-horizon-2031.pdf', type: 'PDF' },
  { name: 'brochure-commerciale.pptx', type: 'PPTX' },
  { name: 'note-juridique.docx', type: 'DOCX' },
  { name: 'RE- précisions barrière.eml', type: 'EML' },
  { name: 'annexe-frais.pdf', type: 'PDF' },
  { name: 'fiche-emetteur.docx', type: 'DOCX' },
];
const OUTPUTS = [
  { name: 'fiche-referencement.xlsx', type: 'XLSX' },
  { name: 'note-de-synthese.docx', type: 'DOCX' },
  { name: 'presentation-comite.pptx', type: 'PPTX' },
];

const copy = {
  fr: {
    stages: ['Collecte', 'Extraction', 'Livrables'],
    stageText: [
      'Le dossier arrive tel quel : jusqu’à 20 documents de formats différents.',
      'L’IA retrouve chaque information dans les documents et la range dans une structure commune.',
      'Les modèles Excel, Word et PowerPoint sont alimentés à partir de cette structure.',
    ],
    sources: 'Documents sources',
    data: 'Données structurées',
    outputs: 'Livrables générés',
    more: '+ jusqu’à 14 autres',
    play: 'Rejouer',
    from: 'source',
    note: 'Produit, documents et valeurs entièrement fictifs.',
    fields: [
      ['Produit', 'Horizon 2031', 0],
      ['Émetteur', 'Banque Exemple SA', 5],
      ['Sous-jacent', 'Indice fictif EX-50', 0],
      ['Maturité', '8 ans', 0],
      ['Barrière de protection', '60 %', 3],
      ['Frais d’entrée', '2 %', 4],
    ] as Array<[string, string, number]>,
  },
  en: {
    stages: ['Collect', 'Extract', 'Deliver'],
    stageText: [
      'The case arrives as it is: up to 20 documents in different formats.',
      'AI locates each piece of information in the documents and files it into a shared structure.',
      'The Excel, Word and PowerPoint templates are filled from that structure.',
    ],
    sources: 'Source documents',
    data: 'Structured data',
    outputs: 'Generated deliverables',
    more: '+ up to 14 more',
    play: 'Replay',
    from: 'source',
    note: 'The product, documents and values are entirely fictional.',
    fields: [
      ['Product', 'Horizon 2031', 0],
      ['Issuer', 'Banque Exemple SA', 5],
      ['Underlying', 'Fictional index EX-50', 0],
      ['Maturity', '8 years', 0],
      ['Protection barrier', '60%', 3],
      ['Entry fee', '2%', 4],
    ] as Array<[string, string, number]>,
  },
};

export default function DocPipeline({ lang }: { lang: Lang }) {
  const c = copy[lang];
  const root = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState(0);
  const [auto, setAuto] = useState(false);
  const [focus, setFocus] = useState<number | null>(null);

  // La séquence démarre quand la démo entre à l'écran, une seule fois.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setAuto(true);
          io.disconnect();
        }
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!auto || stage >= 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setStage(2);
      return;
    }
    const timer = window.setTimeout(() => setStage((s) => s + 1), 1900);
    return () => window.clearTimeout(timer);
  }, [auto, stage]);

  const pick = (i: number) => {
    setAuto(false);
    setStage(i);
  };
  const replay = () => {
    setStage(0);
    setAuto(true);
  };

  return (
    <div class="demo pipe" data-stage={stage} ref={root}>
      <div class="pipe__head">
      <div class="pipe__tabs" role="tablist" aria-label="Pipeline">
        {c.stages.map((label, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={stage === i}
            data-done={stage > i}
            onClick={() => pick(i)}
          >
            <span class="mono">0{i + 1}</span> {label}
          </button>
        ))}
      </div>
        <button type="button" class="pipe__replay" onClick={replay}>
          ↻ {c.play}
        </button>
      </div>
      <p class="pipe__text" aria-live="polite">
        {c.stageText[stage]}
      </p>

      <div class="pipe__flow">
        <section aria-label={c.sources}>
          <p class="eyebrow demo__h">{c.sources}</p>
          <ul role="list" class="pipe__files">
            {SOURCES.map((f, i) => (
              <li key={f.name} style={{ '--i': i }} data-lit={focus !== null && c.fields[focus]?.[2] === i}>
                <span class="pipe__type">{f.type}</span>
                <span class="pipe__name">{f.name}</span>
              </li>
            ))}
            <li class="pipe__more">{c.more}</li>
          </ul>
        </section>

        <section aria-label={c.data} class="pipe__data" aria-hidden={stage < 1}>
          <p class="eyebrow demo__h">{c.data}</p>
          <dl>
            {c.fields.map(([label, value, src], i) => (
              <div
                key={label}
                style={{ '--i': i }}
                tabIndex={stage >= 1 ? 0 : -1}
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus(null)}
                onFocus={() => setFocus(i)}
                onBlur={() => setFocus(null)}
              >
                <dt>{label}</dt>
                <dd>{value}</dd>
                <span class="pipe__src">
                  {c.from} : {SOURCES[src]!.name}
                </span>
              </div>
            ))}
          </dl>
        </section>

        <section aria-label={c.outputs} class="pipe__out" aria-hidden={stage < 2}>
          <p class="eyebrow demo__h">{c.outputs}</p>
          <ul role="list" class="pipe__files">
            {OUTPUTS.map((f, i) => (
              <li key={f.name} style={{ '--i': i }}>
                <span class="pipe__type">{f.type}</span>
                <span class="pipe__name">{f.name}</span>
                <span class="pipe__bar" aria-hidden="true" />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <p class="sim-note">{c.note}</p>
    </div>
  );
}
