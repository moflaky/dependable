"use client";

import { useRouter } from "next/navigation";
import { type KeyboardEvent, useId, useState } from "react";
import { parseGitHubRepo } from "@/lib/github/repo-url";
import { normalizePackageName } from "@/lib/npm/package-name";
import { comparePath, packagePath, repoPath } from "@/lib/paths";
import { usePackageSearch } from "./use-package-search";

interface SearchBoxProps {
  /** When set, picking a package opens a comparison against these instead of its own page. */
  compareWith?: string[];
  placeholder?: string;
  size?: "md" | "lg";
  autoFocus?: boolean;
}

const SIZES = {
  md: "h-11 text-[0.9375rem]",
  lg: "h-[3.25rem] text-base",
};

/** An ARIA combobox: type a name, arrow through npm's suggestions, Enter to go. */
export function SearchBox({
  compareWith,
  placeholder = "Search npm packages",
  size = "lg",
  autoFocus,
}: SearchBoxProps) {
  const router = useRouter();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // npm names can't contain a slash unless scoped, so `owner/repo` or a GitHub URL is a repository.
  const repo = compareWith ? null : parseGitHubRepo(query.trim());
  const hits = usePackageSearch(repo ? "" : query);
  const expanded = open && hits.length > 0;

  function go(name: string) {
    if (repo && name === query) {
      setOpen(false);
      router.push(repoPath(repo.owner, repo.repo));
      return;
    }
    const target = normalizePackageName(name);
    if (!target) return;
    setOpen(false);
    router.push(compareWith ? comparePath([...compareWith, target]) : packagePath(target));
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (hits.length === 0 ? -1 : (i + step + hits.length) % hits.length));
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(expanded && active >= 0 ? hits[active].name : query);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <label htmlFor={`${listId}-input`} className="sr-only">
        {placeholder}
      </label>
      <div
        className={`flex items-center gap-3 rounded-sm border border-line-strong bg-surface px-4 transition-colors focus-within:border-ink hover:border-ink/40 ${SIZES[size]}`}
      >
        <SearchIcon />
        <input
          id={`${listId}-input`}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus={autoFocus}
          value={query}
          placeholder={placeholder}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          className="h-full w-full bg-transparent font-mono outline-none placeholder:font-sans placeholder:text-muted"
        />
        <kbd className="hidden rounded-xs border border-line px-1.5 py-0.5 font-sans text-[0.6875rem] tracking-wide text-muted sm:block">
          Enter
        </kbd>
      </div>

      {expanded && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-10 mt-2 overflow-hidden rounded-sm border border-line-strong bg-surface py-1 shadow-lg"
        >
          {hits.map((hit, i) => (
            <li
              key={hit.name}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown, not click: it fires before the input's blur closes the list.
              onMouseDown={(event) => {
                event.preventDefault();
                go(hit.name);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer px-4 py-2.5 ${i === active ? "bg-sunken" : ""}`}
            >
              <div className="flex items-baseline justify-between gap-4">
                <span className="truncate font-mono text-sm font-medium">{hit.name}</span>
                <span className="shrink-0 font-mono text-xs text-muted">{hit.version}</span>
              </div>
              {hit.description && (
                <p className="mt-0.5 truncate text-sm text-muted">{hit.description}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" className="size-5 shrink-0 text-muted" aria-hidden>
      <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="m13.2 13.2 3.8 3.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
