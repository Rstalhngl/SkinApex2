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

type Translate = (key: string) => string

const CHAT_RULE_DEFS: { patterns: RegExp[]; key: string }[] = [
  {
    patterns: [
      /^(merhaba|selam|hey|hi|hello|hallo|bonjour|hola|olá|cześć|witaj|привет|здравствуй|你好|您好)[\s!?.]*$/i,
    ],
    key: "chat.ans.greeting",
  },
  {
    patterns: [
      /teşekkür|sağol|thanks|thank you|danke|merci|gracias|obrigado|dziękuj|спасибо|谢谢/i,
    ],
    key: "chat.ans.thanks",
  },
  {
    patterns: [/favori|wishlist|beğen|favorite|wunschliste|избранн|ulubion|favorit|收藏/i],
    key: "chat.ans.wishlist",
  },
  {
    patterns: [/dil|language|sprache|язык|język|idioma|langue|语言|locale/i],
    key: "chat.ans.language",
  },
  {
    patterns: [/tema|theme|dark|light|modo|mode|主题|motyw/i],
    key: "chat.ans.theme",
  },
  {
    patterns: [/sepet|cart|warenkorb|корзин|koszyk|carrinho|carrito|panier|购物车/i],
    key: "chat.ans.cart",
  },
  {
    patterns: [/satın|buy|purchase|kaufen|купить|kupić|comprar|acheter|购买|how.*buy/i],
    key: "chat.ans.buy",
  },
  {
    patterns: [/teklif|offer|angebot|оффер|ofert|oferta|offre|出价|bid/i],
    key: "chat.ans.offer",
  },
  {
    patterns: [/tekliflerim|my offers|meine angebote|мои оффер|minhas ofertas|mis ofertas|mes offres|我的出价/i],
    key: "chat.ans.myOffers",
  },
  {
    patterns: [/sipari[sş]|order|bestellung|заказ|zamówien|pedido|commande|订单/i],
    key: "chat.ans.orders",
  },
  {
    patterns: [/escrow|emanet|delivery|teslimat|lieferung|доставк|dostaw|entrega|livraison|交付/i],
    key: "chat.ans.escrow",
  },
  {
    patterns: [/bakiye.*yükle|deposit|einzahl|депозит|wpłat|depósito|dépôt|充值/i],
    key: "chat.ans.deposit",
  },
  {
    patterns: [/para.*çek|withdraw|abheb|вывод|wypłat|levantar|retirer|提款/i],
    key: "chat.ans.withdraw",
  },
  {
    patterns: [/ilan|sell|list|verkauf|продать|sprzeda|vender|vendre|出售|listing/i],
    key: "chat.ans.sell",
  },
  {
    patterns: [/trade.*url|takas.*url|trade link/i],
    key: "chat.ans.tradeUrl",
  },
  {
    patterns: [/giri[sş]|login|log in|sign in|anmelden|войти|zaloguj|entrar|connexion|登录|steam/i],
    key: "chat.ans.login",
  },
  {
    patterns: [/envanter|inventory|inventar|инвентар|ekwipunek|inventário|inventario|inventaire|库存/i],
    key: "chat.ans.inventory",
  },
  {
    patterns: [/filtre|filter|sort|search|arama|фильтр|filtr|filtro|filtre|筛选/i],
    key: "chat.ans.filter",
  },
  {
    patterns: [/float|aşınma|wear|exterior|fn|mw|ft|ww|bs|磨损/i],
    key: "chat.ans.float",
  },
  {
    patterns: [/fiyat|price|preis|цена|cena|precio|prix|价格|pricing/i],
    key: "chat.ans.price",
  },
  {
    patterns: [/bildirim|notif|bell|уведомлен|powiadom|notifica|通知|alert/i],
    key: "chat.ans.notifications",
  },
  {
    patterns: [/destek|support|help|yardım|hilfe|помощь|pomoc|ajuda|ayuda|aide|帮助|contact/i],
    key: "chat.ans.support",
  },
  {
    patterns: [/çerez|cookie|privacy|kvkk|gizlilik|datenschutz|конфиден|prywatno|privacidad|confidentialité|隐私/i],
    key: "chat.ans.privacy",
  },
  {
    patterns: [/kur|currency|exchange|lira|try|tl|dolar|货币|waluta|moeda|moneda|devise/i],
    key: "chat.ans.currency",
  },
  {
    patterns: [/stattrak|souvenir|hatıra/i],
    key: "chat.ans.stattrak",
  },
  {
    patterns: [/skinapex.*ne|what is|about|nedir|hakkında|was ist|что такое|o que é|qué es|qu'est-ce|什么是/i],
    key: "chat.ans.about",
  },
  {
    patterns: [/güvenli|scam|fraud|trust|legit|secure|безопас|oszustwo|segur|sûr|安全/i],
    key: "chat.ans.trust",
  },
]

export function buildChatContent(t: Translate): ChatContent {
  return {
    welcome: t("chat.welcome"),
    suggestions: [
      t("chat.suggest.1"),
      t("chat.suggest.2"),
      t("chat.suggest.3"),
      t("chat.suggest.4"),
    ],
    ui: {
      title: t("chat.ui.title"),
      online: t("chat.ui.online"),
      placeholder: t("chat.ui.placeholder"),
      ariaLabel: t("chat.ui.aria"),
    },
    fallbacks: [t("chat.fallback.1"), t("chat.fallback.2"), t("chat.fallback.3")],
    rules: CHAT_RULE_DEFS.map((def) => ({
      patterns: def.patterns,
      answer: t(def.key),
    })),
  }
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