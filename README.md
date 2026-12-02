# Mangaiye

Static Next.js order pages for local shops. Customers pick items, the full order opens in WhatsApp
(free wa.me link, no API). One config file per shop.

## What's built so far
1. Landing page (`/`) with a live order slip
2. Shop data store + order page. Shops live in the browser's storage (`lib/store.mjs`) and the order page
   (`/s/?slug=<shop>`) reads them from there. Two demo shops are built in: `sweet-bakery` (English) and
   `tiffin-house` (Hindi). Items can be sold out, shops can be paused, items can have photos. The page shows the menu only; a bottom bar
   ("Proceed to order") opens a pop-up with the order summary, customer details and the WhatsApp button. Styles: `components/order.css`.
3. Add a client in minutes: one text file per shop in `clients/`, checked and published by `npm run build`.
   Links work on every phone because client shops ship inside the site.
4. Menu editor at `/dashboard/` (demo mode, no login): pick a shop or add one, edit details, items, sizes, prices,
   sold-out and the pause switch, then Save. "Download menu file" gives the `.txt` you drop in `clients/` to publish.
   Edits are saved in that browser only, so customers on other phones see them only after the file is published.

## How the data works (demo mode)
- Everything goes through `lib/store.mjs`. Screens never touch storage directly.
- Data is saved per browser (localStorage keys `mangaiye:shops`, `mangaiye:seedVersion`). A shop link only works in
  the browser that has the shop, except the built-in demo shops, which every browser has.
- To go to production, write a second store with the same async methods backed by a real database
  (for example Supabase) and swap it in `lib/db.js`. Orders must then recompute prices on the server.
- Demo shops are in `lib/seed.mjs`; client shops come from `clients/*.txt`. Browsers notice changed content
  automatically (content hash) and refresh their copy; deleted client shops disappear on the next visit.

## Run it
    npm install
    npm run dev        # http://localhost:3000/s/?slug=sweet-bakery
    npm test           # message/link unit tests
    npm run build      # static site in /out

## Add a client shop
    npm run new-shop -- "Priya's Cakes"     # creates clients/_priyas-cakes.txt (a draft)
    # fill in the WhatsApp number and menu, then rename it to priyas-cakes.txt (no underscore)
    npm run build                           # checks everything, then builds the site
Link: `/s/?slug=priyas-cakes`. Format and examples: `clients/README.md`.
- A mistake stops the build and names the file and line; nothing is changed, so a typo never goes live.
- Edit prices or mark items sold out (`!` before the name), then run `npm run build` again and deploy.
- While `npm run dev` is running, run `npm run sync` after editing a client file.
- Limit: every shop's menu is bundled into the site. Fine for tens of shops; use the database store beyond that.

## Deploy free
Cloudflare Pages or Netlify: build command `npm run build`, output directory `out`.
Shops open at `yoursite/s/?slug=<slug>`. (Check Vercel's free-plan terms before using it for paid client work.)

## Before showing a client
- The demo shops use placeholder numbers that reach nobody. Use a real number only on a real shop
- Have a native speaker check any Hindi/other language text in `lib/translations.js`
