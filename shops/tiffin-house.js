// Second demo shop, to show that one codebase serves many clients.
const shop = {
  slug: 'tiffin-house',
  name: 'Maa Ka Tiffin',
  whatsapp: '919999999998', // DEMO NUMBER
  messageLang: 'hi',
  currency: '₹',
  themeColor: '#15803d',
  tagline: { en: 'Home-style meals, delivered', hi: 'घर जैसा खाना, घर तक' },
  deliveryFee: 0,
  minOrder: 0,
  askCakeMessage: false,
  items: [
    {
      id: 'veg-thali', emoji: '🍛',
      name: { en: 'Veg Thali', hi: 'वेज थाली' },
      desc: { en: '4 roti, dal, sabzi, rice, salad', hi: '4 रोटी, दाल, सब्ज़ी, चावल, सलाद' },
      variants: [{ id: 'one', label: { en: 'Per plate', hi: 'प्रति थाली' }, price: 90 }],
    },
    {
      id: 'weekly', emoji: '📅',
      name: { en: 'Weekly Plan (6 days)', hi: 'साप्ताहिक प्लान (6 दिन)' },
      desc: { en: 'Lunch for 6 days', hi: '6 दिन का दोपहर का खाना' },
      variants: [{ id: 'week', label: { en: '6 days', hi: '6 दिन' }, price: 480 }],
    },
  ],
};
export default shop;
