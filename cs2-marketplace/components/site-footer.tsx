"use client"

import Link from "next/link"
import { useMarket } from "@/components/market-provider"
import { useI18n } from "@/lib/i18n"
import { SUPPORT_EMAIL } from "@/lib/support-contact"

export function SiteFooter() {
  const { t } = useI18n()
  const { isLoggedIn } = useMarket()

  return (
    <footer className="border-t border-[#232839] px-6 py-8 text-center text-xs text-[#9AA1B5]">
      <div className="mx-auto flex w-full max-w-[1520px] flex-col items-center gap-4">
      <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center sm:gap-10">
        {!isLoggedIn && <p>{t("footer.trustSteam")}</p>}
        <p>{t("footer.trustDelivery")}</p>
        <p>
          {t("footer.trustSupport")}{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[#B4BAD0] hover:text-[#EEF0F7]">
            {SUPPORT_EMAIL}
          </a>
        </p>
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <Link href="/kullanim-kosullari" className="text-[#B4BAD0] hover:text-[#EEF0F7]">
          {t("footer.terms")}
        </Link>
        <Link href="/p2p-satici-sozlesmesi" className="text-[#B4BAD0] hover:text-[#EEF0F7]">
          {t("footer.p2pSeller")}
        </Link>
        <Link href="/gizlilik-politikasi" className="text-[#B4BAD0] hover:text-[#EEF0F7]">
          {t("footer.privacy")}
        </Link>
        <Link href="/on-bilgilendirme-formu" className="text-[#B4BAD0] hover:text-[#EEF0F7]">
          {t("footer.preInfo")}
        </Link>
        <Link href="/mesafeli-satis-sozlesmesi" className="text-[#B4BAD0] hover:text-[#EEF0F7]">
          {t("footer.distanceSales")}
        </Link>
        <Link href="/cerez-politikasi" className="text-[#B4BAD0] hover:text-[#EEF0F7]">
          {t("footer.cookies")}
        </Link>
      </nav>
      <p>© {new Date().getFullYear()} SkinApex</p>
      </div>
    </footer>
  )
}