/** Palette de commandes (Ctrl/Cmd + K) : navigation rapide vers pages, projets et technologies. */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { navigate } from 'astro:transitions/client';
import type { Lang } from '@/config/site';
import { ui } from '@/i18n/ui';
import type { PaletteItem } from '@/lib/palette';
import './CommandPalette.css';

interface Props {
  lang: Lang;
  items: PaletteItem[];
  email: string;
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

export default function CommandPalette({ lang, items, email }: Props) {
  const copy = ui[lang].palette;
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const [toast, setToast] = useState('');

  const results = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return items.filter((i) => i.group !== 'tech');
    const words = q.split(/\s+/);
    return items.filter((i) => {
      const hay = normalize(`${i.label} ${i.hint ?? ''}`);
      return words.every((w) => hay.includes(w));
    });
  }, [query, items]);

  const open = () => {
    if (dialog.current?.open) return;
    setQuery('');
    setIndex(0);
    setToast('');
    dialog.current?.showModal();
    input.current?.focus();
  };
  const close = () => dialog.current?.close();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dialog.current?.open) close();
        else open();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('palette:open', open);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('palette:open', open);
    };
  }, []);

  useEffect(() => setIndex(0), [query]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  const run = async (item: PaletteItem | undefined) => {
    if (!item) return;
    if (item.action === 'copy-email') {
      try {
        await navigator.clipboard.writeText(email);
        setToast(copy.copied);
      } catch {
        setToast(email);
      }
      return;
    }
    if (!item.href) return;
    close();
    if (item.external) window.open(item.href, '_blank', 'noopener');
    else navigate(item.href);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIndex((i) => (i + 1) % Math.max(results.length, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIndex((i) => (i - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void run(results[index]);
    }
  };

  let lastGroup = '';
  return (
    <dialog
      ref={dialog}
      class="palette"
      aria-label={copy.open}
      onClick={(e) => e.target === dialog.current && close()}
    >
      <div class="palette__box">
        <input
          ref={input}
          class="palette__input"
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
          aria-activedescendant={results[index] ? `palette-${results[index].id}` : undefined}
          aria-label={copy.placeholder}
          placeholder={copy.placeholder}
          autocomplete="off"
          spellcheck={false}
          value={query}
          onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
          onKeyDown={onKeyDown}
        />
        <ul ref={list} id="palette-list" class="palette__list" role="listbox">
          {results.length === 0 && <li class="palette__empty">{copy.empty}</li>}
          {results.map((item, i) => {
            const heading = item.group !== lastGroup ? copy.groups[item.group] : null;
            lastGroup = item.group;
            return (
              <>
                {heading && (
                  <li class="palette__group" role="presentation">
                    {heading}
                  </li>
                )}
                <li
                  id={`palette-${item.id}`}
                  role="option"
                  aria-selected={i === index}
                  class="palette__item"
                  onPointerMove={() => i !== index && setIndex(i)}
                  onClick={() => void run(item)}
                >
                  <span>{item.label}</span>
                  {item.hint && <span class="palette__hint">{item.hint}</span>}
                  {item.external && <span aria-hidden="true">↗</span>}
                </li>
              </>
            );
          })}
        </ul>
        <div class="palette__foot" aria-live="polite">
          {toast ? (
            <span class="palette__toast">{toast}</span>
          ) : (
            <>
              <span>
                <kbd>↑</kbd> <kbd>↓</kbd> {copy.hint}
              </span>
              <span>
                <kbd>↵</kbd> {copy.select}
              </span>
              <span>
                <kbd>Esc</kbd> {copy.close}
              </span>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
