import sweetBakery from './sweet-bakery';
import tiffinHouse from './tiffin-house';

// Add each new client here.
export const shops = [sweetBakery, tiffinHouse];
export const getShop = (slug) => shops.find((s) => s.slug === slug);
