"use client";
import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/700.css";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/tiro-devanagari-hindi/400.css";
import "./order.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { LANGUAGES, translations } from "../lib/translations";
import {
  buildOrderMessage,
  buildWhatsAppUrl,
  formatMoney,
} from "../lib/whatsapp.mjs";
import { pick } from "../lib/text.mjs";
import { track } from "../lib/analytics";

// Pick black or white text, whichever stays readable on the shop's colour.
function textOn(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const lin = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const L =
    0.2126 * lin((n >> 16) & 255) +
    0.7152 * lin((n >> 8) & 255) +
    0.0722 * lin(n & 255);
  return L > 0.4 ? "#1d1b19" : "#ffffff";
}

const FOCUSABLE =
  'button:not([disabled]), input, textarea, a[href], [tabindex]:not([tabindex="-1"])';

export default function OrderClient({ shop }) {
  const [lang, setLang] = useState("en");
  const [qty, setQty] = useState({}); // "itemId|variantId" -> number
  const [name, setName] = useState("");
  const [mode, setMode] = useState("delivery");
  const [address, setAddress] = useState("");
  const [customText, setCustomText] = useState("");
  const [note, setNote] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState({}); // itemId -> chosen variantId (size chips)
  const [query, setQuery] = useState("");
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const sheetRef = useRef(null);
  const openerRef = useRef(null);
  const featuredSwipeStart = useRef(null);

  const t = translations[lang];
  const paused = shop.acceptingOrders === false;
  const tr = (obj) => pick(obj, lang);
  const money = (n) => formatMoney(n, shop.currency);

  // Remember the customer's language (a per-device nicety; the page works without it).
  useEffect(() => {
    try {
      const saved = localStorage.getItem("mangaiye-lang") || localStorage.getItem("orderji-lang");
      if (saved && translations[saved]) {
        setLang(saved);
        localStorage.setItem("mangaiye-lang", saved);
        localStorage.removeItem("orderji-lang");
      }
    } catch {}
  }, []);
  // One event per visit to a shop page.
  useEffect(() => {
    track("shop_page_viewed", {
      shop_slug: shop.slug,
      item_count: shop.items.length,
      accepting_orders: shop.acceptingOrders !== false,
    });
  }, [shop.slug]);
  const chooseLang = (code) => {
    track("language_changed", { shop_slug: shop.slug, language: code });
    setLang(code);
    try {
      localStorage.setItem("mangaiye-lang", code);
    } catch {}
  };

  const change = (key, delta) => {
    if (delta > 0) track("item_added_to_cart", { shop_slug: shop.slug });
    setQty((q) => {
      const next = Math.max(0, Math.min(99, (q[key] || 0) + delta));
      const copy = { ...q };
      if (next === 0) delete copy[key];
      else copy[key] = next;
      return copy;
    });
  };

  // `name`/`variantLabel` are in the SHOP's message language (the owner reads the WhatsApp message);
  // `shownName`/`shownLabel` are in the customer's language (what the customer sees).
  const lines = useMemo(() => {
    const out = [];
    for (const item of shop.items) {
      if (!item.available) continue;
      for (const v of item.variants) {
        const q = qty[`${item.id}|${v.id}`];
        if (q)
          out.push({
            key: `${item.id}|${v.id}`,
            qty: q,
            price: v.price,
            name: pick(item.name, shop.messageLang),
            variantLabel: pick(v.label, shop.messageLang),
            shownName: pick(item.name, lang),
            shownLabel: pick(v.label, lang),
          });
      }
    }
    return out;
  }, [qty, shop, lang]);

  const itemCount = lines.reduce((n, l) => n + l.qty, 0);
  const subtotal = lines.reduce((n, l) => n + l.qty * l.price, 0);
  const fee = mode === "delivery" ? shop.deliveryFee : 0;
  const total = subtotal + fee;
  const shortBy =
    shop.minOrder && subtotal < shop.minOrder ? shop.minOrder - subtotal : 0;

  const errors = [];
  if (!lines.length) errors.push(t.needItems);
  else if (shortBy) errors.push(`${t.minOrder} ${money(shop.minOrder)}`);
  if (!name.trim()) errors.push(t.needName);
  if (mode === "delivery" && !address.trim()) errors.push(t.needAddress);

  // ---- modal behaviour: keyboard, focus, scroll lock ----
  const openSheet = (e) => {
    openerRef.current = e.currentTarget;
    track("order_started", {
      shop_slug: shop.slug,
      item_count: itemCount,
      subtotal,
    });
    setOpen(true);
  };
  const closeSheet = () => {
    setOpen(false);
    setShowErrors(false);
  };

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheetRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") {
        closeSheet();
        return;
      }
      if (e.key !== "Tab" || !sheetRef.current) return;
      const els = [...sheetRef.current.querySelectorAll(FOCUSABLE)];
      if (!els.length) return;
      const first = els[0],
        last = els[els.length - 1];
      if (
        e.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === sheetRef.current)
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      openerRef.current?.focus?.();
    };
  }, [open]);

  // If the customer removes every item inside the sheet, there is nothing left to order: close it.
  useEffect(() => {
    if (open && lines.length === 0) closeSheet();
  }, [open, lines.length]);

  const sendOrder = () => {
    if (paused) return;
    if (errors.length) {
      track("order_form_incomplete", {
        shop_slug: shop.slug,
        problem_count: errors.length,
      });
      setShowErrors(true);
      return;
    }
    const { text } = buildOrderMessage({
      shopName: shop.name,
      customerName: name.trim(),
      mode,
      address: address.trim(),
      note: note.trim(),
      customText: customText.trim(),
      customLabel: pick(shop.customField.label, shop.messageLang),
      lines,
      deliveryFee: shop.deliveryFee,
      currency: shop.currency,
      labels: translations[shop.messageLang].msg,
    });
    // Only counts and totals. Never the customer's name, address, note or the message text.
    track("order_sent_whatsapp", {
      shop_slug: shop.slug,
      item_count: itemCount,
      total,
      order_type: mode,
      has_note: Boolean(note.trim()),
      customer_language: lang,
    });
    window.location.href = buildWhatsAppUrl(shop.whatsapp, text);
  };

  const initial = ([...shop.name.trim()][0] || "?").toUpperCase();
  const featuredItems = shop.items.filter((i) => i.available).slice(0, 4);
  const activeFeaturedIndex = featuredItems.length
    ? featuredIndex % featuredItems.length
    : 0;
  const orderedFeaturedItems = [
    ...featuredItems.slice(activeFeaturedIndex),
    ...featuredItems.slice(0, activeFeaturedIndex),
  ];
  const stepFeatured = (step) => {
    if (featuredItems.length < 2) return;
    setFeaturedIndex(
      (index) => (index + step + featuredItems.length) % featuredItems.length,
    );
  };
  const startFeaturedSwipe = (e) => {
    if (
      featuredItems.length < 2 ||
      e.target.closest("button") ||
      (e.pointerType === "mouse" && e.button !== 0)
    )
      return;
    featuredSwipeStart.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const endFeaturedSwipe = (e) => {
    const start = featuredSwipeStart.current;
    featuredSwipeStart.current = null;
    if (!start || start.pointerId !== e.pointerId) return;
    const deltaX = e.clientX - start.x;
    const deltaY = e.clientY - start.y;
    if (Math.abs(deltaX) < 40 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    stepFeatured(deltaX < 0 ? 1 : -1);
  };
  const q = query.trim().toLowerCase();
  const shown = q
    ? shop.items.filter((i) =>
        `${tr(i.name)} ${tr(i.desc)}`.toLowerCase().includes(q),
      )
    : shop.items;

  return (
    <div
      className={itemCount ? "os has-items" : "os"}
      style={{
        "--brand": shop.themeColor,
        "--on-brand": textOn(shop.themeColor),
      }}
    >
      <header className="os-hero">
        <div className="os-inner">
          <div className="os-top">
            <span className="os-mini">
              <span className="os-badge" aria-hidden="true">
                {shop.image ? <img src={shop.image} alt="" /> : initial}
              </span>
              {shop.name}
            </span>
            <div className="os-langs" role="group" aria-label="Language">
              {LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  aria-label={l.label}
                  aria-pressed={l.code === lang}
                  onClick={() => chooseLang(l.code)}
                >
                  <span className="os-lang-full">{l.label}</span>
                  <span className="os-lang-short" aria-hidden="true">
                    {l.code.toUpperCase()}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="os-heroGrid">
            <div className="os-copy">
              <span className={`os-status${paused ? " off" : ""}`}>
                <i aria-hidden="true" />
                {paused ? t.closedNow : t.openNow}
              </span>
              <h1>{shop.name}</h1>
              {tr(shop.tagline) && <p className="os-tag">{tr(shop.tagline)}</p>}
              <div className="os-cta">
                <a className="os-see" href="#menu">
                  {t.seeMenu}
                </a>
                {(shop.deliveryFee > 0 || shop.minOrder > 0) && (
                  <ul className="os-facts">
                    {shop.deliveryFee > 0 && (
                      <li>
                        {t.deliveryFee} {money(shop.deliveryFee)}
                      </li>
                    )}
                    {shop.minOrder > 0 && (
                      <li>
                        {t.minimum} {money(shop.minOrder)}
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </div>

            <div
              className={`os-art${featuredItems.length ? " has-items" : ""}`}
              role={featuredItems.length > 1 ? "region" : undefined}
              aria-label={
                featuredItems.length > 1 ? "Featured item carousel" : undefined
              }
              aria-hidden={featuredItems.length < 2}
            >
              {featuredItems.length > 0 ? (
                <div
                  className={`os-featured os-featured-${featuredItems.length}`}
                  onPointerDown={startFeaturedSwipe}
                  onPointerUp={endFeaturedSwipe}
                  onPointerCancel={() => {
                    featuredSwipeStart.current = null;
                  }}
                  onLostPointerCapture={() => {
                    featuredSwipeStart.current = null;
                  }}
                >
                  <div className="os-featured-track">
                    {orderedFeaturedItems.map((item, index) => (
                      <div
                        className={`os-featured-image${index === 0 ? " is-active" : ""}`}
                        key={item.id}
                        aria-hidden="true"
                      >
                        {item.image ? (
                          <img src={item.image} alt="" />
                        ) : item.emoji ? (
                          <span className="os-featured-emoji">{item.emoji}</span>
                        ) : (
                          <span className="os-featured-initial">
                            {(
                              [...(tr(item.name) || "?")][0] || "?"
                            ).toUpperCase()}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="os-arch">
                  <span>{initial}</span>
                </div>
              )}
              {featuredItems.length > 1 && (
                <div
                  className="os-featured-controls"
                  role="group"
                  aria-label="Featured item pagination"
                >
                  <div className="os-featured-dots">
                    {featuredItems.map((item, index) => (
                      <button
                        key={item.id}
                        className="os-featured-dot"
                        type="button"
                        aria-label={`Show featured item ${index + 1}`}
                        aria-pressed={index === activeFeaturedIndex}
                        onClick={() => setFeaturedIndex(index)}
                      />
                    ))}
                  </div>
                  <span className="os-featured-status" aria-live="polite">
                    Featured item {activeFeaturedIndex + 1} of{" "}
                    {featuredItems.length}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {shop.demo && (
        <div className="os-banner demo">
          Demo shop. Its WhatsApp number is a placeholder, so no order is sent
          to anyone.
        </div>
      )}
      {paused && (
        <div className="os-banner paused paused-note" role="status">
          {t.paused}
        </div>
      )}

      <main className="os-inner" id="menu">
        <div className="os-menuhead">
          <h2 className="os-menu-title">{t.menu}</h2>
          {shop.items.length > 8 && (
            <input
              className="os-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchMenu}
              aria-label={t.searchMenu}
            />
          )}
        </div>

        {shown.length === 0 && <p className="os-none">{t.noMatch}</p>}
        <ul className="os-list">
          {shown.map((item) => {
            const multi = item.variants.length > 1;
            const cur =
              item.variants.find((v) => v.id === sel[item.id]) ||
              item.variants[0];
            const key = `${item.id}|${cur.id}`;
            const count = qty[key] || 0;
            const label = tr(cur.label);
            const showLabel = !multi && label && !(cur.label.en === "Regular");
            return (
              <li
                className={`os-item${item.available ? "" : " os-off"}`}
                key={item.id}
              >
                <div className="os-tile" aria-hidden="true">
                  {item.image ? (
                    <img src={item.image} alt="" />
                  ) : item.emoji ? (
                    <span className="os-emo">{item.emoji}</span>
                  ) : (
                    <span className="os-let">
                      {([...(tr(item.name) || "?")][0] || "?").toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="os-body">
                  <h3 className="os-name">{tr(item.name)}</h3>
                  {tr(item.desc) && <p className="os-desc">{tr(item.desc)}</p>}

                  {multi && (
                    <div className="os-choose">
                      <p className="os-choose-title">{t.chooseOption}</p>
                      <div
                        className="os-chips"
                        role="group"
                        aria-label={tr(item.name)}
                      >
                        {item.variants.map((x) => {
                          const inCart = qty[`${item.id}|${x.id}`] || 0;
                          return (
                            <button
                              key={x.id}
                              className="os-chip"
                              aria-pressed={x.id === cur.id}
                              onClick={() =>
                                setSel((o) => ({ ...o, [item.id]: x.id }))
                              }
                            >
                              <span className="os-chip-tick" aria-hidden="true">
                                <svg viewBox="0 0 16 16" width="11" height="11">
                                  <path
                                    d="M3 8.5l3.2 3L13 4.5"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.4"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              </span>
                              <span className="os-chip-label">
                                {tr(x.label)}
                              </span>
                              <span className="os-chip-price">
                                {money(x.price)}
                              </span>
                              {inCart > 0 && (
                                <span
                                  className="os-chip-n"
                                  aria-label={`${inCart} in cart`}
                                >
                                  {inCart}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="os-buy">
                    <span className="os-vtext">
                      <span className="os-price">{money(cur.price)}</span>
                      {showLabel && <span className="os-vlabel">{label}</span>}
                    </span>
                    {!item.available ? (
                      <span className="os-soldout">{t.soldOut}</span>
                    ) : count === 0 ? (
                      <button
                        className="os-add add"
                        onClick={() => change(key, 1)}
                      >
                        {t.add}
                      </button>
                    ) : (
                      <span className="os-step">
                        <button
                          aria-label="Remove one"
                          onClick={() => change(key, -1)}
                        >
                          −
                        </button>
                        <output>{count}</output>
                        <button
                          aria-label="Add one"
                          onClick={() => change(key, 1)}
                        >
                          +
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </main>

      <footer className="os-foot">{t.madeBy} Mangaiye</footer>

      {itemCount > 0 && (
        <div className="os-bar">
          <button className="proceed" onClick={openSheet} disabled={paused}>
            <span className="os-sum">
              <b>{money(subtotal)}</b>
              <small>
                {shortBy > 0
                  ? t.minAway(money(shortBy))
                  : `${itemCount} ${itemCount === 1 ? t.item : t.items}`}
              </small>
            </span>
            <span className="os-go">{t.proceed}</span>
          </button>
        </div>
      )}

      {open && (
        <div className="os-modal">
          <div className="os-backdrop" onClick={closeSheet} />
          <div
            className="os-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="os-title"
            tabIndex={-1}
            ref={sheetRef}
          >
            <div className="os-sheet-head">
              <h2 id="os-title">{t.yourOrder}</h2>
              <button
                className="os-close"
                aria-label={t.close}
                onClick={closeSheet}
              >
                ✕
              </button>
            </div>

            <div className="os-sheet-body">
              <ul className="os-lines">
                {lines.map((l) => (
                  <li className="os-line" key={l.key}>
                    <span className="os-ltxt">
                      {l.shownName}
                      {l.shownLabel && <small>{l.shownLabel}</small>}
                    </span>
                    <span className="os-lright">
                      <span className="os-step">
                        <button
                          aria-label="Remove one"
                          onClick={() => change(l.key, -1)}
                        >
                          −
                        </button>
                        <output>{l.qty}</output>
                        <button
                          aria-label="Add one"
                          onClick={() => change(l.key, 1)}
                        >
                          +
                        </button>
                      </span>
                      <span className="os-price">{money(l.qty * l.price)}</span>
                    </span>
                  </li>
                ))}
              </ul>

              <div className="os-form">
                <label className="os-field">
                  {t.yourName}
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </label>

                <div className="os-modes" role="group">
                  <button
                    aria-pressed={mode === "delivery"}
                    onClick={() => setMode("delivery")}
                  >
                    {t.delivery}
                  </button>
                  <button
                    aria-pressed={mode === "pickup"}
                    onClick={() => setMode("pickup")}
                  >
                    {t.pickup}
                  </button>
                </div>

                {mode === "delivery" && (
                  <label className="os-field">
                    {t.address}
                    <textarea
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      autoComplete="street-address"
                    />
                  </label>
                )}

                {shop.customField.enabled && (
                  <label className="os-field">
                    {pick(shop.customField.label, lang)} ({t.optional})
                    <input
                      value={customText}
                      onChange={(e) => setCustomText(e.target.value)}
                    />
                  </label>
                )}

                <label className="os-field">
                  {t.note}
                  <textarea
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
              </div>

              <div className="os-totals">
                <div>
                  <span>{t.subtotal}</span>
                  <span>{money(subtotal)}</span>
                </div>
                {mode === "delivery" && shop.deliveryFee > 0 && (
                  <div>
                    <span>{t.deliveryFee}</span>
                    <span>{money(fee)}</span>
                  </div>
                )}
                <div className="os-grand grand">
                  <span>{t.total}</span>
                  <span>{money(total)}</span>
                </div>
              </div>

              {showErrors && errors.length > 0 && (
                <ul className="os-errors errors" role="alert">
                  {errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="os-sheet-foot">
              <button
                className="os-send send"
                onClick={sendOrder}
                disabled={paused}
              >
                {t.orderOnWhatsApp}
              </button>
              <p className="os-hint">{t.hint}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}