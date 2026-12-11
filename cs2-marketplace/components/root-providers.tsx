"use client"

import { AiChat } from "@/components/ai-chat"
import { CookieBanner } from "@/components/cookie-banner"
import { RadixPointerFix } from "@/components/radix-pointer-fix"
import { Snowfall } from "@/components/snowfall"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { CurrencyProvider } from "@/lib/currency"
import { I18nProvider } from "@/lib/i18n"

export function RootProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" forcedTheme="dark" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
      <I18nProvider>
        <CurrencyProvider>
        {children}
        <Snowfall />
        <Toaster position="bottom-right" />
        <CookieBanner />
        <AiChat />
        <RadixPointerFix />
        </CurrencyProvider>
      </I18nProvider>
    </ThemeProvider>
  )
}