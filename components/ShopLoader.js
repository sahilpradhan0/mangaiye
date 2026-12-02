'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { getDb } from '../lib/db';
import { isShopReady } from '../lib/store.mjs';
import OrderClient from './OrderClient';
import ShopLoading from './ShopLoading';

function Notice({ title, children }) {
  return (
    <main className="wrap notice">
      <h1>{title}</h1>
      <p className="muted">{children}</p>
    </main>
  );
}

export default function ShopLoader() {
  const slug = useSearchParams().get('slug');
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    if (!slug) { setState({ status: 'missing' }); return; }
    setState({ status: 'loading' });
    getDb().getShopBySlug(slug).then(
      (shop) => { if (!cancelled) setState(shop ? { status: 'ready', shop } : { status: 'missing' }); },
      () => { if (!cancelled) setState({ status: 'error' }); }
    );
    return () => { cancelled = true; };
  }, [slug]);

  useEffect(() => {
    if (state.status === 'ready') document.title = `${state.shop.name} - Order on WhatsApp`;
  }, [state]);

  if (state.status === 'loading') return <ShopLoading />;
  if (state.status === 'error') return <Notice title="Something went wrong">We could not load this shop. Refresh the page to try again.</Notice>;
  if (state.status === 'missing') return <Notice title="Shop not found">Check the link you were given, or ask the shop to send it again.</Notice>;
  if (!isShopReady(state.shop)) return <Notice title={state.shop.name}>This shop is still setting up its menu. Please check back soon.</Notice>;
  return <OrderClient shop={state.shop} />;
}
