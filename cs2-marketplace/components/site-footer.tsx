"use client"

import Link from "next/link"
import { useI18n } from "@/lib/i18n"
import { SUPPORT_EMAIL } from "@/lib/support-contact"

export function SiteFooter() {
  const { t } = useI18n()

  return (
    <footer className="border-t border-border bg-card/50 px-4 py-8 text-center text-xs text-muted-foreground md:px-[4%]">
      <div className="mx-auto mb-5 grid max-w-3xl gap-3 text-left sm:grid-cols-3 sm:text-center">
        <p>{t("footer.trustSteam")}</p>
        <p>{t("footer.trustDelivery")}</p>
        <p>
          {t("footer.trustSupport")}{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-foreground hover:text-primary">
            {SUPPORT_EMAIL}
          </a>
        </p>
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <Link href="/kullanim-kosullari" className="hover:text-foreground">
          {t("footer.terms")}
        </Link>
        <Link href="/p2p-satici-sozlesmesi" className="hover:text-foreground">
          {t("footer.p2pSeller")}
        </Link>
        <Link href="/gizlilik-politikasi" className="hover:text-foreground">
          {t("footer.privacy")}
        </Link>
        <Link href="/on-bilgilendirme-formu" className="hover:text-foreground">
          {t("footer.preInfo")}
        </Link>
        <Link href="/mesafeli-satis-sozlesmesi" className="hover:text-foreground">
          {t("footer.distanceSales")}
        </Link>
        <Link href="/cerez-politikasi" className="hover:text-foreground">
          {t("footer.cookies")}
        </Link>
      </nav>
      <p className="mt-4">© {new Date().getFullYear()} SkinApex</p>
    </footer>
  )
}