import { Suspense } from 'react';
import ShopLoader from '../../components/ShopLoader';
import ShopLoading from '../../components/ShopLoading';

export const metadata = { title: 'Order on WhatsApp' };

// One static page serves every shop: the shop is chosen by /s/?slug=<shop> and read from the data store.
export default function ShopPage() {
  return (
    <Suspense fallback={<ShopLoading />}>
      <ShopLoader />
    </Suspense>
  );
}
