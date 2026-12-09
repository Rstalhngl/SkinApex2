"use client"

import { AiChat } from "@/components/ai-chat"
import { CookieBanner } from "@/components/cookie-banner"
import { RadixPointerFix } from "@/components/radix-pointer-fix"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { I18nProvider } from "@/lib/i18n"

export function RootProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
      <I18nProvider>
        {children}
        <Toaster position="bottom-right" />
        <CookieBanner />
        <AiChat />
        <RadixPointerFix />
      </I18nProvider>
    </ThemeProvider>
  )
}