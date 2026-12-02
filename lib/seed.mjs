// Demo shops that exist in every browser. Edit them freely: browsers refresh their copy automatically
// the next time they visit, because the store notices that the content changed.

export const demoShops = [
  {
    slug: 'sweet-bakery', demo: true,
    name: 'Sweet Bakery',
    tagline: { en: 'Fresh cakes baked to order', hi: 'ऑर्डर पर बने ताज़े केक' },
    whatsapp: '910000000000', // placeholder, not a real number
    messageLang: 'en', currency: '₹', themeColor: '#c2410c',
    deliveryFee: 50, minOrder: 300, acceptingOrders: true,
    customField: { enabled: true, label: { en: 'Message on cake', hi: 'केक पर संदेश' } },
    items: [
      { id: 'choc-truffle', emoji: '🍫', available: true,
        name: { en: 'Chocolate Truffle Cake', hi: 'चॉकलेट ट्रफल केक' },
        desc: { en: 'Rich dark chocolate, eggless', hi: 'गहरी चॉकलेट, बिना अंडे' },
        variants: [
          { id: '500', label: { en: '500 g', hi: '500 ग्राम' }, price: 650 },
          { id: '1000', label: { en: '1 kg', hi: '1 किलो' }, price: 1200 },
        ] },
      { id: 'black-forest', emoji: '🍒', available: true,
        name: { en: 'Black Forest Cake', hi: 'ब्लैक फॉरेस्ट केक' },
        desc: { en: 'Cherries and whipped cream', hi: 'चेरी और व्हिप्ड क्रीम' },
        variants: [
          { id: '500', label: { en: '500 g', hi: '500 ग्राम' }, price: 600 },
          { id: '1000', label: { en: '1 kg', hi: '1 किलो' }, price: 1100 },
        ] },
      { id: 'butterscotch', emoji: '🍯', available: true,
        name: { en: 'Butterscotch Cake', hi: 'बटरस्कॉच केक' },
        desc: { en: 'Crunchy caramel praline', hi: 'कुरकुरी कैरामल प्रालाइन' },
        variants: [
          { id: '500', label: { en: '500 g', hi: '500 ग्राम' }, price: 550 },
          { id: '1000', label: { en: '1 kg', hi: '1 किलो' }, price: 1000 },
        ] },
      { id: 'brownies', emoji: '🟫', available: true,
        name: { en: 'Fudge Brownies', hi: 'फ़ज ब्राउनी' },
        desc: { en: 'Box of 4', hi: '4 पीस का डिब्बा' },
        variants: [{ id: 'box4', label: { en: 'Box of 4', hi: '4 का डिब्बा' }, price: 200 }] },
      { id: 'cupcakes', emoji: '🧁', available: true,
        name: { en: 'Vanilla Cupcakes', hi: 'वेनिला कपकेक' },
        desc: { en: 'Box of 6', hi: '6 पीस का डिब्बा' },
        variants: [{ id: 'box6', label: { en: 'Box of 6', hi: '6 का डिब्बा' }, price: 280 }] },
    ],
  },
  {
    slug: 'tiffin-house', demo: true,
    name: 'Maa Ka Tiffin',
    tagline: { en: 'Home-style meals, delivered', hi: 'घर जैसा खाना, घर तक' },
    whatsapp: '910000000001', // placeholder, not a real number
    messageLang: 'hi', currency: '₹', themeColor: '#15803d',
    deliveryFee: 0, minOrder: 0, acceptingOrders: true,
    customField: { enabled: false, label: { en: 'Special request', hi: 'विशेष अनुरोध' } },
    items: [
      { id: 'veg-thali', emoji: '🍛', available: true,
        name: { en: 'Veg Thali', hi: 'वेज थाली' },
        desc: { en: '4 roti, dal, sabzi, rice, salad', hi: '4 रोटी, दाल, सब्ज़ी, चावल, सलाद' },
        variants: [{ id: 'one', label: { en: 'Per plate', hi: 'प्रति थाली' }, price: 90 }] },
      { id: 'weekly', emoji: '📅', available: true,
        name: { en: 'Weekly Plan (6 days)', hi: 'साप्ताहिक प्लान (6 दिन)' },
        desc: { en: 'Lunch for 6 days', hi: '6 दिन का दोपहर का खाना' },
        variants: [{ id: 'week', label: { en: '6 days', hi: '6 दिन' }, price: 480 }] },
    ],
  },
];
