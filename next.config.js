/** @type {import('next').NextConfig} */
module.exports = {
  output: 'export',          // static HTML: deploy free on Cloudflare Pages / Netlify
  trailingSlash: true,
  images: { unoptimized: true },
};
