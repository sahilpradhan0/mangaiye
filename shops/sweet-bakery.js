// ONE FILE PER SHOP. To onboard a new client: copy this file, edit the details, add it to shops/index.js.
// whatsapp: shop's number WITH country code, digits only (91 = India).
// messageLang: language the ORDER MESSAGE arrives in for the shop owner (customer can browse in any language).
const shop = {
  slug: 'sweet-bakery',
  name: 'Sweet Bakery',
  whatsapp: '919999999999', // DEMO NUMBER: replace with the real shop's number
  messageLang: 'en',
  currency: '₹',
  themeColor: '#c2410c',
  tagline: { en: 'Fresh cakes baked to order', hi: 'ऑर्डर पर बने ताज़े केक' },
  deliveryFee: 50,
  minOrder: 300,
  askCakeMessage: true,
  items: [
    {
      id: 'choc-truffle', emoji: '🍫',
      name: { en: 'Chocolate Truffle Cake', hi: 'चॉकलेट ट्रफल केक' },
      desc: { en: 'Rich dark chocolate, eggless', hi: 'गहरी चॉकलेट, बिना अंडे' },
      variants: [
        { id: '500', label: { en: '500 g', hi: '500 ग्राम' }, price: 650 },
        { id: '1000', label: { en: '1 kg', hi: '1 किलो' }, price: 1200 },
      ],
    },
    {
      id: 'black-forest', emoji: '🍒',
      name: { en: 'Black Forest Cake', hi: 'ब्लैक फॉरेस्ट केक' },
      desc: { en: 'Cherries and whipped cream', hi: 'चेरी और व्हिप्ड क्रीम' },
      variants: [
        { id: '500', label: { en: '500 g', hi: '500 ग्राम' }, price: 600 },
        { id: '1000', label: { en: '1 kg', hi: '1 किलो' }, price: 1100 },
      ],
    },
    {
      id: 'butterscotch', emoji: '🍯',
      name: { en: 'Butterscotch Cake', hi: 'बटरस्कॉच केक' },
      desc: { en: 'Crunchy caramel praline', hi: 'कुरकुरी कैरामल प्रालाइन' },
      variants: [
        { id: '500', label: { en: '500 g', hi: '500 ग्राम' }, price: 550 },
        { id: '1000', label: { en: '1 kg', hi: '1 किलो' }, price: 1000 },
      ],
    },
    {
      id: 'brownies', emoji: '🟫',
      name: { en: 'Fudge Brownies', hi: 'फ़ज ब्राउनी' },
      desc: { en: 'Box of 4', hi: '4 पीस का डिब्बा' },
      variants: [{ id: 'box4', label: { en: 'Box of 4', hi: '4 का डिब्बा' }, price: 200 }],
    },
    {
      id: 'cupcakes', emoji: '🧁',
      name: { en: 'Vanilla Cupcakes', hi: 'वेनिला कपकेक' },
      desc: { en: 'Box of 6', hi: '6 पीस का डिब्बा' },
      variants: [{ id: 'box6', label: { en: 'Box of 6', hi: '6 का डिब्बा' }, price: 280 }],
    },
  ],
};
export default shop;
