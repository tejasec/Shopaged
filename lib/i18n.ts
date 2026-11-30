export type UiLanguage = "en" | "hi" | "mr";

export interface UiDictionary {
  brandSub: string;
  skipToContent: string;
  navLabel: string;
  nav: {
    overview: string;
    inventory: string;
    triage: string;
    promo: string;
    reports: string;
    settings: string;
  };
  controls: {
    demo: string;
    myShop: string;
    demoBadge: string;
    liveBadge: string;
    demoShopLabel: string;
    resetDemo: string;
    startMyShop: string;
    importCsv: string;
    exportTriage: string;
    light: string;
    dark: string;
    switchToLight: string;
    switchToDark: string;
    langGroupLabel: string;
    modeGroupLabel: string;
    menuToggleLabel: string;
    moreActions: string;
  };
  hero: {
    headingLead: string;
    headingHighlight: string;
    headingTail: string;
    tagNoLogin: string;
    tagNoKey: string;
    tagReady: string;
  };
  sections: {
    briefEyebrow: string;
    briefTitle: string;
    snapshotTitle: string;
    snapshotSub: string;
    triageEyebrow: string;
    triageTitle: string;
    promoEyebrow: string;
    promoTitle: string;
    reportsEyebrow: string;
    reportsTitle: string;
    settingsEyebrow: string;
    settingsTitle: string;
  };
  kpis: {
    valueAtRisk: string;
    expiring: string;
    deadStock: string;
    restockNow: string;
  };
}

export const UI_DICTIONARIES: Record<UiLanguage, UiDictionary> = {
  en: {
    brandSub: "Inventory, made local.",
    skipToContent: "Skip to main content",
    navLabel: "Primary navigation",
    nav: {
      overview: "Overview",
      inventory: "Inventory",
      triage: "AI Triage",
      promo: "Promo Studio",
      reports: "Reports",
      settings: "Settings",
    },
    controls: {
      demo: "Demo",
      myShop: "My Shop",
      demoBadge: "Demo Data",
      liveBadge: "My Shop",
      demoShopLabel: "Demo shop",
      resetDemo: "Reset demo",
      startMyShop: "Use My Shop",
      importCsv: "Import CSV",
      exportTriage: "Export triage",
      light: "Light",
      dark: "Dark",
      switchToLight: "Switch to light theme",
      switchToDark: "Switch to dark theme",
      langGroupLabel: "Display language",
      modeGroupLabel: "Workspace mode",
      menuToggleLabel: "Toggle navigation menu",
      moreActions: "More actions",
    },
    hero: {
      headingLead: "Your shop, ",
      headingHighlight: "triaged",
      headingTail: " before lunch.",
      tagNoLogin: "No login",
      tagNoKey: "Works without an API key",
      tagReady: "WhatsApp + print-ready",
    },
    sections: {
      briefEyebrow: "Today's brief",
      briefTitle: "Today's short list",
      snapshotTitle: "Today's shelf snapshot",
      snapshotSub: "Rules run on your stock data — no model call needed.",
      triageEyebrow: "Action queue",
      triageTitle: "Today's triage",
      promoEyebrow: "Ready to share",
      promoTitle: "Promo studio",
      reportsEyebrow: "Analytics & ledger",
      reportsTitle: "Stock & risk reports",
      settingsEyebrow: "Store & thresholds",
      settingsTitle: "Shop settings",
    },
    kpis: {
      valueAtRisk: "Value at risk",
      expiring: "Expiring in 5 days",
      deadStock: "Dead stock",
      restockNow: "Restock now",
    },
  },
  hi: {
    brandSub: "स्थानीय दुकान, स्मार्ट स्टॉक।",
    skipToContent: "मुख्य सामग्री पर जाएं",
    navLabel: "मुख्य नेविगेशन",
    nav: {
      overview: "सारांश",
      inventory: "स्टॉक खाता",
      triage: "AI ट्रायज",
      promo: "प्रोमो स्टूडियो",
      reports: "रिपोर्ट्स",
      settings: "सेटिंग्स",
    },
    controls: {
      demo: "डेमो",
      myShop: "मेरी दुकान",
      demoBadge: "डेमो डेटा",
      liveBadge: "मेरी दुकान",
      demoShopLabel: "डेमो दुकान",
      resetDemo: "डेमो रीसेट",
      startMyShop: "मेरी दुकान खोलें",
      importCsv: "CSV जोड़ें",
      exportTriage: "रिपोर्ट डाउनलोड",
      light: "लाइट",
      dark: "डार्क",
      switchToLight: "Switch to light theme",
      switchToDark: "Switch to dark theme",
      langGroupLabel: "Display language",
      modeGroupLabel: "Workspace mode",
      menuToggleLabel: "Toggle navigation menu",
      moreActions: "More actions",
    },
    hero: {
      headingLead: "आपकी दुकान, ",
      headingHighlight: "तैयार",
      headingTail: " दोपहर से पहले।",
      tagNoLogin: "बिना लॉगिन",
      tagNoKey: "बिना API कुंजी के काम करे",
      tagReady: "WhatsApp + प्रिंट पोस्टर",
    },
    sections: {
      briefEyebrow: "आज का सारांश",
      briefTitle: "आज की ज़रूरी सूची",
      snapshotTitle: "आज के शेल्फ़ का हाल",
      snapshotSub: "नियम आपके स्टॉक पर तुरंत चलते हैं — बिना किसी मॉडल कॉल के।",
      triageEyebrow: "कार्रवाई सूची",
      triageTitle: "आज का ट्रायज",
      promoEyebrow: "भेजने के लिए तैयार",
      promoTitle: "प्रोमो स्टूडियो",
      reportsEyebrow: "विश्लेषण और खाता",
      reportsTitle: "स्टॉक और जोखिम रिपोर्ट",
      settingsEyebrow: "दुकान और नियम",
      settingsTitle: "दुकान की सेटिंग्स",
    },
    kpis: {
      valueAtRisk: "जोखिम में मूल्य",
      expiring: "5 दिन में एक्सपायरी",
      deadStock: "डेड स्टॉक",
      restockNow: "अभी रीस्टॉक करें",
    },
  },
  mr: {
    brandSub: "स्थानिक दुकान, स्मार्ट साठा.",
    skipToContent: "मुख्य मजकुराकडे जा",
    navLabel: "मुख्य नेव्हिगेशन",
    nav: {
      overview: "आढावा",
      inventory: "स्टॉक वही",
      triage: "AI ट्रायज",
      promo: "प्रोमो स्टुडिओ",
      reports: "अहवाल",
      settings: "सेटिंग्ज",
    },
    controls: {
      demo: "डेमो",
      myShop: "माझे दुकान",
      demoBadge: "डेमो डेटा",
      liveBadge: "माझे दुकान",
      demoShopLabel: "डेमो दुकान",
      resetDemo: "डेमो रीसेट",
      startMyShop: "माझे दुकान सुरू करा",
      importCsv: "CSV जोडा",
      exportTriage: "अहवाल डाउनलोड",
      light: "लाइट",
      dark: "डार्क",
      switchToLight: "Switch to light theme",
      switchToDark: "Switch to dark theme",
      langGroupLabel: "Display language",
      modeGroupLabel: "Workspace mode",
      menuToggleLabel: "Toggle navigation menu",
      moreActions: "More actions",
    },
    hero: {
      headingLead: "तुमचे दुकान, ",
      headingHighlight: "सज्ज",
      headingTail: " दुपारपूर्वी.",
      tagNoLogin: "लॉगिन नाही",
      tagNoKey: "API की शिवाय चालते",
      tagReady: "WhatsApp + प्रिंट पोस्टर",
    },
    sections: {
      briefEyebrow: "आजचा आढावा",
      briefTitle: "आजची प्राधान्य यादी",
      snapshotTitle: "आजच्या शेल्फची स्थिती",
      snapshotSub: "नियम तुमच्या साठ्यावर थेट चालतात — कोणत्याही मॉडेल कॉलशिवाय.",
      triageEyebrow: "कृती रांग",
      triageTitle: "आजचा ट्रायज",
      promoEyebrow: "शेअर करण्यासाठी सज्ज",
      promoTitle: "प्रोमो स्टुडिओ",
      reportsEyebrow: "विश्लेषण आणि वही",
      reportsTitle: "साठा आणि जोखीम अहवाल",
      settingsEyebrow: "दुकान आणि नियम",
      settingsTitle: "दुकान सेटिंग्ज",
    },
    kpis: {
      valueAtRisk: "धोक्यातील किंमत",
      expiring: "5 दिवसांत मुदत",
      deadStock: "डेड स्टॉक",
      restockNow: "तातडीने मागवा",
    },
  },
};

export function getDictionary(lang: UiLanguage): UiDictionary {
  return UI_DICTIONARIES[lang] ?? UI_DICTIONARIES.en;
}
