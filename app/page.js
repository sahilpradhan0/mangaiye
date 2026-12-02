import Link from 'next/link';
import '@fontsource/mukta/400.css';
import '@fontsource/mukta/500.css';
import '@fontsource/mukta/700.css';
import '@fontsource/tiro-devanagari-hindi/400.css';
import '@fontsource-variable/bricolage-grotesque/index.css';
import './landing.css';
import LiveSlip from '../components/LiveSlip';
import LandingMobileMenu from '../components/LandingMobileMenu';

export const metadata = {
  title: 'Mangaiye: order pages that send complete orders to WhatsApp',
  description: 'Customers pick items on your page. You get the full order in WhatsApp, with the total and delivery address filled in.',
};

const steps = [
  { t: 'Your menu goes online', d: 'Items, sizes and prices, with Hindi names if your customers prefer them. One page, one link.' },
  { t: 'Share the link', d: 'Put it in your Instagram bio, WhatsApp status or Google Business profile. Customers open it like any website.' },
  { t: 'Orders arrive in WhatsApp', d: 'A customer taps one button and WhatsApp opens with the full order typed out. They press send, and you reply as usual.' },
];

const features = [
  { t: 'Items, sizes and quantities', d: '500 g or 1 kg, a box of 4 or a box of 6. Each size has its own price, and the total is worked out for you.' },
  { t: 'Delivery or pickup', d: 'The delivery charge is added only for delivery. You can also set a minimum order.' },
  { t: 'Address and special requests', d: 'Customers add their address and instructions, such as the message for a cake, so you never have to ask again.' },
  { t: 'English and Hindi', d: 'Customers browse in the language they prefer. The order arrives in yours.' },
  { t: 'No WhatsApp setup', d: 'It uses WhatsApp’s own chat link: no API, no approval, no monthly WhatsApp fee. Regular WhatsApp and WhatsApp Business both work.' },
  { t: 'Quick on slow phones', d: 'Each page is small and static, so it opens fast on a basic phone with a weak connection.' },
];

const faqs = [
  { q: 'Do I need the WhatsApp Business API?', a: 'No. The page opens a normal WhatsApp chat with your number and the order already typed. You need no API and no approval from Meta.' },
  { q: 'Do customers need to install anything?', a: 'No. They open your link in their phone’s browser. They do need WhatsApp on their phone, which most people already have.' },
  { q: 'Does the order send itself?', a: 'The customer presses send in WhatsApp. That is how WhatsApp’s chat link works. You receive the order the moment they do.' },
  { q: 'Does it take payments?', a: 'No. The order arrives in WhatsApp, and you confirm it and collect payment the way you do today, for example UPI or cash on delivery.' },
  { q: 'Can I use my regular WhatsApp number?', a: 'Yes. Use whichever number your customers already message, regular WhatsApp or WhatsApp Business.' },
];

export default function Home() {
  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-wrap lp-nav-in">
          <Link className="lp-mark" href="/">Mangaiye</Link>
          <nav className="lp-desktop-nav" aria-label="Main">
            <a className="lp-navlink" href="#how">How it works</a>
            {/* <a className="lp-navlink" href="#faq">Questions</a> */}
            <Link className="btn" href="/dashboard">Dashboard</Link>
            <Link className="btn btn-primary" href="/s/?slug=sweet-bakery">Try the demo shop</Link>
          </nav>
          <LandingMobileMenu />
        </div>
      </header>

      <main>
        <section className="lp-wrap lp-hero">
          <div className="lp-hero-copy">
            <h1>Orders that arrive complete.</h1>
            <p className="lp-lead">
              Customers pick items on your page. You get the full order in WhatsApp, with the total and the delivery address already filled in.
            </p>
            <div className="lp-cta">
              <Link className="btn btn-primary" href="/s/?slug=sweet-bakery">Try the demo shop</Link>
              <a className="lp-link" href="#how">See how it works</a>
            </div>
            <p className="lp-note">Works with WhatsApp and WhatsApp Business. Nothing for your customers to install.</p>
          </div>
          <LiveSlip />
        </section>

        <section id="how" className="lp-section">
          <div className="lp-wrap">
            <h2>From menu to WhatsApp in three steps</h2>
            <ol className="lp-steps">
              {steps.map((s) => (
                <li key={s.t}><h3>{s.t}</h3><p>{s.d}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-wrap">
            <h2>What every order includes</h2>
            <dl className="lp-features">
              {features.map((f) => (
                <div key={f.t}><dt>{f.t}</dt><dd>{f.d}</dd></div>
              ))}
            </dl>
          </div>
        </section>

        <section id="faq" className="lp-section">
          <div className="lp-wrap lp-faq-wrap">
            <h2>Questions</h2>
            <div className="lp-faq">
              {faqs.map((f) => (
                <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-closer">
          <div className="lp-wrap">
            <h2>See it from your customer’s side</h2>
            <p>Open a demo shop on your phone and add something to the order.</p>
            <div className="lp-cta">
              <Link className="btn btn-light" href="/s/?slug=sweet-bakery">Sweet Bakery, in English</Link>
              <Link className="btn btn-ghost" href="/s/?slug=tiffin-house">Maa Ka Tiffin, in Hindi</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap">
          <span>Mangaiye is not affiliated with or endorsed by WhatsApp or Meta.</span>
        </div>
      </footer>
    </div>
  );
}
