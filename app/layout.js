import './globals.css';

export const metadata = {
  title: 'Mangaiye',
  description: 'Simple WhatsApp order pages for local shops',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>{children}</body>
    </html>
  );
}
