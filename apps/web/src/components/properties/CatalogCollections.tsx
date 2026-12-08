"use client";

import { useEffect, useRef, useState } from "react";
import type { PropertyListing } from "@/types/crm";
import styles from "./catalog-collections.module.css";

type Share = {
  id: string;
  status: string;
  publicPath: string;
  expiresAt: string;
  items: Array<{ title: string }>;
};

export function CatalogCollections({ properties, onClose }: {
  properties: PropertyListing[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [onlySelected, setOnlySelected] = useState(false);
  const [tab, setTab] = useState<"new" | "history">("new");
  const [shares, setShares] = useState<Share[] | null>(null);
  const [latest, setLatest] = useState<Share | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const available = properties.filter((property) => property.status === "Доступен" && !property.archivedAt);
  const search = query.trim().toLocaleLowerCase("ru");
  const shown = available.filter((property) =>
    (!onlySelected || selected.includes(property.id)) &&
    (!search || [property.title, property.address, property.project, property.code].some((value) => value?.toLocaleLowerCase("ru").includes(search))),
  );

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function toggle(id: string) {
    setSelected((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : previous.length < 30 ? [...previous, id] : previous);
  }

  async function loadHistory() {
    setTab("history");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/crm/property-shares", { cache: "no-store" });
      if (!response.ok) throw new Error("Не удалось загрузить ссылки.");
      const payload = await response.json() as { shares: Share[] };
      setShares(payload.shares);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось загрузить ссылки.");
    } finally { setBusy(false); }
  }

  async function createShare() {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const response = await fetch("/api/crm/property-shares", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ propertyIds: selected }),
      });
      const payload = await response.json() as { share?: Share; message?: string };
      if (!response.ok || !payload.share) throw new Error(payload.message || "Не удалось создать ссылку.");
      setLatest(payload.share);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось создать ссылку.");
    } finally { setBusy(false); }
  }

  async function copy(share: Share) {
    try {
      await navigator.clipboard.writeText(new URL(share.publicPath, location.origin).href);
      setNotice("Ссылка скопирована.");
    } catch {
      setNotice("Откройте подборку и скопируйте адрес страницы.");
    }
  }

  async function revoke(share: Share) {
    if (!window.confirm("Отключить ссылку? Получатели больше не смогут открыть подборку.")) return;
    setError("");
    setBusy(true);
    try {
      const response = await fetch(`/api/crm/property-shares/${share.id}/revoke`, { method: "POST" });
      if (!response.ok) throw new Error("Не удалось отключить ссылку.");
      setShares((previous) => previous?.map((item) => item.id === share.id ? { ...item, status: "REVOKED" } : item) ?? null);
      if (latest?.id === share.id) setLatest(null);
      setNotice("Ссылка отключена.");
    } catch {
      setError("Не удалось отключить ссылку.");
    } finally { setBusy(false); }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="catalog-collections-title" onClose={onClose}>
      <header className={styles.header}>
        <h2 id="catalog-collections-title">Подборки объектов</h2>
        <button type="button" className={styles.close} aria-label="Закрыть" onClick={() => dialog.current?.close()}>×</button>
      </header>
      <nav className={styles.tabs} aria-label="Подборки объектов">
        <button type="button" aria-pressed={tab === "new"} disabled={busy} onClick={() => { setTab("new"); setError(""); setNotice(""); }}>Новая подборка</button>
        <button type="button" aria-pressed={tab === "history"} disabled={busy} onClick={() => { setNotice(""); void loadHistory(); }}>Мои ссылки</button>
      </nav>
      {tab === "new" && !latest && (
        <>
          <div className={styles.search}>
            <input type="search" aria-label="Поиск объектов" placeholder="Объект, адрес, ЖК или код" value={query} onChange={(event) => setQuery(event.target.value)} />
            <label><input type="checkbox" checked={onlySelected} onChange={(event) => setOnlySelected(event.target.checked)} /> Только выбранные</label>
          </div>
          <div className={styles.list}>
            {shown.map((property) => {
              const checked = selected.includes(property.id);
              return (
                <label key={property.id} className={styles.row}>
                  <input type="checkbox" checked={checked} disabled={busy || (!checked && selected.length >= 30)} onChange={() => toggle(property.id)} />
                  <span><strong>{property.title}</strong><small>{property.address || property.code}</small></span>
                </label>
              );
            })}
            {!shown.length && <p className={styles.empty}>Объекты не найдены.</p>}
          </div>
          <footer className={styles.footer}>
            <span aria-live="polite">Выбрано {selected.length} из 30</span>
            <button type="button" className={styles.primary} disabled={busy || !selected.length} onClick={() => void createShare()}>
              {busy ? "Создаём…" : "Создать ссылку"}
            </button>
          </footer>
        </>
      )}
      {tab === "new" && latest && (
        <div className={styles.ready}>
          <h3>Ссылка готова</h3>
          <p>Объектов в подборке: {latest.items.length}. Ссылка действует 30 дней.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={() => void copy(latest)}>Копировать ссылку</button>
            <a href={latest.publicPath} target="_blank" rel="noopener noreferrer">Открыть подборку</a>
            <button type="button" onClick={() => { setLatest(null); setSelected([]); setOnlySelected(false); setQuery(""); setNotice(""); }}>Новая подборка</button>
          </div>
        </div>
      )}
      {tab === "history" && (
        <div className={styles.list}>
          {busy && !shares && <p className={styles.empty}>Загружаем ссылки…</p>}
          {shares?.length === 0 && <p className={styles.empty}>У вас пока нет подборок из каталога.</p>}
          {shares?.map((share) => (
            <article key={share.id} className={styles.historyRow}>
              <strong>{share.items[0]?.title || "Подборка"}</strong>
              <small>Объектов: {share.items.length} · {share.status === "REVOKED" ? "Ссылка отключена" : share.status === "EXPIRED" ? "Срок истёк" : `До ${new Date(share.expiresAt).toLocaleDateString("ru-RU")}`}</small>
              {!["REVOKED", "EXPIRED"].includes(share.status) && <div className={styles.actions}>
                <button type="button" onClick={() => void copy(share)}>Копировать</button>
                <a href={share.publicPath} target="_blank" rel="noopener noreferrer">Открыть</a>
                <button type="button" disabled={busy} onClick={() => void revoke(share)}>Отключить</button>
              </div>}
            </article>
          ))}
        </div>
      )}
      {notice && <p className={styles.notification} role="status">{notice}</p>}
      {error && <p className={styles.notification} role="alert">{error}</p>}
    </dialog>
  );
}
