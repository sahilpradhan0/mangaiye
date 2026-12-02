"use client";
import { useState } from "react";

// Shrinks a photo so it is light enough to keep in the browser: at most `max` pixels on the long side,
// saved as JPEG. A phone photo of several MB becomes about 30 to 60 KB.
export async function resizePhoto(file, max = 480, quality = 0.72) {
  if (!file.type.startsWith("image/"))
    throw new Error("Choose a photo (JPG, PNG or WebP).");
  if (file.size > 15 * 1024 * 1024)
    throw new Error("That photo is too big. Choose one under 15 MB.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () =>
        reject(new Error("Could not read that photo. Try a JPG or PNG."));
      i.src = url;
    });
    const scale = Math.min(
      1,
      max / Math.max(img.naturalWidth, img.naturalHeight),
    );
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h); // transparent PNGs get a white background
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function PhotoField({
  value,
  onChange,
  label,
  title = "Photo",
  hint = "Shown next to the item on your order page. (Optional)",
  max = 480,
  wide = false,
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so choosing the same photo again still triggers
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      onChange(await resizePhoto(file, max));
    } catch (err) {
      setError(err.message || "Could not use that photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`dphoto${wide ? " wide" : ""}`}>
      <label className="dphoto-tile">
        {value ? (
          <img src={value} alt="" />
        ) : (
          <span className="dphoto-empty">
            <svg
              viewBox="0 0 24 24"
              width="26"
              height="26"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.2-1.8A1 1 0 0 1 9.7 4.7h4.6a1 1 0 0 1 .8.5L16.3 7h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
              <circle cx="12" cy="13" r="3.2" />
            </svg>
            <span>{busy ? "Adding…" : "Add photo"}</span>
          </span>
        )}
        <input
          type="file"
          accept="image/*"
          aria-label={label}
          onChange={pick}
          disabled={busy}
        />
        {value && (
          <span className="dphoto-change">{busy ? "Adding…" : "Change"}</span>
        )}
      </label>
      <div className="dphoto-side">
        <strong>{title}</strong>
        <small className="muted">{hint}</small>
        {value && (
          <button
            type="button"
            className="dlink danger"
            onClick={() => {
              setError("");
              onChange("");
            }}
          >
            Remove photo
          </button>
        )}
        {error && (
          <small className="dphoto-err" role="alert">
            {error}
          </small>
        )}
      </div>
    </div>
  );
}