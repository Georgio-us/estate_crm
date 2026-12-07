"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import styles from "./select-menu.module.css";

type Option = { value: string; label: string };

export function SelectMenu({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
}) {
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const initialFocus = useRef<"selected" | "last">("selected");
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    if (initialFocus.current === "last") menu.current?.lastElementChild?.querySelector("button")?.focus();
    else menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();

    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  function close() {
    trigger.current?.focus();
    setOpen(false);
  }

  function handleMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

    const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const step = event.key === "ArrowDown" ? 1 : -1;
    const target = event.key === "Home" ? 0
      : event.key === "End" ? items.length - 1
      : (current + step + items.length) % items.length;
    items[target]?.focus();
  }

  return (
    <div ref={root} className={styles.root} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-label={`${label}: ${selected?.label ?? value}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => { initialFocus.current = "selected"; setOpen(!open); }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          initialFocus.current = event.key === "ArrowUp" ? "last" : "selected";
          setOpen(true);
        }}
      >
        <span className={styles.label}>{label}</span>
        <span className={styles.value}>{selected?.label ?? value}</span>
        <svg className={styles.chevron} aria-hidden="true" viewBox="0 0 16 16" fill="none">
          <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div ref={menu} className={styles.menu} id={menuId} role="menu" aria-label={label} onKeyDown={handleMenuKey}>
          {options.map((option) => (
            <div key={option.value} role="none">
              <button type="button" className={styles.option} role="menuitemradio" tabIndex={-1}
                aria-checked={option.value === value} onClick={() => { onChange(option.value); close(); }}>
                <span>{option.label}</span>
                {option.value === value && (
                  <svg aria-hidden="true" viewBox="0 0 16 16" fill="none">
                    <path d="m3.5 8 3 3 6-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
