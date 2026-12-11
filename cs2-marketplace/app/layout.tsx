import type { Metadata } from 'next'
import { Inter, Space_Grotesk } from 'next/font/google'
import { AnalyticsLoader } from '@/components/analytics-loader'
import { RootProviders } from '@/components/root-providers'
import './globals.css'

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })
const display = Space_Grotesk({ subsets: ["latin"], weight: ["700"], variable: "--font-grotesk" })

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "https://skinapex.net"

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "SkinApex — Global CS2 Skin Marketplace",
    template: "%s — SkinApex",
  },
  description:
    "Buy, sell and trade CS2 skins instantly with secure P2P escrow. Live market prices, float inspection, StatTrak™ and Souvenir items.",
  openGraph: {
    type: "website",
    locale: "tr_TR",
    url: siteUrl,
    siteName: "SkinApex",
    title: "SkinApex — Global CS2 Skin Marketplace",
    description:
      "Buy, sell and trade CS2 skins instantly with secure P2P escrow.",
    images: [{ url: "/icon.svg", width: 512, height: 512, alt: "SkinApex" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "SkinApex — Global CS2 Skin Marketplace",
    description:
      "Buy, sell and trade CS2 skins instantly with secure P2P escrow.",
  },
  robots: { index: true, follow: true },
  alternates: { canonical: siteUrl },
  generator: "SkinApex",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-dark-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180" }],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="tr" className={`${inter.variable} ${display.variable} bg-background`} suppressHydrationWarning>
      <body className="font-sans antialiased">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 bg-[#0B0D14]">
          <div className="absolute top-[10%] left-[-8%] h-[34rem] w-[34rem] rounded-full bg-[#C6F432] opacity-[0.06] blur-[120px]" />
          <div className="absolute top-[16%] right-[-10%] h-[38rem] w-[38rem] rounded-full bg-[#8847FF] opacity-[0.08] blur-[120px]" />
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: "radial-gradient(rgba(238,240,247,0.03) 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
        </div>
        <div className="relative z-10">
          <RootProviders>{children}</RootProviders>
        </div>
        {process.env.NODE_ENV === 'production' && <AnalyticsLoader />}
        <script dangerouslySetInnerHTML={{ __html: `
  const observer = new MutationObserver(() => {
    const open = document.querySelector('[role="dialog"][data-state="open"]');
    if (!open && document.body.style.pointerEvents === "none") {
      document.body.style.pointerEvents = "";
    }
  });
  observer.observe(document.body, { attributes: true, attributeFilter: ["style"] });
` }} />
      </body>
    </html>
  )
}