'use client';
import { useMemo, useState } from 'react';
import { buildOrderMessage } from '../lib/whatsapp.mjs';
import { translations } from '../lib/translations';

// The hero: a real order slip. Tap items and the real message builder (the same code the shop pages use)
// composes what the shop owner receives.
const SHOP = 'Sweet Bakery';
const ITEMS = [
  { id: 'cake', name: { en: 'Chocolate Truffle Cake', hi: 'चॉकलेट ट्रफल केक' }, size: { en: '1 kg', hi: '1 किलो' }, price: 1200 },
  { id: 'brownie', name: { en: 'Fudge Brownies', hi: 'फ़ज ब्राउनी' }, size: { en: 'Box of 4', hi: '4 का डिब्बा' }, price: 200 },
  { id: 'cupcake', name: { en: 'Vanilla Cupcakes', hi: 'वेनिला कपकेक' }, size: { en: 'Box of 6', hi: '6 का डिब्बा' }, price: 280 },
];
const DELIVERY_FEE = 50;
const money = (n) => `₹${n.toLocaleString('en-IN')}`;

// Render *bold* the way WhatsApp does.
function WaText({ text }) {
  return text.split('\n').map((line, i) => (
    <span className="wa-line" key={i}>
      {line.split(/(\*[^*]+\*)/g).map((part, j) =>
        part.startsWith('*') && part.endsWith('*') ? <strong key={j}>{part.slice(1, -1)}</strong> : part
      )}
    </span>
  ));
}

export default function LiveSlip() {
  const [qty, setQty] = useState({ cake: 1, brownie: 2, cupcake: 0 });
  const [lang, setLang] = useState('en');

  const change = (id, d) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(20, q[id] + d)) }));

  const lines = useMemo(
    () => ITEMS.filter((i) => qty[i.id] > 0).map((i) => ({ name: i.name[lang], variantLabel: i.size[lang], qty: qty[i.id], price: i.price })),
    [qty, lang]
  );
  const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);
  const total = subtotal + (lines.length ? DELIVERY_FEE : 0);

  const message = lines.length
    ? buildOrderMessage({
        shopName: SHOP, customerName: 'Asha', mode: 'delivery', address: '12 MG Road, Pune',
        customText: lang === 'en' ? 'Happy Birthday Riya' : 'जन्मदिन मुबारक रिया',
        customLabel: lang === 'en' ? 'Message on cake' : 'केक पर संदेश',
        lines, deliveryFee: DELIVERY_FEE, currency: '₹', labels: translations[lang].msg,
      }).text
    : '';

  return (
    <div className="slip-stage">
      <div className="slip" aria-label="Sample order slip">
        {lines.length > 0 && <span className="stamp" aria-hidden="true">New order</span>}
        <div className="slip-head">
          <span className="slip-shop">{SHOP}</span>
          <span className="slip-no">Order slip</span>
        </div>
        <ul className="slip-items">
          {ITEMS.map((i) => (
            <li key={i.id}>
              <div className="slip-name">
                <span>{i.name.en}</span>
                <small>{i.size.en}, {money(i.price)}</small>
              </div>
              <div className="slip-step" role="group" aria-label={`Quantity of ${i.name.en}`}>
                <button type="button" onClick={() => change(i.id, -1)} aria-label={`Remove one ${i.name.en}`} disabled={qty[i.id] === 0}>−</button>
                <output aria-live="polite">{qty[i.id]}</output>
                <button type="button" onClick={() => change(i.id, 1)} aria-label={`Add one ${i.name.en}`}>+</button>
              </div>
            </li>
          ))}
        </ul>
        <dl className="slip-total">
          <div><dt>Delivery</dt><dd>{lines.length ? money(DELIVERY_FEE) : money(0)}</dd></div>
          <div className="grand"><dt>Total</dt><dd>{money(total)}</dd></div>
        </dl>
      </div>

      <div className="chat">
        <div className="chat-bar">
          <span>What {SHOP} receives</span>
          <span className="chat-lang" role="group" aria-label="Language of the order message">
            <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')}>English</button>
            <button type="button" className={lang === 'hi' ? 'on' : ''} onClick={() => setLang('hi')} lang="hi">हिन्दी</button>
          </span>
        </div>
        <div className="bubble" aria-live="polite" lang={lang}>
          {lines.length ? <WaText text={message} /> : <span className="bubble-empty">Add an item to see the message arrive.</span>}
        </div>
      </div>
    </div>
  );
}
