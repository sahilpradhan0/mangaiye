"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/tiro-devanagari-hindi/400.css";
import QRCode from "qrcode";
import { getDb } from "../lib/db";
import { StoreError } from "../lib/store.mjs";
import { shopToText, exportWarnings } from "../lib/shop-text.mjs";
import { shopToMenuSvg } from "../lib/menu-image.mjs";
import {
  blankItem,
  blankShop,
  blankVariant,
  itemProblems,
  toDraft,
  uniqueSlug,
  validateDraft,
} from "../lib/shop-edit.mjs";
import { parseBulkItems, isUntouchedItem } from "../lib/bulk-items.mjs";
import PhotoField from "./PhotoField";
import { track } from "../lib/analytics";

const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const shopUrl = (slug) => `/s/?slug=${slug}`;

function Field({ label, hint, children }) {
  return (
    <label className="dfield">
      <span>{label}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

// "₹650" or "₹650 - ₹1,200", read from what the owner has typed so far.
function priceSummary(it, currency) {
  const nums = it.variants
    .map((v) => String(v.price).trim())
    .filter(Boolean)
    .map((t) => Number(t.replace(/[^\d.]/g, "")))
    .filter(Number.isFinite);
  if (!nums.length) return "No price yet";
  const f = (n) => `${currency || "₹"}${n.toLocaleString("en-IN")}`;
  const lo = Math.min(...nums),
    hi = Math.max(...nums);
  return lo === hi ? f(lo) : `${f(lo)} - ${f(hi)}`;
}

// The fields of one menu item. Used in the edit and "Add an item" pop-ups.
function ItemForm({ item, onChange, prefix, autoFocusName }) {
  const setVariant = (k, fn) =>
    onChange((x) => ({
      ...x,
      variants: x.variants.map((v, j) => (j === k ? fn(v) : v)),
    }));
  return (
    <>
      <PhotoField
        label={`${prefix} photo`}
        value={item.image}
        onChange={(img) => onChange((x) => ({ ...x, image: img }))}
      />
      <Field label="Name">
        <BiInput
          label={`${prefix} name`}
          autoFocus={autoFocusName}
          value={item.name}
          onChange={(v) => onChange((x) => ({ ...x, name: v }))}
          placeholder="Chocolate Cake"
        />
      </Field>
      <Field label="Description (optional)">
        <BiInput
          label={`${prefix} description`}
          value={item.desc}
          onChange={(v) => onChange((x) => ({ ...x, desc: v }))}
          placeholder="Rich dark chocolate"
        />
      </Field>

      <div className="dsizes">
        <span className="dlabel">
          {item.variants.length > 1 ? "Sizes and prices" : "Price"}
        </span>
        {item.variants.map((v, k) => (
          <div className="dvariant" key={v.id}>
            {item.variants.length > 1 || v.label.en || v.label.hi ? (
              <input
                aria-label={`${prefix} size ${k + 1} name`}
                value={v.label.en}
                placeholder="500 g"
                onChange={(e) =>
                  setVariant(k, (x) => ({
                    ...x,
                    label: { ...x.label, en: e.target.value },
                  }))
                }
              />
            ) : null}
            <input
              aria-label={`${prefix} size ${k + 1} price`}
              inputMode="numeric"
              value={v.price}
              placeholder="₹ price"
              onChange={(e) =>
                setVariant(k, (x) => ({ ...x, price: e.target.value }))
              }
            />
            {item.variants.length > 1 && (
              <button
                className="dicon danger"
                aria-label={`Remove size ${k + 1} of ${prefix.toLowerCase()}`}
                onClick={() =>
                  onChange((x) => ({
                    ...x,
                    variants: x.variants.filter((_, j) => j !== k),
                  }))
                }
              >
                ✕
              </button>
            )}
          </div>
        ))}
        <button
          className="dlink"
          onClick={() =>
            onChange((x) => ({
              ...x,
              variants: [...x.variants, blankVariant(uid)],
            }))
          }
        >
          + Add another size
        </button>
      </div>
    </>
  );
}

function ShopList({ shops, onOpen, onNew }) {
  return (
    <main className="wrap dash">
      <h1>Your shops</h1>
      <p className="muted">Pick a shop to change its menu, or add a new one.</p>
      <p className="dnote">
        Demo mode: shops are saved in this browser only, and there is no login
        yet. Customers on other phones will not see changes made here.
      </p>
      <button className="dbtn primary" onClick={onNew}>
        + Add a shop
      </button>
      <ul className="dlist">
        {shops.map((s) => (
          <li key={s.slug}>
            <button className="dshop" onClick={() => onOpen(s.slug)}>
              <span
                className="dot"
                style={{ background: s.themeColor }}
                aria-hidden="true"
              />
              <span className="grow">
                <strong>{s.name}</strong>
                <small className="muted">
                  {s.items.length} item{s.items.length === 1 ? "" : "s"}
                  {s.acceptingOrders ? "" : " · paused"}
                  {s.shipped ? " · built into the site" : ""}
                </small>
              </span>
              <span aria-hidden="true">›</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

function BiInput({
  value,
  onChange,
  placeholder,
  hiPlaceholder,
  label,
  autoFocus,
}) {
  return (
    <div className="bi">
      <input
        aria-label={label}
        autoFocus={autoFocus}
        value={value.en}
        placeholder={placeholder}
        onChange={(e) => onChange({ ...value, en: e.target.value })}
      />
      <input
        aria-label={`${label} in Hindi`}
        lang="hi"
        value={value.hi}
        placeholder={hiPlaceholder || "हिन्दी (optional)"}
        onChange={(e) => onChange({ ...value, hi: e.target.value })}
      />
    </div>
  );
}

function ShopEditor({ initial, isNew, takenSlugs, onBack, onChanged }) {
  const [draft, setDraft] = useState(() =>
    initial ? toDraft(initial) : blankShop(uid),
  );
  const [slug, setSlug] = useState(initial?.slug || "");
  const [dirty, setDirty] = useState(false);
  const [problems, setProblems] = useState({
    errors: [],
    warnings: [],
    saved: false,
  });
  const [copied, setCopied] = useState(false);
  const [qrCode, setQrCode] = useState("");
  const [qrError, setQrError] = useState("");
  const [tab, setTab] = useState("details"); // details | menu | publish
  const [editingItemId, setEditingItemId] = useState(null);
  const [query, setQuery] = useState("");
  const [alertBox, setAlertBox] = useState(null); // the pop-up that says what is missing
  const [confirmBox, setConfirmBox] = useState(null); // the "are you sure?" pop-up
  const [newItem, setNewItem] = useState(null); // null, or the item being filled in the "Add an item" pop-up
  const [newTried, setNewTried] = useState(false);
  const [bulk, setBulk] = useState(null); // null, or the pasted text while the "Add many items" pop-up is open
  const [bulkNote, setBulkNote] = useState("");
  const [tried, setTried] = useState(null); // id of the item the owner tried to close while it was unfinished
  const [drag, setDrag] = useState(null); // while an item is being dragged: { from, to, dy, h }
  const listRef = useRef(null);
  const dragRef = useRef(null);
  const topRef = useRef(null);
  const shipped = !!initial?.shipped;

  useEffect(() => {
    if (!slug) {
      setQrCode("");
      setQrError("");
      return;
    }
    let cancelled = false;
    setQrCode("");
    setQrError("");
    const url = `${window.location.origin}${shopUrl(slug)}`;
    QRCode.toDataURL(url, { width: 320, margin: 2 })
      .then((dataUrl) => {
        if (!cancelled) setQrCode(dataUrl);
      })
      .catch((error) => {
        if (!cancelled) {
          setQrError(
            `Could not create the QR code: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (fn) => {
    setDraft((d) => fn(d));
    setDirty(true);
    setProblems((p) => ({ ...p, saved: false }));
  };
  const set = (key, value) => change((d) => ({ ...d, [key]: value }));
  const setItem = (i, fn) =>
    change((d) => ({
      ...d,
      items: d.items.map((it, j) => (j === i ? fn(it) : it)),
    }));
  const setVariant = (i, k, fn) =>
    setItem(i, (it) => ({
      ...it,
      variants: it.variants.map((v, j) => (j === k ? fn(v) : v)),
    }));
  const move = (i, dir) =>
    change((d) => {
      const items = [...d.items],
        j = i + dir;
      if (j < 0 || j >= items.length) return d;
      [items[i], items[j]] = [items[j], items[i]];
      return { ...d, items };
    });
  const requestDeleteItem = (item) =>
    setConfirmBox({
      title: `Delete "${(item.name.en || item.name.hi || "").trim() || "this item"}"?`,
      body: "It is removed from your menu when you save.",
      confirmLabel: "Delete item",
      danger: true,
      onConfirm: () => {
        change((d) => ({
          ...d,
          items: d.items.filter((existing) => existing.id !== item.id),
        }));
        setEditingItemId(null);
      },
    });

  useEffect(() => {
    if (!alertBox && !confirmBox && editingItemId === null) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setAlertBox(null);
        setConfirmBox(null);
        setEditingItemId(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [alertBox, confirmBox, editingItemId]);

  const showTop = () =>
    requestAnimationFrame(() =>
      topRef.current?.scrollIntoView({ block: "start" }),
    );

  // ---- drag to reorder (pointer events: one code path for finger and mouse) ----
  function rowAt(pageY) {
    const ul = listRef.current;
    const y = pageY - (ul.getBoundingClientRect().top + window.scrollY);
    const rows = [...ul.children];
    for (let k = 0; k < rows.length; k++)
      if (y < rows[k].offsetTop + rows[k].offsetHeight) return k;
    return rows.length - 1;
  }
  function dragStart(e, i) {
    if (e.button > 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const h = e.currentTarget.closest("li").offsetHeight;
    dragRef.current = { startY: e.pageY, from: i, to: i, h };
    setDrag({ from: i, to: i, dy: 0, h });
  }
  function dragMove(e) {
    const d = dragRef.current;
    if (!d) return;
    d.to = rowAt(e.pageY);
    if (e.clientY < 80) window.scrollBy(0, -14);
    else if (e.clientY > window.innerHeight - 110) window.scrollBy(0, 14);
    setDrag({ from: d.from, to: d.to, dy: e.pageY - d.startY, h: d.h });
  }
  function dragEnd(commit) {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (!commit || !d || d.to === d.from) return;
    change((x) => {
      const items = [...x.items];
      const [moved] = items.splice(d.from, 1);
      items.splice(d.to, 0, moved);
      return { ...x, items };
    });
  }
  function rowStyle(i) {
    if (!drag) return undefined;
    if (i === drag.from)
      return {
        transform: `translateY(${drag.dy}px)`,
        position: "relative",
        zIndex: 3,
        boxShadow: "0 8px 24px rgba(0,0,0,.18)",
        background: "#fff",
      };
    const shift =
      drag.from < drag.to && i > drag.from && i <= drag.to
        ? -drag.h
        : drag.from > drag.to && i < drag.from && i >= drag.to
          ? drag.h
          : 0;
    return {
      transform: `translateY(${shift}px)`,
      transition: "transform .15s",
    };
  }

  // ---- add one item in a pop-up ----
  function openNew() {
    setBulkNote("");
    setNewTried(false);
    setNewItem(blankItem(uid));
  }
  function addNew(another) {
    if (itemProblems(newItem).length) {
      setNewTried(true);
      return;
    }
    const nm = (newItem.name.en || newItem.name.hi).trim();
    const item = newItem;
    change((d) => ({
      ...d,
      items: [...d.items.filter((it) => !isUntouchedItem(it)), item],
    }));
    setQuery("");
    setNewTried(false);
    track("menu_item_added", {
      has_photo: Boolean(item.image),
      variant_count: item.variants?.length || 1,
      in_new_shop: isNew && !slug,
    });
    setBulkNote(`Added "${nm}". Press Save to keep it.`);
    setNewItem(another ? blankItem(uid) : null);
  }

  // ---- add many items at once ----
  const bulkResult = useMemo(
    () =>
      bulk === null
        ? null
        : parseBulkItems(bulk, {
            uid,
            existing: draft.items.filter((it) => !isUntouchedItem(it)),
          }),
    [bulk, draft.items],
  );
  function openBulk() {
    setBulkNote("");
    setBulk("");
  }
  function addBulk() {
    const r = bulkResult;
    if (!r || !r.items.length) return;
    change((d) => ({
      ...d,
      items: [...d.items.filter((it) => !isUntouchedItem(it)), ...r.items],
    }));
    setQuery("");
    track("menu_items_bulk_added", {
      count: r.items.length,
      skipped_duplicates: r.duplicates.length,
      lines_with_errors: r.errors.length,
    });
    const added = `Added ${r.items.length} item${r.items.length === 1 ? "" : "s"}.`;
    const skipped = r.duplicates.length
      ? ` ${r.duplicates.length} already in your menu, skipped.`
      : "";
    if (r.errors.length) {
      setBulkNote(`${added}${skipped} Fix the lines below and add them again.`);
      setBulk(r.errors.map((e) => e.text).join("\n"));
    } else {
      setBulkNote(`${added}${skipped} Press Save to keep them.`);
      setBulk(null);
    }
  }
  async function loadBulkFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (f.size > 1_000_000) {
      setBulkNote("That file is too big. Use a text or CSV file under 1 MB.");
      return;
    }
    const t = await f.text();
    setBulk(
      (cur) => ((cur || "").trim() ? `${cur.replace(/\s+$/, "")}\n` : "") + t,
    );
  }

  // Close an item only when it is finished. Otherwise it stays open and a message says what is missing.
  function tryClose(id) {
    const idx = draft.items.findIndex((x) => x.id === id);
    if (idx < 0) return true;
    const it = draft.items[idx];
    const missing = itemProblems(it);
    if (missing.length) {
      const nm = (it.name.en || it.name.hi || "").trim();
      setTried(id);
      setAlertBox({
        title: `Item ${idx + 1}${nm ? ` (${nm})` : ""} is not finished`,
        lines: missing,
        hint: 'Fill these in, or use "Delete item" if you do not want it.',
      });
      return false;
    }
    setTried(null);
    return true;
  }

  // Take the owner to the first problem: the item that has it, or the shop details.
  function goToProblem(list, items) {
    const m = String(list[0] || "").match(/Item (\d+)/);
    if (m && items[Number(m[1]) - 1]) {
      setTab("menu");
      setQuery("");
      setEditingItemId(items[Number(m[1]) - 1].id);
    } else setTab("details");
  }
  async function save() {
    const r = validateDraft(draft, uid);
    if (r.errors.length) {
      setProblems({ errors: r.errors, warnings: r.warnings, saved: false });
      goToProblem(r.errors, draft.items);
      setAlertBox({ title: "Something is missing", lines: r.errors });
      showTop();
      return null;
    }
    const finalSlug = slug || uniqueSlug(r.shop.name, takenSlugs);
    try {
      const wasNew = isNew && !slug;
      const saved = await getDb().saveShop({ ...r.shop, slug: finalSlug });
      track(wasNew ? "shop_created" : "shop_updated", {
        shop_slug: finalSlug,
        item_count: r.shop.items.length,
        has_logo: Boolean(r.shop.image),
        has_delivery_fee: Boolean(r.shop.deliveryFee),
        has_minimum_order: Boolean(r.shop.minOrder),
        has_custom_field: Boolean(r.shop.customField?.label?.en || r.shop.customField?.label?.hi),
        message_language: r.shop.messageLang,
      });
      setSlug(finalSlug);
      setDraft(toDraft(saved));
      setDirty(false);
      setProblems({ errors: [], warnings: r.warnings, saved: true });
      onChanged();
      showTop();
      return saved;
    } catch (e) {
      setProblems({
        errors: [
          e instanceof StoreError
            ? e.message
            : "Could not save. Please try again.",
        ],
        warnings: [],
        saved: false,
      });
      showTop();
      return null;
    }
  }

  function downloadPublishFile() {
    const r = validateDraft(draft, uid);
    if (r.errors.length) {
      setProblems({ errors: r.errors, warnings: r.warnings, saved: false });
      goToProblem(r.errors, draft.items);
      setAlertBox({ title: "Something is missing", lines: r.errors });
      showTop();
      return;
    }
    if (!r.shop.whatsapp) {
      setProblems({
        errors: ["Add a WhatsApp number first. The file needs it."],
        warnings: [],
        saved: false,
      });
      setTab("details");
      showTop();
      return;
    }
    const name = slug || uniqueSlug(r.shop.name, takenSlugs);
    const text = shopToText({ ...r.shop, slug: name });
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    track("publish_file_downloaded", { shop_slug: name });
    setProblems({
      errors: [],
      warnings: exportWarnings(r.shop),
      saved: false,
      downloaded: `${name}.txt`,
      downloadMessage: "Send this file to be published as your shop page.",
    });
    showTop();
  }

  async function downloadMenuImage() {
    const r = validateDraft(draft, uid);
    if (r.errors.length) {
      setProblems({ errors: r.errors, warnings: r.warnings, saved: false });
      goToProblem(r.errors, draft.items);
      setAlertBox({ title: "Something is missing", lines: r.errors });
      showTop();
      return;
    }

    const name = slug || uniqueSlug(r.shop.name, takenSlugs);
    let svgUrl;
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const svg = shopToMenuSvg(r.shop);
      svgUrl = URL.createObjectURL(
        new Blob([svg], { type: "image/svg+xml;charset=utf-8" }),
      );
      const image = new Image();
      const png = await new Promise((resolve, reject) => {
        image.onload = () => {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = image.naturalWidth;
            canvas.height = image.naturalHeight;
            const context = canvas.getContext("2d");
            if (!context) {
              reject(new Error("Your browser could not prepare the image."));
              return;
            }
            context.drawImage(image, 0, 0);
            canvas.toBlob((blob) => {
              if (blob) resolve(blob);
              else reject(new Error("Your browser could not create the PNG file."));
            }, "image/png");
          } catch (e) {
            reject(e);
          }
        };
        image.onerror = () =>
          reject(new Error("Your browser could not render the menu image."));
        image.src = svgUrl;
      });
      const url = URL.createObjectURL(png);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name}-menu.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      track("menu_image_downloaded", { shop_slug: name });
      setProblems({
        errors: [],
        warnings: [],
        saved: false,
        downloaded: `${name}-menu.png`,
        downloadMessage: "Your menu image is ready to share.",
      });
      showTop();
    } catch (e) {
      setProblems({
        errors: [
          `Could not create the menu image: ${e instanceof Error ? e.message : String(e)}`,
        ],
        warnings: [],
        saved: false,
      });
      showTop();
    } finally {
      if (svgUrl) URL.revokeObjectURL(svgUrl);
    }
  }

  function remove() {
    setConfirmBox({
      title: `Delete "${draft.name || "this shop"}"?`,
      body: "Its menu and customer link will stop working. This cannot be undone.",
      confirmLabel: "Delete shop",
      danger: true,
      onConfirm: doRemove,
    });
  }
  async function doRemove() {
    try {
      await getDb().deleteShop(slug);
      track("shop_deleted", { shop_slug: slug });
      onChanged();
      onBack(true);
    } catch (e) {
      setProblems({
        errors: [e instanceof StoreError ? e.message : "Could not delete."],
        warnings: [],
        saved: false,
      });
      showTop();
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}${shopUrl(slug)}`,
      );
      track("shop_link_copied", { shop_slug: slug });
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* the link is shown on screen anyway */
    }
  }

  function back() {
    if (!dirty) {
      onBack(false);
      return;
    }
    setConfirmBox({
      title: "Leave without saving?",
      body: "You have changes that are not saved. They will be lost.",
      confirmLabel: "Leave",
      cancelLabel: "Keep editing",
      danger: true,
      onConfirm: () => onBack(false),
    });
  }

  const { errors, warnings, saved, downloaded, downloadMessage } = problems;
  const itemCount = draft.items.length;

  return (
    <main className="wrap dash">
      <button className="dlink" onClick={back}>
        ‹ All shops
      </button>
      <h1 ref={topRef}>{isNew && !slug ? "New shop" : draft.name || "Shop"}</h1>

      {saved && (
        <div className="dok" role="status">
          Saved.{" "}
          {slug && (
            <a href={shopUrl(slug)} target="_blank" rel="noreferrer">
              Open the order page
            </a>
          )}
        </div>
      )}
      {downloaded && (
        <div className="dok" role="status">
          Downloaded {downloaded}. {downloadMessage}
        </div>
      )}
      {errors.length > 0 && (
        <div className="derr" role="alert">
          <strong>Please fix this first:</strong>
          <ul>
            {errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {warnings.length > 0 && (
        <div className="dwarn" role="status">
          <ul>
            {warnings.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      {shipped && (
        <p className="dnote">
          This shop is built into the site. Your changes are saved in this
          browser only, and are replaced when the site is rebuilt.
        </p>
      )}
      {draft.demo && (
        <p className="dnote">
          Demo shop: its WhatsApp number is a placeholder that reaches nobody.
        </p>
      )}

      {slug && (
        <>
          <div className="dlinkbox">
            <span className="muted small">Customer link</span>
            <code>{shopUrl(slug)}</code>
            <span className="dactions">
              <a
                className="dbtn"
                href={shopUrl(slug)}
                target="_blank"
                rel="noreferrer"
              >
                Open
              </a>
              <button className="dbtn" onClick={copyLink}>
                {copied ? "Copied" : "Copy"}
              </button>
            </span>
          </div>
          <section className="dqr" aria-labelledby="dqr-title">
            <div className="dqr-copy">
              <h2 id="dqr-title">Shop QR code</h2>
              <p className="muted">
                Customers can scan this code to open your menu.
              </p>
              {qrError ? (
                <p className="derr" role="alert">{qrError}</p>
              ) : qrCode ? (
                <a
                  className="dbtn primary"
                  href={qrCode}
                  download={`${slug}-qr.png`}
                  onClick={() => track("qr_code_downloaded", { shop_slug: slug })}
                >
                  Download QR code
                </a>
              ) : (
                <p className="muted small" role="status">Preparing QR code…</p>
              )}
              <p className="muted small">
                Your QR code links directly to this shop's menu. Once the menu
                is live, print or share the code so customers can scan it.
              </p>
            </div>
            {qrCode && (
              <img
                className="dqr-image"
                src={qrCode}
                alt={`QR code linking to ${draft.name || "this shop"}'s menu`}
                width="180"
                height="180"
              />
            )}
          </section>
        </>
      )}

      <div className="dtabs" role="tablist" aria-label="Shop sections">
        <button
          role="tab"
          aria-selected={tab === "details"}
          onClick={() => setTab("details")}
        >
          Shop details
        </button>
        <button
          role="tab"
          aria-selected={tab === "menu"}
          onClick={() => setTab("menu")}
        >
          Menu ({itemCount})
        </button>
        <button
          role="tab"
          aria-selected={tab === "publish"}
          onClick={() => setTab("publish")}
        >
          Publish
        </button>
      </div>

      {tab === "details" && (
        <section className="dsec">
          <h2>Shop details</h2>
          <PhotoField
            max={320}
            label="Shop logo or photo"
            title="Shop logo or photo"
            hint="Shown as a small round picture next to your shop name at the top of your order page. (Optional)"
            value={draft.image}
            onChange={(img) => set("image", img)}
          />
          <Field label="Shop name">
            <input
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Priya's Cakes"
            />
          </Field>
          <Field label="Tagline (optional)">
            <BiInput
              label="Tagline"
              value={draft.tagline}
              onChange={(v) => set("tagline", v)}
              placeholder="Fresh cakes baked to order"
            />
          </Field>
          <Field
            label="WhatsApp number"
            hint="Orders arrive here. Write it as usual, like 98765 43210. For another country start with +, like +971 50 123 4567."
          >
            <input
              inputMode="tel"
              value={draft.whatsapp}
              onChange={(e) => set("whatsapp", e.target.value)}
              placeholder="98765 43210"
            />
          </Field>
          <div className="dgrid">
            <Field label="Delivery charge (₹)" hint="Leave empty for free">
              <input
                inputMode="numeric"
                value={draft.deliveryFee}
                onChange={(e) => set("deliveryFee", e.target.value)}
                placeholder="0"
              />
            </Field>
            <Field label="Minimum order (₹)" hint="Leave empty for none">
              <input
                inputMode="numeric"
                value={draft.minOrder}
                onChange={(e) => set("minOrder", e.target.value)}
                placeholder="0"
              />
            </Field>
          </div>
          <Field label="Language of the order message you receive">
            <div className="modes">
              <button
                type="button"
                className={draft.messageLang === "en" ? "on" : ""}
                onClick={() => set("messageLang", "en")}
              >
                English
              </button>
              <button
                type="button"
                className={draft.messageLang === "hi" ? "on" : ""}
                onClick={() => set("messageLang", "hi")}
              >
                हिन्दी
              </button>
            </div>
          </Field>
          <Field label="Page colour">
            <input
              type="color"
              className="dcolor"
              value={draft.themeColor}
              onChange={(e) => set("themeColor", e.target.value)}
            />
          </Field>
          <label className="dcheck">
            <input
              type="checkbox"
              checked={draft.customField.enabled}
              onChange={(e) =>
                set("customField", {
                  ...draft.customField,
                  enabled: e.target.checked,
                })
              }
            />{" "}
            Ask customers an extra question (for example a message on a cake)
          </label>
          {draft.customField.enabled && (
            <Field label="The question">
              <BiInput
                label="Question"
                value={draft.customField.label}
                onChange={(v) =>
                  set("customField", { ...draft.customField, label: v })
                }
                placeholder="Message on cake"
                hiPlaceholder="केक पर संदेश (optional)"
              />
            </Field>
          )}
          <label className="dcheck">
            <input
              type="checkbox"
              checked={draft.acceptingOrders}
              onChange={(e) => set("acceptingOrders", e.target.checked)}
            />{" "}
            Taking orders right now{" "}
            <small className="muted">(untick when you are closed)</small>
          </label>
        </section>
      )}

      {tab === "menu" && (
        <section className="dsec">
          {draft.items.length > 6 && (
            <input
              className="dsearch"
              type="search"
              aria-label="Search items"
              placeholder="Search items"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {draft.items.length === 0 && (
            <p className="muted">
              No items yet. Add your first item below, or paste a whole list.
            </p>
          )}
          <ul className="dmenu" ref={listRef}>
            {draft.items.map((it, i) => {
              const nm = (it.name.en || it.name.hi || "").trim();
              if (
                query.trim() &&
                !`${it.name.en} ${it.name.hi}`
                  .toLowerCase()
                  .includes(query.trim().toLowerCase())
              )
                return null;
              return (
                <li
                  className={`ditem${it.available ? "" : " off"}`}
                  key={it.id}
                  aria-label={`Item ${i + 1}`}
                  style={rowStyle(i)}
                >
                  <div className="drow">
                    {!query.trim() && draft.items.length > 1 && (
                      <button
                        className="dgrip"
                        aria-label={`Reorder item ${i + 1}. Drag it, or use the up and down arrow keys`}
                        onPointerDown={(e) => dragStart(e, i)}
                        onPointerMove={dragMove}
                        onPointerUp={() => dragEnd(true)}
                        onPointerCancel={() => dragEnd(false)}
                        onLostPointerCapture={() =>
                          dragRef.current && dragEnd(false)
                        }
                        onKeyDown={(e) => {
                          if (e.key === "ArrowUp") {
                            e.preventDefault();
                            move(i, -1);
                          } else if (e.key === "ArrowDown") {
                            e.preventDefault();
                            move(i, 1);
                          }
                        }}
                      >
                        <svg
                          viewBox="0 0 16 16"
                          width="16"
                          height="16"
                          aria-hidden="true"
                        >
                          <g fill="currentColor">
                            <circle cx="5.5" cy="3.5" r="1.4" />
                            <circle cx="10.5" cy="3.5" r="1.4" />
                            <circle cx="5.5" cy="8" r="1.4" />
                            <circle cx="10.5" cy="8" r="1.4" />
                            <circle cx="5.5" cy="12.5" r="1.4" />
                            <circle cx="10.5" cy="12.5" r="1.4" />
                          </g>
                        </svg>
                      </button>
                    )}
                    <div className="drow-main">
                      {it.image && (
                        <img className="dthumb" src={it.image} alt="" />
                      )}
                      <span className="dtext">
                        <span className="dname">{nm || "New item"}</span>
                        <span className="dsub">
                          {priceSummary(it, draft.currency)}
                          {!it.available && <b className="dtag">Sold out</b>}
                        </span>
                      </span>
                    </div>
                    <button
                      type="button"
                      className="dicon dedit"
                      aria-label={`Edit item ${i + 1}`}
                      title={`Edit ${nm || "item"}`}
                      onClick={() => {
                        setTried(null);
                        setEditingItemId(it.id);
                      }}
                    >
                      <svg
                        viewBox="0 0 16 16"
                        width="16"
                        height="16"
                        aria-hidden="true"
                      >
                        <path
                          d="M11.5 2.5a1.4 1.4 0 0 1 2 2L6 12l-3 1 1-3zM10 4l2 2"
                          fill="none"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.5"
                        />
                      </svg>
                    </button>
                    <button
                      type="button"
                      className="dicon ddelete"
                      aria-label={`Delete item ${i + 1}: ${nm || "item"}`}
                      title={`Delete ${nm || "item"}`}
                      onClick={() => requestDeleteItem(it)}
                    >
                      <svg
                        viewBox="0 0 16 16"
                        width="16"
                        height="16"
                        aria-hidden="true"
                      >
                        <path
                          d="M3 4.5h10M6 4.5V3h4v1.5m-5.5 0 .6 8.5h5.8l.6-8.5M6.5 7v4m3-4v4"
                          fill="none"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.4"
                        />
                      </svg>
                    </button>
                    <label className="dswitch" title="Available">
                      <input
                        type="checkbox"
                        aria-label={`Item ${i + 1} available`}
                        checked={it.available}
                        onChange={(e) =>
                          setItem(i, (x) => ({
                            ...x,
                            available: e.target.checked,
                          }))
                        }
                      />
                      <span aria-hidden="true" />
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
          {query.trim() &&
            !draft.items.some((it) =>
              `${it.name.en} ${it.name.hi}`
                .toLowerCase()
                .includes(query.trim().toLowerCase()),
            ) && <p className="muted">No item matches "{query}".</p>}
          {bulkNote && bulk === null && (
            <div className="dok" role="status">
              {bulkNote}
            </div>
          )}
          <div className="dadd">
            <button className="dbtn" onClick={openNew}>
              + Add an item
            </button>
            <button className="dbtn" onClick={openBulk}>
              Add many items
            </button>
          </div>
        </section>
      )}

      {tab === "publish" && (
        <section className="dsec">
          <h2>Share or publish your menu</h2>
          <p className="muted">
            Download a designed menu image to share with customers. To have your
            shop page published, download the text file as well.
          </p>
          <div className="d-publish-actions">
            <button className="dbtn primary" onClick={downloadMenuImage}>
              Download menu image (PNG)
            </button>
            <button className="dbtn" onClick={downloadPublishFile}>
              Download publish file (TXT)
            </button>
          </div>
          <p className="muted small">
            The PNG is ready to share on WhatsApp or social media. The TXT file
            is used to publish your shop page. Long menus are arranged in two
            columns to keep the image compact.
          </p>
        </section>
      )}

      {!isNew && !shipped && (
        <button className="dbtn danger-outline" onClick={remove}>
          Delete this shop
        </button>
      )}

      <div className="dbar">
        <span className="muted small">
          {dirty ? "Unsaved changes" : "All changes saved"}
        </span>
        <button className="dbtn primary" onClick={save}>
          Save
        </button>
      </div>
      {newItem !== null && (
        <div className="dmodal">
          <div className="dmodal-back" />
          <div
            className="dmodal-card dbulk-card dnew-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dnew-title"
          >
            <h2 id="dnew-title">Add an item</h2>
            {bulkNote && (
              <div className="dok" role="status">
                {bulkNote}
              </div>
            )}
            <ItemForm
              item={newItem}
              prefix="New item"
              autoFocusName
              onChange={(fn) => setNewItem(fn)}
            />
            {newTried && itemProblems(newItem).length > 0 && (
              <div className="derr" role="alert">
                <ul>
                  {itemProblems(newItem).map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="dmodal-actions">
              <button
                className="dbtn"
                onClick={() => {
                  setNewItem(null);
                  setBulkNote("");
                }}
              >
                Cancel
              </button>
              <button className="dbtn" onClick={() => addNew(true)}>
                Save and add another
              </button>
              <button className="dbtn primary" onClick={() => addNew(false)}>
                Add item
              </button>
            </div>
          </div>
        </div>
      )}
      {editingItemId !== null &&
        (() => {
          const index = draft.items.findIndex(
            (item) => item.id === editingItemId,
          );
          const item = draft.items[index];
          if (!item) return null;
          const name = (item.name.en || item.name.hi || "").trim();
          return (
            <div className="dmodal">
              <div
                className="dmodal-back"
                onClick={() => setEditingItemId(null)}
              />
              <div
                className="dmodal-card ditem-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="ditem-title"
              >
                <h2 id="ditem-title">Edit {name || `item ${index + 1}`}</h2>
                <ItemForm
                  item={item}
                  prefix={`Item ${index + 1}`}
                  autoFocusName
                  onChange={(fn) => setItem(index, fn)}
                />
                {tried === item.id && itemProblems(item).length > 0 && (
                  <div className="derr" role="alert">
                    <ul>
                      {itemProblems(item).map((message) => (
                        <li key={message}>{message}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="dmodal-actions">
                  <button
                    className="dbtn danger-outline"
                    aria-label={`Delete item ${index + 1}`}
                    onClick={() => requestDeleteItem(item)}
                  >
                    Delete item
                  </button>
                  <button
                    className="dbtn primary"
                    onClick={() => {
                      if (tryClose(item.id)) setEditingItemId(null);
                    }}
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      {bulk !== null && (
        <div className="dmodal">
          <div className="dmodal-back" />
          <div
            className="dmodal-card dbulk-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dbulk-title"
          >
            <h2 id="dbulk-title">Add many items</h2>
            <p className="muted small">
              Paste one item per line, with the price at the end. You can also
              copy name and price columns from Excel or Google Sheets.
            </p>
            <pre className="dbulk-eg">
              {"Samosa 20\nChocolate Cake | 500 g = 650 | 1 kg = 1200"}
            </pre>
            {bulkNote && (
              <div className="dok" role="status">
                {bulkNote}
              </div>
            )}
            <textarea
              className="dbulk"
              aria-label="Items to add"
              rows={7}
              autoFocus
              spellCheck={false}
              value={bulk}
              onChange={(e) => setBulk(e.target.value)}
              placeholder="Paste your list here"
            />
            <label className="dlink dfile">
              Or choose a text or CSV file
              <input
                type="file"
                accept=".txt,.csv,.tsv,text/plain,text/csv"
                onChange={loadBulkFile}
              />
            </label>
            {bulkResult && (
              <div className="dbulk-preview" aria-live="polite">
                <p>
                  <strong>
                    {bulkResult.items.length} item
                    {bulkResult.items.length === 1 ? "" : "s"} ready to add.
                  </strong>
                  {bulkResult.duplicates.length > 0 && (
                    <span className="muted">
                      {" "}
                      {bulkResult.duplicates.length} already in your menu, will
                      be skipped.
                    </span>
                  )}
                </p>
                {bulkResult.items.length > 0 && (
                  <ul className="dbulk-list">
                    {bulkResult.items.slice(0, 5).map((it) => (
                      <li key={it.id}>
                        <span>{it.name.en || it.name.hi}</span>
                        <span>{priceSummary(it, draft.currency)}</span>
                      </li>
                    ))}
                    {bulkResult.items.length > 5 && (
                      <li className="muted">
                        and {bulkResult.items.length - 5} more
                      </li>
                    )}
                  </ul>
                )}
                {bulkResult.errors.length > 0 && (
                  <div className="derr" role="alert">
                    <strong>
                      {bulkResult.errors.length} line
                      {bulkResult.errors.length === 1 ? "" : "s"} could not be
                      read:
                    </strong>
                    <ul>
                      {bulkResult.errors.slice(0, 6).map((e) => (
                        <li key={e.line}>
                          Line {e.line}: {e.message}{" "}
                          <code>{e.text.slice(0, 40)}</code>
                        </li>
                      ))}
                      {bulkResult.errors.length > 6 && (
                        <li>and {bulkResult.errors.length - 6} more</li>
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <div className="dmodal-actions">
              <button
                className="dbtn"
                onClick={() => {
                  setBulk(null);
                  setBulkNote("");
                }}
              >
                Cancel
              </button>
              <button
                className="dbtn primary"
                disabled={!bulkResult || bulkResult.items.length === 0}
                onClick={addBulk}
              >
                Add{" "}
                {bulkResult && bulkResult.items.length > 0
                  ? bulkResult.items.length
                  : ""}{" "}
                item{bulkResult && bulkResult.items.length === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        </div>
      )}
      {confirmBox && (
        <div className="dmodal">
          <div className="dmodal-back" onClick={() => setConfirmBox(null)} />
          <div
            className="dmodal-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="dconfirm-title"
          >
            <h2 id="dconfirm-title">{confirmBox.title}</h2>
            {confirmBox.body && <p className="muted">{confirmBox.body}</p>}
            <div className="dmodal-actions">
              <button
                className="dbtn"
                autoFocus
                onClick={() => setConfirmBox(null)}
              >
                {confirmBox.cancelLabel || "Cancel"}
              </button>
              <button
                className={`dbtn ${confirmBox.danger ? "danger-solid" : "primary"}`}
                onClick={() => {
                  const go = confirmBox.onConfirm;
                  setConfirmBox(null);
                  go();
                }}
              >
                {confirmBox.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
      {alertBox && (
        <div className="dmodal">
          <div className="dmodal-back" onClick={() => setAlertBox(null)} />
          <div
            className="dmodal-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="dmodal-title"
          >
            <h2 id="dmodal-title">{alertBox.title}</h2>
            <ul>
              {alertBox.lines.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            {alertBox.hint && <p className="muted small">{alertBox.hint}</p>}
            <button
              className="dbtn primary"
              autoFocus
              onClick={() => setAlertBox(null)}
            >
              OK, I will fix it
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default function Dashboard() {
  const [shops, setShops] = useState(null);
  const [view, setView] = useState({ name: "list" }); // list | edit(slug) | new
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setShops(await getDb().listShops());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    document.title = "Dashboard - Mangaiye";
  }, []);

  if (failed)
    return (
      <main className="wrap dash">
        <h1>Something went wrong</h1>
        <p className="muted">
          Could not load your shops. Refresh the page to try again.
        </p>
      </main>
    );
  if (!shops)
    return (
      <main className="wrap dash">
        <p className="muted">Loading…</p>
      </main>
    );

  if (view.name === "list") {
    return (
      <ShopList
        shops={shops}
        onOpen={(slug) => setView({ name: "edit", slug })}
        onNew={() => setView({ name: "new", key: uid() })}
      />
    );
  }
  const initial =
    view.name === "edit" ? shops.find((s) => s.slug === view.slug) : null;
  if (view.name === "edit" && !initial) {
    setView({ name: "list" });
    return null;
  }
  return (
    <ShopEditor
      key={view.slug || view.key}
      initial={initial}
      isNew={view.name === "new"}
      takenSlugs={shops.map((s) => s.slug)}
      onChanged={refresh}
      onBack={() => setView({ name: "list" })}
    />
  );
}