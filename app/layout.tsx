import type { Metadata } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { absoluteUrl, DEFAULT_OG_IMAGE, SITE_DESCRIPTION, SITE_KEYWORDS, SITE_NAME, SITE_TITLE, SITE_URL } from "./lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: "/heera-chargha-favicon.png",
    shortcut: "/heera-chargha-favicon.png",
    apple: "/heera-chargha-favicon.png",
  },
  openGraph: {
    type: "website",
    locale: "en_PK",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "Heera Chargha traditional chargha, BBQ, sajji, and Pakistani food",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

const restaurantJsonLd = {
  "@context": "https://schema.org",
  "@type": "FastFoodRestaurant",
  name: SITE_NAME,
  alternateName: "Heera Chargha",
  url: SITE_URL,
  image: absoluteUrl(DEFAULT_OG_IMAGE),
  logo: absoluteUrl("/logo.jpeg"),
  telephone: "+923244442922",
  priceRange: "Rs",
  servesCuisine: ["Fast food", "Fried chicken", "Burgers", "Pizza"],
  address: {
    "@type": "PostalAddress",
    streetAddress: "22 Temple Rd, Mozang Chungi",
    addressLocality: "Lahore",
    postalCode: "54000",
    addressCountry: "PK",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 31.55635186861434,
    longitude: 74.31664876659485,
  },
  sameAs: [SITE_URL],
  potentialAction: {
    "@type": "OrderAction",
    target: absoluteUrl("/order"),
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantJsonLd) }} />
        {children}
      </body>
    </html>
  );
}
