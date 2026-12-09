import type { Lang } from "@/lib/i18n"

const SUPPORT_EMAIL = "abcera@skinapex.net"

export type ChatRule = { patterns: RegExp[]; answer: string }

export type ChatContent = {
  welcome: string
  suggestions: string[]
  rules: ChatRule[]
  fallbacks: string[]
  ui: {
    title: string
    online: string
    placeholder: string
    ariaLabel: string
  }
}

const TR: ChatContent = {
  welcome:
    "Merhaba! Ben SkinApex asistanıyım. 👋\nAşağıdaki konularda yardımcı olabilirim:",
  suggestions: [
    "Favorilerimi nasıl görürüm?",
    "Bakiye nasıl yüklerim?",
    "Teklif nasıl veririm?",
    "Dili nasıl değiştiririm?",
  ],
  ui: {
    title: "SkinApex Asistan",
    online: "Çevrimiçi",
    placeholder: "Bir soru sorun...",
    ariaLabel: "SkinApex AI Asistan",
  },
  fallbacks: [
    `Bu konuda daha fazla bilgi almak için **${SUPPORT_EMAIL}** adresine yazabilir veya sol alt köşedeki destek linkine tıklayabilirsiniz.`,
    "Tam olarak ne hakkında yardım istediğinizi biraz daha açar mısınız? Satın alma, teklif verme, bakiye, filtreler gibi konularda yardımcı olabilirim.",
    "Bu soruyu anlayamadım. 'Favori', 'teklif', 'bakiye', 'sipariş', 'filtre' gibi anahtar kelimeler kullanarak tekrar sorabilir misiniz?",
  ],
  rules: [
    {
      patterns: [/^(merhaba|selam|hey|hi|hello|iyi günler|günaydın|iyi akşamlar)[\s!?.]*$/i],
      answer: "Merhaba! 👋 SkinApex'e hoş geldiniz. Size nasıl yardımcı olabilirim?",
    },
    {
      patterns: [/teşekkür|sağol|tamam.*anla|anladım|harika|süper|güzel|thanks|thank you/i],
      answer: "Rica ederim! Başka bir sorunuz olursa buradayım. 😊",
    },
    {
      patterns: [/favori|istek.*list|wishlist|beğen|kaydet|favorite/i],
      answer:
        "Favorilerinizi görmek için sağ üst köşedeki **kalp simgesi**ne tıklayın. Bir ürünü favorilere eklemek için ürün kartının üzerine gelin ve kalp ikonuna tıklayın.",
    },
    {
      patterns: [/dil.*ayar|ayar.*dil|türkçe.*nasıl|language|ingilizce.*geç|dili.*değiştir|change.*language/i],
      answer:
        "Dil ayarını değiştirmek için sağ üst köşedeki **küre (🌐) simgesi**ne tıklayın. Türkçe, İngilizce, Almanca, Rusça ve daha fazla dil seçeneği mevcuttur.",
    },
    {
      patterns: [/tema|koyu|açık.*mod|dark.*mode|light.*mode|renk.*tema|theme/i],
      answer:
        "Tema değiştirmek için sağ üst köşedeki **profil menüsü**ne tıklayın. Orada **Koyu Mod / Açık Mod** seçeneğini bulabilirsiniz.",
    },
    {
      patterns: [/sepet|cart|seçtiklerim/i],
      answer:
        "Sepetinizi sağ üst köşedeki **alışveriş sepeti simgesi**nden görüntüleyebilirsiniz. Ödeme yapmak için sepet ekranından **Güvenli Ödeme**'ye tıklayın.",
    },
    {
      patterns: [/nasıl.*satın|satın.*nasıl|nasıl.*al[ıi]r|ürün.*al|how.*buy|purchase/i],
      answer:
        "Bir ürünü satın almak için:\n1. Ürünün üzerine gelin → **Sepete Ekle**'ye tıklayın\n2. Sağ üstteki sepet simgesine tıklayın\n3. **Güvenli Ödeme** butonuna basın\n4. Satıcı **2 saat içinde** Steam'den ürünü teslim etmelidir",
    },
    {
      patterns: [/teklif.*ver|teklif.*nasıl|offer|pazarlık|make.*offer/i],
      answer:
        "Teklif vermek için ürün kartına tıklayarak inceleme ekranını açın ve **Teklif Ver** butonuna basın. Minimum teklif, ilan fiyatının **%60'ı** kadardır.",
    },
    {
      patterns: [/tekliflerim|verdiğim.*teklif|gelen.*teklif|my offers/i],
      answer:
        "Tekliflerinizi görmek için sağ üst **profil menüsü**nden **Tekliflerim**'e tıklayın.",
    },
    {
      patterns: [/sipari[sş]|order|satın.*aldıklar|my orders/i],
      answer:
        "Siparişlerinizi görmek için **profil menüsü → Siparişlerim**'e gidin. Sorun yaşarsanız 'Destek Talebi' açabilirsiniz.",
    },
    {
      patterns: [/emanet|escrow|8.*gün|para.*ne zaman.*geç|güvende mi|teslimat.*süre|delivery/i],
      answer:
        "Satın alma sonrası satıcının **2 saat** içinde Steam takası ile teslim etmesi gerekir. Süre dolarsa alıcıya otomatik iade yapılır.",
    },
    {
      patterns: [/bakiye.*yükle|para.*yükle|depozit|ödeme.*yap|yükleme|deposit/i],
      answer:
        "Bakiye yükleme şu an ödeme entegrasyonu bekliyor. Canlıya alındığında **profil menüsü → Bakiye Yükle** üzerinden yapılacaktır.",
    },
    {
      patterns: [/para.*çek|çekim|withdraw|bakiye.*çek/i],
      answer:
        "Para çekmek için **profil menüsü → Para Çek**'e tıklayın. IBAN bilgilerinizi girerek çekim talebinde bulunabilirsiniz.",
    },
    {
      patterns: [/nasıl.*sat[ıi]|sat.*nasıl|ilan.*koy|listeleme|satışa.*çıkar|how.*sell|list.*item/i],
      answer:
        "Ürününüzü satışa çıkarmak için profil menüsünden **Profil ve Envanter**'e girin, ürünün üzerine gelin → **İlanı Yayınla**.",
    },
    {
      patterns: [/trade.*url|takas.*url|takas.*link/i],
      answer:
        "Steam Takas URL'nizi **profil menüsü → Takas URL Ayarları**'ndan girebilirsiniz.",
    },
    {
      patterns: [/steam.*giri[sş]|nasıl.*giri[sş]|hesab.*bağla|oturum.*aç|log.*in|sign.*in/i],
      answer:
        "Giriş yapmak için sağ üst köşedeki **Steam ile Giriş Yap** butonuna tıklayın.",
    },
    {
      patterns: [/envanter|inventory|steam.*envanter/i],
      answer:
        "Steam envanteriniz için **profil menüsü → Envanter** veya **My Inventory** kullanın.",
    },
    {
      patterns: [/filtre|sırala|kategori|nadirlik|arama|search|filter/i],
      answer:
        "Sol paneldeki filtreler ile ürünleri kategoriye, nadirliğe, dış görünüme ve fiyata göre süzebilirsiniz.",
    },
    {
      patterns: [/float|aşınma|durum|exterior|fn|mw|ft|ww|bs/i],
      answer:
        "**Float değeri** (0–1) aşınmayı gösterir: FN, MW, FT, WW, BS. Düşük float genelde daha yüksek fiyat demektir.",
    },
    {
      patterns: [/fiyat.*nasıl|fiyat.*belirl|piyasa.*fiyat|steam.*fiyat|referans|price/i],
      answer: "Fiyatlar piyasa verisiyle güncellenir; ürünler **₺ TRY** olarak listelenir.",
    },
    {
      patterns: [/bildirim|çan|notification|haber.*ol/i],
      answer: "Bildirimlerinizi sağ üst köşedeki **çan** simgesinden takip edebilirsiniz.",
    },
    {
      patterns: [/destek|yardım|sorun|problem|iletişim|support|mail|e-posta|help/i],
      answer: `Destek için sol alttaki **yardım** linkine tıklayın veya **${SUPPORT_EMAIL}** adresine yazın.`,
    },
    {
      patterns: [/çerez|kvkk|gizlilik|privacy|kişisel.*veri|cookie/i],
      answer: "Çerez tercihlerinizi sayfanın altındaki çerez bildiriminden yönetebilirsiniz.",
    },
    {
      patterns: [/kur|dolar|tl|türk.*lira|exchange|para.*birimi|currency/i],
      answer: "Fiyatlar **Türk Lirası (₺)** cinsindendir; kur saatlik güncellenir.",
    },
    {
      patterns: [/stattrak|souvenir|hatıra/i],
      answer: "**StatTrak™** ve **Souvenir** ürünler sol filtre panelinden filtrelenebilir.",
    },
    {
      patterns: [/skinapex.*ne|site.*ne|nedir.*skinapex|hakkında|what is/i],
      answer:
        "**SkinApex**, CS2 skin alım-satımı için bir P2P marketplace platformudur. Steam ile güvenli giriş sunar.",
    },
    {
      patterns: [/güvenli mi|dolandırıcılık|güvence|siteniz güvenli|safe|scam/i],
      answer:
        "Satıcıların **2 saat** içinde teslim etmesi gerekir. Sorun olursa destek talebi açılır; Steam OpenID ile giriş yapılır.",
    },
  ],
}

const EN: ChatContent = {
  welcome:
    "Hi! I'm the SkinApex assistant. 👋\nI can help with the topics below:",
  suggestions: [
    "How do I see my favorites?",
    "How do I deposit funds?",
    "How do I make an offer?",
    "How do I change the language?",
  ],
  ui: {
    title: "SkinApex Assistant",
    online: "Online",
    placeholder: "Ask a question...",
    ariaLabel: "SkinApex AI Assistant",
  },
  fallbacks: [
    `For more help, email **${SUPPORT_EMAIL}** or use the support link at the bottom left of the page.`,
    "Could you tell me a bit more? I can help with buying, offers, balance, filters, and more.",
    "I didn't quite catch that. Try keywords like 'cart', 'offer', 'deposit', 'order', or 'filter'.",
  ],
  rules: [
    {
      patterns: [/^(hi|hello|hey|good (morning|evening)|howdy)[\s!?.]*$/i],
      answer: "Hello! 👋 Welcome to SkinApex. How can I help you?",
    },
    {
      patterns: [/thank|thanks|got it|great|awesome|perfect/i],
      answer: "You're welcome! Ask anytime if you need more help. 😊",
    },
    {
      patterns: [/favori|wishlist|favorite|heart|save/i],
      answer:
        "Open **wishlist** from the **heart icon** at the top right. Hover a listing and click the heart to save it.",
    },
    {
      patterns: [/language|change.*lang|locale|english|turkish|dil/i],
      answer:
        "Change language via the **globe (🌐) icon** at the top right. English, Turkish, German, Russian, and more are available.",
    },
    {
      patterns: [/theme|dark.*mode|light.*mode|appearance/i],
      answer:
        "Open the **profile menu** at the top right and switch **Dark Mode / Light Mode**.",
    },
    {
      patterns: [/cart|basket|checkout/i],
      answer:
        "View your **cart** from the cart icon at the top right. Use **Secure Checkout** to pay.",
    },
    {
      patterns: [/how.*buy|purchase|buy.*item/i],
      answer:
        "To buy an item:\n1. Hover the listing → **Add to Cart**\n2. Open the cart\n3. **Secure Checkout**\n4. Seller must deliver via Steam trade within **2 hours**",
    },
    {
      patterns: [/offer|make.*offer|bid|negotiat/i],
      answer:
        "Open a listing and tap **Make an Offer**. Minimum offer is **60%** of the list price.",
    },
    {
      patterns: [/my offers|offers.*sent|incoming offers/i],
      answer: "Go to **profile menu → My Offers** to see incoming and sent offers.",
    },
    {
      patterns: [/order|my orders|purchase.*history/i],
      answer: "See **profile menu → Orders**. Open a support ticket if delivery fails.",
    },
    {
      patterns: [/escrow|delivery|deliver|refund|safe/i],
      answer:
        "Sellers have **2 hours** to deliver via Steam trade. If they don't, the buyer is refunded automatically.",
    },
    {
      patterns: [/deposit|top.?up|add.*balance|fund.*wallet/i],
      answer:
        "Wallet top-up is pending payment integration. After launch: **profile menu → Deposit Funds**.",
    },
    {
      patterns: [/withdraw|cash.?out|iban/i],
      answer: "Use **profile menu → Withdraw Funds** and enter your IBAN to request a payout.",
    },
    {
      patterns: [/how.*sell|list.*item|create.*listing|sell.*skin/i],
      answer:
        "Open **Profile & Inventory**, hover your item → **List for Sale**, set a TRY price, and publish.",
    },
    {
      patterns: [/trade.*url|trade link/i],
      answer: "Set your Steam trade URL under **profile menu → Trade URL Settings**.",
    },
    {
      patterns: [/log.*in|sign.*in|steam.*login|connect.*steam/i],
      answer: "Click **Log in with Steam** at the top right. We use Steam OpenID — we never see your password.",
    },
    {
      patterns: [/inventory|my inventory|steam inventory/i],
      answer: "Open **My Inventory** from the profile menu to load your CS2 items.",
    },
    {
      patterns: [/filter|search|category|rarity|sort/i],
      answer:
        "Use the left **Market Filters** for category, rarity, wear, price, StatTrak™, and more.",
    },
    {
      patterns: [/float|wear|exterior|fn|mw|ft|ww|bs|factory new/i],
      answer:
        "**Float** (0–1) shows wear: FN, MW, FT, WW, BS. Lower float usually means higher price.",
    },
    {
      patterns: [/price|pricing|market|reference|try|usd/i],
      answer: "List prices are in **TRY (₺)** with reference market data updated regularly.",
    },
    {
      patterns: [/notif|bell|alert/i],
      answer: "Check the **bell icon** at the top right for offer and order notifications.",
    },
    {
      patterns: [/support|help|contact|email|problem|issue/i],
      answer: `Contact us at **${SUPPORT_EMAIL}** or use the **help link** at the bottom left.`,
    },
    {
      patterns: [/cookie|privacy|gdpr|kvkk|personal data/i],
      answer: "Manage cookies from the banner at the bottom. See **Cookie Policy** in the footer.",
    },
    {
      patterns: [/currency|exchange|rate|lira|try/i],
      answer: "All prices are in **Turkish Lira (₺)**. FX rates refresh hourly.",
    },
    {
      patterns: [/stattrak|souvenir/i],
      answer: "Filter **StatTrak™** and **Souvenir** items in the left filter panel.",
    },
    {
      patterns: [/what is skinapex|about skinapex|what.*site/i],
      answer:
        "**SkinApex** is a CS2 skins P2P marketplace with Steam login and timed seller delivery.",
    },
    {
      patterns: [/scam|fraud|trust|legit|secure/i],
      answer:
        "Sellers must deliver within **2 hours**. Disputes go through support. Login is via Steam OpenID only.",
    },
  ],
}

export function getChatContent(lang: Lang): ChatContent {
  if (lang === "tr") return TR
  return EN
}

let fallbackIdx = 0

export function getChatAnswer(text: string, content: ChatContent): string {
  const lower = text.toLowerCase().trim()
  for (const rule of content.rules) {
    if (rule.patterns.some((p) => p.test(lower))) return rule.answer
  }
  const resp = content.fallbacks[fallbackIdx % content.fallbacks.length]
  fallbackIdx++
  return resp
}