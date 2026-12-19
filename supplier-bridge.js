/* Nordic supplier bridge: CJ / Printify / Gelato / Printful catalogs load in parallel and are shown together as one
   storefront grid ("Alle produkter"). Each source is rendered as soon as it arrives; supplier data stays internal. */
(function () {
  "use strict";

  const ENDPOINTS = {
    cj: "/api/cj-products",
    printify: "/api/printify-products",
    gelato: "/api/gelato-products",
    printful: "/api/printful-products"
  };
  /** CJ search keywords → Printify/Gelato/Printful sector keys */
  const POD_QUERY_ALIAS = {
    "phone accessories": "electronics",
    "mobile accessories": "electronics",
    "computer accessories": "electronics",
    "smart home": "electronics",
    "wearable technology": "electronics",
    "wearables": "electronics",
    "educational toys": "toys",
    "montessori toys": "toys",
    "stem toys": "toys",
    "baby toys": "toys",
    "hair care": "beauty",
    "skincare": "beauty",
    "perfume": "beauty",
    "facial": "beauty",
    "cosmetic": "beauty"
  };
  function podQuery(q) {
    const key = String(q || "").toLowerCase();
    return POD_QUERY_ALIAS[key] || key;
  }
  /* Absolute paths so /pe/ (and other subfolders) resolve the same public catalog files. */
  const LOCAL_FILES = {
    cj: "/catalog/selected-products.json",
    printify: "/catalog/printify-selected.json",
    printifyFallback: "/catalog/printify-products.json",
    gelato: "/catalog/gelato-products.json",
    printful: "/catalog/printful-products.json"
  };
  const ID_BASE = { cj: 10001, printify: 20001, gelato: 30001, printful: 40001 };
  /** Customer-facing text never includes a sourcing brand. */
  function stripSupplierWords(value) {
    return String(value || "").replace(/\b(cj(?:\s*dropshipping)?|printify|gelato|printful|dropi)\b/gi, " ").replace(/\s{2,}/g, " ").trim();
  }
  const LABELS = { cj: "CJ", printify: "Printify", gelato: "Gelato", printful: "Printful" };
  /** A slow supplier endpoint never blocks the grid: after this many ms its local fallback is used instead. */
  const SOURCE_TIMEOUT_MS = 8000;
  /** Gelato (live prices from the Gelato API) loads in the background and may take longer; it never delays readiness. */
  const BACKGROUND_TIMEOUT_MS = 30000;
  const BACKGROUND_SOURCES = ["gelato"];
  /* Owner decision 2026-10-17: only the store's real CJ products are shown; Printify/Gelato/Printful (POD merch) are off. */
  /* 2026-12-08: Willy approved publishing Motrull's 16 EU-printed Printify products with the store's own design, INCLUDING the mugs. Printify is on, but only for the ids in PRINTIFY_ALLOW. */
  const SOURCE_ORDER = ["cj", "printify"];
  /* Explicit allow-list (08.12): EU print location only (Germany / Czech Republic). Any other Printify item (e.g. unpriced rows) stays invisible. */
  const PRINTIFY_ALLOW = new Set(["pfy-suv-motrull-alpaca-alce-1016", "pfy-suv-motrull-alpaca-alce-145-s", "pfy-suv-motrull-alpaca-alce-145-m", "pfy-suv-motrull-alpaca-alce-145-l", "pfy-suv-motrull-alpaca-alce-145-xl", "pfy-suv-motrull-alpaca-alce-441", "pfy-suv-motrull-alpaca-alce-442", "pfy-suv-motrull-alpaca-alce-443", "pfy-suv-motrull-alpaca-alce-475", "pfy-suv-motrull-alpaca-alce-476", "pfy-suv-motrull-alpaca-alce-731", "pfy-suv-motrull-alpaca-alce-77-s", "pfy-suv-motrull-alpaca-alce-77-m", "pfy-suv-motrull-alpaca-alce-77-l", "pfy-suv-motrull-alpaca-alce-77-xl", "pfy-suv-motrull-banderas-escandinavas-1016", "pfy-suv-motrull-banderas-escandinavas-145-s", "pfy-suv-motrull-banderas-escandinavas-145-m", "pfy-suv-motrull-banderas-escandinavas-145-l", "pfy-suv-motrull-banderas-escandinavas-145-xl", "pfy-suv-motrull-banderas-escandinavas-441", "pfy-suv-motrull-banderas-escandinavas-442", "pfy-suv-motrull-banderas-escandinavas-443", "pfy-suv-motrull-banderas-escandinavas-475", "pfy-suv-motrull-banderas-escandinavas-476", "pfy-suv-motrull-banderas-escandinavas-731", "pfy-suv-motrull-banderas-escandinavas-77-s", "pfy-suv-motrull-banderas-escandinavas-77-m", "pfy-suv-motrull-banderas-escandinavas-77-l", "pfy-suv-motrull-banderas-escandinavas-77-xl", "pfy-suv-motrull-navidad-1016", "pfy-suv-motrull-navidad-145-s", "pfy-suv-motrull-navidad-145-m", "pfy-suv-motrull-navidad-145-l", "pfy-suv-motrull-navidad-145-xl", "pfy-suv-motrull-navidad-441", "pfy-suv-motrull-navidad-442", "pfy-suv-motrull-navidad-443", "pfy-suv-motrull-navidad-475", "pfy-suv-motrull-navidad-476", "pfy-suv-motrull-navidad-731", "pfy-suv-motrull-navidad-77-s", "pfy-suv-motrull-navidad-77-m", "pfy-suv-motrull-navidad-77-l", "pfy-suv-motrull-navidad-77-xl", "pfy-suv-motrull-troll-1016", "pfy-suv-motrull-troll-145-s", "pfy-suv-motrull-troll-145-m", "pfy-suv-motrull-troll-145-l", "pfy-suv-motrull-troll-145-xl", "pfy-suv-motrull-troll-441", "pfy-suv-motrull-troll-442", "pfy-suv-motrull-troll-443", "pfy-suv-motrull-troll-475", "pfy-suv-motrull-troll-476", "pfy-suv-motrull-troll-731", "pfy-suv-motrull-troll-77-s", "pfy-suv-motrull-troll-77-m", "pfy-suv-motrull-troll-77-l", "pfy-suv-motrull-troll-77-xl", "pfy-suv-motrull-vicuna-reno-1016", "pfy-suv-motrull-vicuna-reno-145-s", "pfy-suv-motrull-vicuna-reno-145-m", "pfy-suv-motrull-vicuna-reno-145-l", "pfy-suv-motrull-vicuna-reno-145-xl", "pfy-suv-motrull-vicuna-reno-441", "pfy-suv-motrull-vicuna-reno-442", "pfy-suv-motrull-vicuna-reno-443", "pfy-suv-motrull-vicuna-reno-475", "pfy-suv-motrull-vicuna-reno-476", "pfy-suv-motrull-vicuna-reno-731", "pfy-suv-motrull-vicuna-reno-77-s", "pfy-suv-motrull-vicuna-reno-77-m", "pfy-suv-motrull-vicuna-reno-77-l", "pfy-suv-motrull-vicuna-reno-77-xl", "pfy-auto-mug-std", "pfy-auto-mug-eu", "pfy-auto-tote", "pfy-auto-poster-art", "pfy-auto-poster-type", "pfy-auto-journal", "pfy-auto-sticker", "pfy-auto-mousepad", "pfy-auto-tee-black-s", "pfy-auto-tee-black-m", "pfy-auto-tee-black-l", "pfy-auto-tee-black-xl", "pfy-auto-hoodie-black-s", "pfy-auto-hoodie-black-m", "pfy-auto-hoodie-black-l", "pfy-auto-hoodie-black-xl", "pfy-sg-motrull-nt00-145-s", "pfy-sg-motrull-nt00-145-m", "pfy-sg-motrull-nt00-145-l", "pfy-sg-motrull-nt00-145-xl", "pfy-sg-motrull-nt01-145-s", "pfy-sg-motrull-nt01-145-m", "pfy-sg-motrull-nt01-145-l", "pfy-sg-motrull-nt01-145-xl", "pfy-sg-motrull-nt02-145-s", "pfy-sg-motrull-nt02-145-m", "pfy-sg-motrull-nt02-145-l", "pfy-sg-motrull-nt02-145-xl", "pfy-sg-motrull-nt03-145-s", "pfy-sg-motrull-nt03-145-m", "pfy-sg-motrull-nt03-145-l", "pfy-sg-motrull-nt03-145-xl", "pfy-sg-motrull-nt04-145-s", "pfy-sg-motrull-nt04-145-m", "pfy-sg-motrull-nt04-145-l", "pfy-sg-motrull-nt04-145-xl", "pfy-sg-motrull-nt05-145-s", "pfy-sg-motrull-nt05-145-m", "pfy-sg-motrull-nt05-145-l", "pfy-sg-motrull-nt05-145-xl", "pfy-sg-motrull-nt06-145-s", "pfy-sg-motrull-nt06-145-m", "pfy-sg-motrull-nt06-145-l", "pfy-sg-motrull-nt06-145-xl", "pfy-sg-motrull-nt07-145-s", "pfy-sg-motrull-nt07-145-m", "pfy-sg-motrull-nt07-145-l", "pfy-sg-motrull-nt07-145-xl", "pfy-sg-motrull-nt08-145-s", "pfy-sg-motrull-nt08-145-m", "pfy-sg-motrull-nt08-145-l", "pfy-sg-motrull-nt08-145-xl", "pfy-sg-motrull-nt09-145-s", "pfy-sg-motrull-nt09-145-m", "pfy-sg-motrull-nt09-145-l", "pfy-sg-motrull-nt09-145-xl", "pfy-sg-motrull-nt10-145-s", "pfy-sg-motrull-nt10-145-m", "pfy-sg-motrull-nt10-145-l", "pfy-sg-motrull-nt10-145-xl", "pfy-sg-motrull-nt11-145-s", "pfy-sg-motrull-nt11-145-m", "pfy-sg-motrull-nt11-145-l", "pfy-sg-motrull-nt11-145-xl", "pfy-sg-motrull-nt12-145-s", "pfy-sg-motrull-nt12-145-m", "pfy-sg-motrull-nt12-145-l", "pfy-sg-motrull-nt12-145-xl", "pfy-sg-motrull-nt13-145-s", "pfy-sg-motrull-nt13-145-m", "pfy-sg-motrull-nt13-145-l", "pfy-sg-motrull-nt13-145-xl", "pfy-sg-motrull-nt14-145-s", "pfy-sg-motrull-nt14-145-m", "pfy-sg-motrull-nt14-145-l", "pfy-sg-motrull-nt14-145-xl", "pfy-sg-motrull-nt15-145-s", "pfy-sg-motrull-nt15-145-m", "pfy-sg-motrull-nt15-145-l", "pfy-sg-motrull-nt15-145-xl", "pfy-sg-motrull-nt16-145-s", "pfy-sg-motrull-nt16-145-m", "pfy-sg-motrull-nt16-145-l", "pfy-sg-motrull-nt16-145-xl", "pfy-sg-motrull-nt17-145-s", "pfy-sg-motrull-nt17-145-m", "pfy-sg-motrull-nt17-145-l", "pfy-sg-motrull-nt17-145-xl", "pfy-sg-motrull-nt18-145-s", "pfy-sg-motrull-nt18-145-m", "pfy-sg-motrull-nt18-145-l", "pfy-sg-motrull-nt18-145-xl", "pfy-sg-motrull-nt19-145-s", "pfy-sg-motrull-nt19-145-m", "pfy-sg-motrull-nt19-145-l", "pfy-sg-motrull-nt19-145-xl", "pfy-sg-motrull-nt20-145-s", "pfy-sg-motrull-nt20-145-m", "pfy-sg-motrull-nt20-145-l", "pfy-sg-motrull-nt20-145-xl", "pfy-sg-motrull-nt21-145-s", "pfy-sg-motrull-nt21-145-m", "pfy-sg-motrull-nt21-145-l", "pfy-sg-motrull-nt21-145-xl", "pfy-sg-motrull-nt22-145-s", "pfy-sg-motrull-nt22-145-m", "pfy-sg-motrull-nt22-145-l", "pfy-sg-motrull-nt22-145-xl", "pfy-sg-motrull-nt23-145-s", "pfy-sg-motrull-nt23-145-m", "pfy-sg-motrull-nt23-145-l", "pfy-sg-motrull-nt23-145-xl", "pfy-sg-motrull-nt24-145-s", "pfy-sg-motrull-nt24-145-m", "pfy-sg-motrull-nt24-145-l", "pfy-sg-motrull-nt24-145-xl", "pfy-sg-motrull-nt25-145-s", "pfy-sg-motrull-nt25-145-m", "pfy-sg-motrull-nt25-145-l", "pfy-sg-motrull-nt25-145-xl", "pfy-sg-motrull-nt26-145-s", "pfy-sg-motrull-nt26-145-m", "pfy-sg-motrull-nt26-145-l", "pfy-sg-motrull-nt26-145-xl", "pfy-sg-motrull-nt27-145-s", "pfy-sg-motrull-nt27-145-m", "pfy-sg-motrull-nt27-145-l", "pfy-sg-motrull-nt27-145-xl", "pfy-sg-motrull-nt28-145-s", "pfy-sg-motrull-nt28-145-m", "pfy-sg-motrull-nt28-145-l", "pfy-sg-motrull-nt28-145-xl", "pfy-sg-motrull-nt29-145-s", "pfy-sg-motrull-nt29-145-m", "pfy-sg-motrull-nt29-145-l", "pfy-sg-motrull-nt29-145-xl", "pfy-sg-motrull-nt30-145-s", "pfy-sg-motrull-nt30-145-m", "pfy-sg-motrull-nt30-145-l", "pfy-sg-motrull-nt30-145-xl", "pfy-sg-motrull-nt31-145-s", "pfy-sg-motrull-nt31-145-m", "pfy-sg-motrull-nt31-145-l", "pfy-sg-motrull-nt31-145-xl", "pfy-sg-motrull-nt32-145-s", "pfy-sg-motrull-nt32-145-m", "pfy-sg-motrull-nt32-145-l", "pfy-sg-motrull-nt32-145-xl", "pfy-sg-motrull-nt33-145-s", "pfy-sg-motrull-nt33-145-m", "pfy-sg-motrull-nt33-145-l", "pfy-sg-motrull-nt33-145-xl", "pfy-sg-motrull-nt34-145-s", "pfy-sg-motrull-nt34-145-m", "pfy-sg-motrull-nt34-145-l", "pfy-sg-motrull-nt34-145-xl", "pfy-sg-motrull-nt35-145-s", "pfy-sg-motrull-nt35-145-m", "pfy-sg-motrull-nt35-145-l", "pfy-sg-motrull-nt35-145-xl", "pfy-sg-motrull-nt36-145-s", "pfy-sg-motrull-nt36-145-m", "pfy-sg-motrull-nt36-145-l", "pfy-sg-motrull-nt36-145-xl", "pfy-sg-motrull-nt37-145-s", "pfy-sg-motrull-nt37-145-m", "pfy-sg-motrull-nt37-145-l", "pfy-sg-motrull-nt37-145-xl", "pfy-sg-motrull-nt38-145-s", "pfy-sg-motrull-nt38-145-m", "pfy-sg-motrull-nt38-145-l", "pfy-sg-motrull-nt38-145-xl", "pfy-sg-motrull-nt39-145-s", "pfy-sg-motrull-nt39-145-m", "pfy-sg-motrull-nt39-145-l", "pfy-sg-motrull-nt39-145-xl", "pfy-sg-motrull-nt40-145-s", "pfy-sg-motrull-nt40-145-m", "pfy-sg-motrull-nt40-145-l", "pfy-sg-motrull-nt40-145-xl", "pfy-sg-motrull-nt41-145-s", "pfy-sg-motrull-nt41-145-m", "pfy-sg-motrull-nt41-145-l", "pfy-sg-motrull-nt41-145-xl", "pfy-sg-motrull-nt42-145-s", "pfy-sg-motrull-nt42-145-m", "pfy-sg-motrull-nt42-145-l", "pfy-sg-motrull-nt42-145-xl", "pfy-sg-motrull-nt43-145-s", "pfy-sg-motrull-nt43-145-m", "pfy-sg-motrull-nt43-145-l", "pfy-sg-motrull-nt43-145-xl", "pfy-sg-motrull-nt44-145-s", "pfy-sg-motrull-nt44-145-m", "pfy-sg-motrull-nt44-145-l", "pfy-sg-motrull-nt44-145-xl", "pfy-sg-motrull-nt45-145-s", "pfy-sg-motrull-nt45-145-m", "pfy-sg-motrull-nt45-145-l", "pfy-sg-motrull-nt45-145-xl", "pfy-sg-motrull-nt46-145-s", "pfy-sg-motrull-nt46-145-m", "pfy-sg-motrull-nt46-145-l", "pfy-sg-motrull-nt46-145-xl", "pfy-sg-motrull-nt47-145-s", "pfy-sg-motrull-nt47-145-m", "pfy-sg-motrull-nt47-145-l", "pfy-sg-motrull-nt47-145-xl", "pfy-sg-motrull-nt48-145-s", "pfy-sg-motrull-nt48-145-m", "pfy-sg-motrull-nt48-145-l", "pfy-sg-motrull-nt48-145-xl", "pfy-sg-motrull-nt49-145-s", "pfy-sg-motrull-nt49-145-m", "pfy-sg-motrull-nt49-145-l", "pfy-sg-motrull-nt49-145-xl", "pfy-sg-motrull-nt50-145-s", "pfy-sg-motrull-nt50-145-m", "pfy-sg-motrull-nt50-145-l", "pfy-sg-motrull-nt50-145-xl", "pfy-sg-motrull-nt51-145-s", "pfy-sg-motrull-nt51-145-m", "pfy-sg-motrull-nt51-145-l", "pfy-sg-motrull-nt51-145-xl", "pfy-sg-motrull-nt52-145-s", "pfy-sg-motrull-nt52-145-m", "pfy-sg-motrull-nt52-145-l", "pfy-sg-motrull-nt52-145-xl", "pfy-sg-motrull-nt53-145-s", "pfy-sg-motrull-nt53-145-m", "pfy-sg-motrull-nt53-145-l", "pfy-sg-motrull-nt53-145-xl", "pfy-sg-motrull-nt54-145-s", "pfy-sg-motrull-nt54-145-m", "pfy-sg-motrull-nt54-145-l", "pfy-sg-motrull-nt54-145-xl", "pfy-sg-motrull-nt55-145-s", "pfy-sg-motrull-nt55-145-m", "pfy-sg-motrull-nt55-145-l", "pfy-sg-motrull-nt55-145-xl", "pfy-sg-motrull-nt56-145-s", "pfy-sg-motrull-nt56-145-m", "pfy-sg-motrull-nt56-145-l", "pfy-sg-motrull-nt56-145-xl", "pfy-sg-motrull-nt57-145-s", "pfy-sg-motrull-nt57-145-m", "pfy-sg-motrull-nt57-145-l", "pfy-sg-motrull-nt57-145-xl", "pfy-sg-motrull-nt58-145-s", "pfy-sg-motrull-nt58-145-m", "pfy-sg-motrull-nt58-145-l", "pfy-sg-motrull-nt58-145-xl", "pfy-sg-motrull-nt59-145-s", "pfy-sg-motrull-nt59-145-m", "pfy-sg-motrull-nt59-145-l", "pfy-sg-motrull-nt59-145-xl", "pfy-sg-motrull-nt60-145-s", "pfy-sg-motrull-nt60-145-m", "pfy-sg-motrull-nt60-145-l", "pfy-sg-motrull-nt60-145-xl", "pfy-sg-motrull-nt61-145-s", "pfy-sg-motrull-nt61-145-m", "pfy-sg-motrull-nt61-145-l", "pfy-sg-motrull-nt61-145-xl", "pfy-sg-motrull-nt62-145-s", "pfy-sg-motrull-nt62-145-m", "pfy-sg-motrull-nt62-145-l", "pfy-sg-motrull-nt62-145-xl", "pfy-sg-motrull-nt63-145-s", "pfy-sg-motrull-nt63-145-m", "pfy-sg-motrull-nt63-145-l", "pfy-sg-motrull-nt63-145-xl", "pfy-sg-motrull-nt64-145-s", "pfy-sg-motrull-nt64-145-m", "pfy-sg-motrull-nt64-145-l", "pfy-sg-motrull-nt64-145-xl", "pfy-sg-motrull-nt65-145-s", "pfy-sg-motrull-nt65-145-m", "pfy-sg-motrull-nt65-145-l", "pfy-sg-motrull-nt65-145-xl", "pfy-sg-motrull-nt66-145-s", "pfy-sg-motrull-nt66-145-m", "pfy-sg-motrull-nt66-145-l", "pfy-sg-motrull-nt66-145-xl", "pfy-sg-motrull-nt67-145-s", "pfy-sg-motrull-nt67-145-m", "pfy-sg-motrull-nt67-145-l", "pfy-sg-motrull-nt67-145-xl", "pfy-sg-motrull-nt68-145-s", "pfy-sg-motrull-nt68-145-m", "pfy-sg-motrull-nt68-145-l", "pfy-sg-motrull-nt68-145-xl", "pfy-sg-motrull-nt69-145-s", "pfy-sg-motrull-nt69-145-m", "pfy-sg-motrull-nt69-145-l", "pfy-sg-motrull-nt69-145-xl", "pfy-sg-motrull-nt70-145-s", "pfy-sg-motrull-nt70-145-m", "pfy-sg-motrull-nt70-145-l", "pfy-sg-motrull-nt70-145-xl", "pfy-sg-motrull-nt71-145-s", "pfy-sg-motrull-nt71-145-m", "pfy-sg-motrull-nt71-145-l", "pfy-sg-motrull-nt71-145-xl", "pfy-sg-motrull-nt72-145-s", "pfy-sg-motrull-nt72-145-m", "pfy-sg-motrull-nt72-145-l", "pfy-sg-motrull-nt72-145-xl", "pfy-sg-motrull-nt73-145-s", "pfy-sg-motrull-nt73-145-m", "pfy-sg-motrull-nt73-145-l", "pfy-sg-motrull-nt73-145-xl", "pfy-sg-motrull-nt74-145-s", "pfy-sg-motrull-nt74-145-m", "pfy-sg-motrull-nt74-145-l", "pfy-sg-motrull-nt74-145-xl", "pfy-sg-motrull-nt75-145-s", "pfy-sg-motrull-nt75-145-m", "pfy-sg-motrull-nt75-145-l", "pfy-sg-motrull-nt75-145-xl"]);
  const PRINTIFY_EU_ORIGINS = new Set(["Germany", "Czech Republic"]);
  function printifyAllowed(item) { return Boolean(item) && PRINTIFY_ALLOW.has(String(item.id)) && PRINTIFY_EU_ORIGINS.has(String(item.origin || "")); }
  /** Customer-facing (Norwegian) names for supplier category values. Per-store overrides: config.catMap. */
  const CAT_NB = {
    "apparel": "Klær",
    "kids apparel": "Barneklær",
    "baby apparel": "Babyklær",
    "mugs": "Krus",
    "krus": "Krus",
    "posters": "Plakater",
    "plakater": "Plakater",
    "canvas": "Lerretsbilder",
    "bags": "Vesker",
    "vesker": "Vesker",
    "tote-bags": "Handlenett",
    "stationery": "Papirvarer",
    "papirvarer": "Papirvarer",
    "accessories": "Tilbehør",
    "tilbehør": "Tilbehør",
    "home": "Hjem",
    "phone-cases": "Mobildeksler",
    "auto & mobility": "Bilutstyr",
    "car accessories": "Bilutstyr",
    "bilutstyr": "Bilutstyr",
    "klær": "Klær"
  };
  const BRAND_COLORS = {
    cj: "#0f766e",
    printify: "#7c3aed",
    gelato: "#ea580c",
    printful: "#2563eb"
  };
  /** English → Norwegian title cleanup for leftover EN product titles on /. */
  const NAME_NB_RULES = [
    [/organic cotton tote/i, "Handlenett i økologisk bomull"],
    [/wheel logo mug/i, "Krus med hjul-logo"],
    [/wheel pattern mug/i, "Krus med hjulmønster"],
    [/wheel art poster/i, "Hjulkunst-plakat"],
    [/dot-?grid notebook/i, "Prikkgrid-notatbok"],
    [/vinyl sticker/i, "Vinylklistremerke"],
    [/mouse pad/i, "Musematte"],
    [/hoodie/i, "Hettegenser"],
    [/\btee\b|t-?shirt/i, "T-skjorte"],
    [/poster/i, "Plakat"],
    [/\bmug\b/i, "Krus"],
    [/car phone holder|phone holder.*car|air outlet phone/i, "Mobilholder til bil"],
    [/inflatable.*(mattress|bed)|car mattress/i, "Oppblåsbar bilmadrass"],
    [/armrest/i, "Armlenepute til bil"],
    [/sun visor/i, "Solskjermtilbehør"],
    [/air (outlet|vent).*(perfume|fragrance|aroma)|aromatherapy|car fragrance|perfume.*car/i, "Bilduft"],
    [/seat (gap|crevice)|gap filler/i, "Spaltefyller til bilsete"],
    [/microfiber/i, "Mikrofiberhåndkle til bil"],
    [/neck pillow/i, "Nakkepute til bil"],
    [/car accessories|auto & mobility/i, "Biltilbehør"]
  ];
  function toNorwegianName(raw, fallbackCat) {
    const name = String(raw || "").trim();
    if (!name) return fallbackCat || "Produkt";
    if (/[æøåÆØÅ]/.test(name) || /^(Motrull|Mobilholder|Spaltefyller|Mikrofiber|Frontrute|Setetrekk|Børste|Oppblåsbar|Bilduft|Armlene|Solskjerm|Interiør|Duftklips|Oljeelement|LED-|Hundepynt|Smart |Rød |C-formet|Lærbeskyttet|Sikkerhet|Metallpynt|Grise|Retro |Helikopter|Brille|Søt |Dekor|Fjær|Aroma)/i.test(name)) {
      return name.replace(/\b(CJ|Printify|Printful|Gelato|Dropshipping)\b/gi, "").replace(/\s{2,}/g, " ").trim() || fallbackCat || "Produkt";
    }
    for (const [rx, nb] of NAME_NB_RULES) {
      if (rx.test(name)) {
        const brand = /\bMotrull\b/i.test(name) ? "Motrull " : "";
        return (brand + nb).trim();
      }
    }
    return name.replace(/\b(CJ|Printify|Printful|Gelato|Dropshipping)\b/gi, "").replace(/\s{2,}/g, " ").trim() || fallbackCat || "Produkt";
  }

  window.nordicCatalogs = { cj: [], printify: [], gelato: [], printful: [] };
  window.nordicActiveSupplier = "cj";

  /* Prices come only from the server: catalog APIs and the public /catalog fallback JSON carry the final NOK price
     (`priceNok`, rule in functions/_shared/pricing.ts) and never the supplier cost. Items without a price are hidden. */
  /** `base` stays EUR-denominated (pages show base x market rate); NOK 11.7 per EUR, same as markets.NO.rate. */
  const NOK_PER_EUR = 11.7;

  function priceNok(item) {
    const nok = Number(item && item.priceNok);
    return Number.isFinite(nok) && nok > 0 ? nok : 0;
  }

  /* Supplier/catalog status is internal: kept on <html data-catalog-status> for debugging, never shown to customers. */
  function setStatus(text, online) {
    document.documentElement.setAttribute("data-catalog-status", (online ? "online: " : "offline: ") + text);
  }

  function curated(item, index, category, provider) {
    const nok = priceNok(item);
    const baseId = ID_BASE[provider] || 90001;
    const rawId = item.id != null ? String(item.id) : "";
    /* UI ids must be exact numbers. Long supplier ids (19-digit CJ pids) are never rounded:
       the UI uses their last 15 digits and the full id stays a string in externalId / cjPid. */
    const tail = /^\d+$/.test(rawId) ? (Number.isSafeInteger(Number(rawId)) ? Number(rawId) : Number(rawId.slice(-15))) : 0;
    const numericId = tail > 0 ? tail : null;
    const listedNum = Number(item.listedNum) || 0;
    const compareNok = Number(item.compareAtNok || item.compareAt || 0);
    const compareAt = compareNok > nok ? (compareNok / NOK_PER_EUR) : 0;
    const discountPercent = compareAt > 0 ? Math.round((1 - (nok / NOK_PER_EUR) / compareAt) * 100) : (Number(item.discountPercent) || 0);
    const catSeed = item.category || item.cat || category;
    /* Norwegian storefront titles; /pe/ overwrites with nameEs in loadCjSelected / localizePod. */
    const displayName = toNorwegianName(item.name || item.nameEn || "", catSeed);
    const out = {
      id: numericId != null ? numericId : baseId + index,
      externalId: String(item.id || item.gelatoProductUid || item.printfulProductId || item.printifyProductId || ""),
      name: displayName,
      cat: catSeed,
      base: nok > 0 ? nok / NOK_PER_EUR : 0,
      priceNok: nok,
      listedNum: listedNum,
      isNew: item.isNew === true || (listedNum > 0 && listedNum < 60) || (listedNum === 0 && item.isNew !== false && index < 3),
      compareAt: compareAt,
      discountPercent: discountPercent >= 5 && discountPercent <= 70 ? discountPercent : 0,
      v: "v" + ((index % 4) + 1),
      tag: stripSupplierWords(item.category || item.cat || category) || category,
      brand: item.brand || LABELS[provider] || provider,
      image: item.image || "",
      sku: item.sku || "",
      supplier: item.supplier || LABELS[provider] || provider,
      provider: provider,
      badgeColor: BRAND_COLORS[provider] || "#334155"
    };
    if (item.printifyProductId) out.printifyProductId = item.printifyProductId;
    if (item.printifyVariantId) out.printifyVariantId = item.printifyVariantId;
    if (item.printifyProductId && item.size) out.size = String(item.size); /* one card per garment: size is a choice */
    if (item.printfulProductId) out.printfulProductId = item.printfulProductId;
    if (item.gelatoProductUid) out.gelatoProductUid = item.gelatoProductUid;
    if (item.printfulSyncVariantId) out.printfulSyncVariantId = String(item.printfulSyncVariantId);
    if (item.printfulVariantId) out.printfulVariantId = String(item.printfulVariantId);
    if (item.printfulSource) out.printfulSource = String(item.printfulSource);
    if (provider === "cj" && rawId) out.cjPid = rawId;
    if (item.quote) out.quote = String(item.quote);
    if (item.description) out.description = String(item.description);
    return out;
  }

  async function loadJson(url) {
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) return [];
      const data = await response.json();
      if (Array.isArray(data)) return data;
      if (Array.isArray(data.products)) return data.products;
      return [];
    } catch (_) {
      return [];
    }
  }

  async function loadApiProducts(endpoint, ms) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), ms || SOURCE_TIMEOUT_MS);
    try {
      const response = await fetch(endpoint, { signal: timeout.signal, cache: "no-store" });
      if (!response.ok) return [];
      const payload = await response.json();
      if (Array.isArray(payload.products)) return payload.products;
      if (Array.isArray(payload)) return payload;
      return [];
    } catch (_) {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  /* Items whose name matches config.cjExclude are hidden unless CJ reports a CE certification (store setting). */
  function cjAllowed(config) {
    if (!config || !config.cjExclude) return () => true;
    const rx = new RegExp(config.cjExclude, "i");
    return item => !rx.test(String(item.name || item.nameEn || "")) || item.hasCECertification === true || item.hasCECertification === "true";
  }

  function storefrontRegion(config) {
    const fromCfg = String(config && config.region || "").toLowerCase();
    if (fromCfg === "pe" || fromCfg === "peru") return "pe";
    try {
      const path = (location.pathname || "").replace(/\/+$/, "") || "/";
      if (path === "/pe" || path.indexOf("/pe/") === 0) return "pe";
      if (document.body && document.body.getAttribute("data-store") === "pe") return "pe";
    } catch (_) {}
    return "no";
  }

  async function loadCjSelected(config) {
    const allowed = cjAllowed(config);
    const region = storefrontRegion(config);
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), SOURCE_TIMEOUT_MS);
    try {
      const url = ENDPOINTS.cj + "?q=" + encodeURIComponent(config.query || "") + "&region=" + encodeURIComponent(region);
      const response = await fetch(url, { signal: timeout.signal, cache: "no-store" });
      if (response.ok) {
        const payload = await response.json();
        if (Array.isArray(payload.products) && payload.products.length) {
          return payload.products
            .filter(allowed)
            .map((item, index) => {
              const row = curated({ ...item, brand: item.brand || "CJ Dropshipping", supplier: item.supplier || "CJ Dropshipping" }, index, config.category, "cj");
              if (region === "pe") {
                row.description = String(item.description || item.descEs || "");
                if (item.nameEs) row.name = String(item.nameEs);
              }
              return row;
            })
            .filter(item => item.base > 0)
            .slice(0, 1500); // curated set (150) + trend winners
        }
      }
    } catch (_) {
      /* fall through to local */
    } finally {
      clearTimeout(timer);
    }
    if (config.cjLocalFallback === false || region === "pe") return []; // /pe/ never falls back to English/Norwegian names
    const localItems = await loadJson(LOCAL_FILES.cj);
    return localItems.filter(allowed).map((item, index) => curated(item, index, config.category, "cj")).filter(item => item.base > 0).slice(0, 150);
  }

  function localizePod(item, index, category, provider, region) {
    const row = curated({ ...item, provider }, index, category, provider);
    if (!row) return null;
    if (region !== "pe") return row;
    const name = String(item.nameEs || "").trim();
    const desc = String(item.descEs || item.blurbEs || "").trim();
    if (!name || !desc) return null;
    row.name = name;
    row.description = desc;
    row.cat = String(item.categoryEs || item.category || category);
    row.tag = row.cat;
    row.brand = "Motrull";
    row.supplier = "Motrull";
    return row;
  }

  async function loadPodCatalog(provider, category, query, regionHint) {
    if (!SOURCE_ORDER.includes(provider)) return []; // POD sources disabled: no request, nothing rendered
    const region = storefrontRegion({ region: regionHint || "" });
    const q = encodeURIComponent(podQuery(query || ""));
    let apiItems = await loadApiProducts(ENDPOINTS[provider] + "?q=" + q + "&region=" + encodeURIComponent(region), BACKGROUND_SOURCES.includes(provider) ? BACKGROUND_TIMEOUT_MS : SOURCE_TIMEOUT_MS);
    if (provider === "printify") apiItems = apiItems.filter(printifyAllowed); // only the approved EU-printed products
    if (apiItems.length) {
      return apiItems.map((item, index) => localizePod(item, index, category, provider, region)).filter(item => item && item.base > 0).slice(0, 1200);
    }
    // Printify may still use curated selected JSON. Gelato/Printful NEVER use *-selected clones.
    if (provider === "printify") {
      const selected = (await loadJson(LOCAL_FILES.printify)).filter(printifyAllowed);
      if (selected.length) {
        return selected.map((item, index) => localizePod(item, index, category, provider, region)).filter(item => item && item.base > 0).slice(0, 1200);
      }
      if (region === "pe") return [];
      const fallback = (await loadJson(LOCAL_FILES.printifyFallback)).filter(printifyAllowed);
      return fallback.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
    }
    // Empty local fallback only (never gelato-selected / printful-selected)
    const localItems = await loadJson(LOCAL_FILES[provider]);
    return localItems.map((item, index) => curated(item, index, category, provider)).filter(item => item.base > 0).slice(0, 1200);
  }

  /* Cart rendering looks items up with list.find(), so find() on the storefront list also searches every
     supplier catalog (e.g. items restored from a saved cart that are de-duplicated out of the grid). */
  /* Size/colour lines chosen in variant-picker.js: never in the grid, but found by the cart. */
  function variantPool(mapper) {
    const extra = typeof window.nordicVariantItems === "function" ? window.nordicVariantItems() : [];
    return mapper ? extra.map(mapper) : extra;
  }

  function withCrossCatalogFind(list, mapper) {
    const all = Object.keys(window.nordicCatalogs || {}).flatMap(k => Array.isArray(window.nordicCatalogs[k]) ? window.nordicCatalogs[k] : []);
    const pool = mapper ? all.map(mapper) : all;
    Object.defineProperty(list, "find", {
      value: function (predicate, thisArg) { return Array.prototype.find.call(this, predicate, thisArg) || pool.find(predicate, thisArg) || variantPool(mapper).find(predicate, thisArg); },
      configurable: true, writable: true, enumerable: false
    });
    return list;
  }

  /* Printful/Gelato categories are product-type names ("All-Over Print Tote Bag"): group them by keyword. */
  const POD_CAT_RULES = [
    [/\b(mugs?|cups?|tumblers?|bottles?)\b/i, "Krus"],
    [/\b(posters?|prints?|canvas|framed|wall art)\b/i, "Plakater"],
    [/\b(totes?|bags?|backpacks?|fanny|pouch)\b/i, "Vesker"],
    [/\b(t-?shirts?|tees?|hoodies?|sweatshirts?|crewnecks?|shirts?|tank|leggings|joggers|shorts|dress|onesie|bodysuit|apparel|socks)\b/i, "Klær"],
    [/\b(phone|iphone|samsung|case)\b/i, "Mobildeksler"],
    [/\b(notebooks?|journals?|stickers?|cards?|stationery)\b/i, "Papirvarer"],
    [/\b(hats?|caps?|beanies?|bucket)\b/i, "Tilbehør"],
    [/\b(pillows?|blankets?|towels?|mats?|aprons?|candles?|ornaments?)\b/i, "Hjem"]
  ];
  function podCategory(item) {
    const text = String(item.cat || "") + " " + String(item.name || "");
    const hit = POD_CAT_RULES.find(rule => rule[0].test(text));
    return hit ? hit[1] : "Tilbehør";
  }

  function catLabel(item, provider, cfg) {
    const raw = String(item.cat || "").trim();
    const key = raw.toLowerCase();
    if (cfg.catMap && cfg.catMap[key]) return cfg.catMap[key];
    /* CJ "category" is only the store sector / search word (e.g. "beauty"): use the store's own category name. */
    if (provider === "cj" || !key || key === String(cfg.query || "").toLowerCase() || key === podQuery(cfg.query)) return cfg.category || raw;
    if (CAT_NB[key]) return CAT_NB[key];
    if (provider === "printful" || provider === "gelato") return podCategory(item);
    return raw;
  }

  /* Storefront rule (owner, 2026-10-02): every product that has an image is shown. */
  /* 2026-10-31 (sincert): only products with a confirmed certificate are shown. Restore with restaurar_por_sku.py. */
  const NORDIC_CERT_ONLY = true;
  const NORDIC_CERTIFIED = new Set(["pfy-suv-motrull-alpaca-alce-1016", "pfy-suv-motrull-alpaca-alce-145-s", "pfy-suv-motrull-alpaca-alce-145-m", "pfy-suv-motrull-alpaca-alce-145-l", "pfy-suv-motrull-alpaca-alce-145-xl", "pfy-suv-motrull-alpaca-alce-441", "pfy-suv-motrull-alpaca-alce-442", "pfy-suv-motrull-alpaca-alce-443", "pfy-suv-motrull-alpaca-alce-475", "pfy-suv-motrull-alpaca-alce-476", "pfy-suv-motrull-alpaca-alce-731", "pfy-suv-motrull-alpaca-alce-77-s", "pfy-suv-motrull-alpaca-alce-77-m", "pfy-suv-motrull-alpaca-alce-77-l", "pfy-suv-motrull-alpaca-alce-77-xl", "pfy-suv-motrull-banderas-escandinavas-1016", "pfy-suv-motrull-banderas-escandinavas-145-s", "pfy-suv-motrull-banderas-escandinavas-145-m", "pfy-suv-motrull-banderas-escandinavas-145-l", "pfy-suv-motrull-banderas-escandinavas-145-xl", "pfy-suv-motrull-banderas-escandinavas-441", "pfy-suv-motrull-banderas-escandinavas-442", "pfy-suv-motrull-banderas-escandinavas-443", "pfy-suv-motrull-banderas-escandinavas-475", "pfy-suv-motrull-banderas-escandinavas-476", "pfy-suv-motrull-banderas-escandinavas-731", "pfy-suv-motrull-banderas-escandinavas-77-s", "pfy-suv-motrull-banderas-escandinavas-77-m", "pfy-suv-motrull-banderas-escandinavas-77-l", "pfy-suv-motrull-banderas-escandinavas-77-xl", "pfy-suv-motrull-navidad-1016", "pfy-suv-motrull-navidad-145-s", "pfy-suv-motrull-navidad-145-m", "pfy-suv-motrull-navidad-145-l", "pfy-suv-motrull-navidad-145-xl", "pfy-suv-motrull-navidad-441", "pfy-suv-motrull-navidad-442", "pfy-suv-motrull-navidad-443", "pfy-suv-motrull-navidad-475", "pfy-suv-motrull-navidad-476", "pfy-suv-motrull-navidad-731", "pfy-suv-motrull-navidad-77-s", "pfy-suv-motrull-navidad-77-m", "pfy-suv-motrull-navidad-77-l", "pfy-suv-motrull-navidad-77-xl", "pfy-suv-motrull-troll-1016", "pfy-suv-motrull-troll-145-s", "pfy-suv-motrull-troll-145-m", "pfy-suv-motrull-troll-145-l", "pfy-suv-motrull-troll-145-xl", "pfy-suv-motrull-troll-441", "pfy-suv-motrull-troll-442", "pfy-suv-motrull-troll-443", "pfy-suv-motrull-troll-475", "pfy-suv-motrull-troll-476", "pfy-suv-motrull-troll-731", "pfy-suv-motrull-troll-77-s", "pfy-suv-motrull-troll-77-m", "pfy-suv-motrull-troll-77-l", "pfy-suv-motrull-troll-77-xl", "pfy-suv-motrull-vicuna-reno-1016", "pfy-suv-motrull-vicuna-reno-145-s", "pfy-suv-motrull-vicuna-reno-145-m", "pfy-suv-motrull-vicuna-reno-145-l", "pfy-suv-motrull-vicuna-reno-145-xl", "pfy-suv-motrull-vicuna-reno-441", "pfy-suv-motrull-vicuna-reno-442", "pfy-suv-motrull-vicuna-reno-443", "pfy-suv-motrull-vicuna-reno-475", "pfy-suv-motrull-vicuna-reno-476", "pfy-suv-motrull-vicuna-reno-731", "pfy-suv-motrull-vicuna-reno-77-s", "pfy-suv-motrull-vicuna-reno-77-m", "pfy-suv-motrull-vicuna-reno-77-l", "pfy-suv-motrull-vicuna-reno-77-xl", "12436038847392804198", "12625498217304657306", "17497779195092248342", "18156769406899166452", "18185599519595958213", "19876027541174932530", "20950705573832293124", "31131812918865260297", "32157695974756034277", "33777351803449288591", "36339202865257948943", "84238117980641572744", "96008724411669092953", "96452992005585258301", "pfy-auto-hoodie-black-l", "pfy-auto-hoodie-black-m", "pfy-auto-hoodie-black-s", "pfy-auto-hoodie-black-xl", "pfy-auto-journal", "pfy-auto-mousepad", "pfy-auto-poster-art", "pfy-auto-poster-type", "pfy-auto-sticker", "pfy-auto-tee-black-l", "pfy-auto-tee-black-m", "pfy-auto-tee-black-s", "pfy-auto-tee-black-xl", "pfy-auto-tote", "pfy-auto-mug-std", "pfy-auto-mug-eu", "pfy-sg-motrull-nt00-145-s", "pfy-sg-motrull-nt00-145-m", "pfy-sg-motrull-nt00-145-l", "pfy-sg-motrull-nt00-145-xl", "pfy-sg-motrull-nt01-145-s", "pfy-sg-motrull-nt01-145-m", "pfy-sg-motrull-nt01-145-l", "pfy-sg-motrull-nt01-145-xl", "pfy-sg-motrull-nt02-145-s", "pfy-sg-motrull-nt02-145-m", "pfy-sg-motrull-nt02-145-l", "pfy-sg-motrull-nt02-145-xl", "pfy-sg-motrull-nt03-145-s", "pfy-sg-motrull-nt03-145-m", "pfy-sg-motrull-nt03-145-l", "pfy-sg-motrull-nt03-145-xl", "pfy-sg-motrull-nt04-145-s", "pfy-sg-motrull-nt04-145-m", "pfy-sg-motrull-nt04-145-l", "pfy-sg-motrull-nt04-145-xl", "pfy-sg-motrull-nt05-145-s", "pfy-sg-motrull-nt05-145-m", "pfy-sg-motrull-nt05-145-l", "pfy-sg-motrull-nt05-145-xl", "pfy-sg-motrull-nt06-145-s", "pfy-sg-motrull-nt06-145-m", "pfy-sg-motrull-nt06-145-l", "pfy-sg-motrull-nt06-145-xl", "pfy-sg-motrull-nt07-145-s", "pfy-sg-motrull-nt07-145-m", "pfy-sg-motrull-nt07-145-l", "pfy-sg-motrull-nt07-145-xl", "pfy-sg-motrull-nt08-145-s", "pfy-sg-motrull-nt08-145-m", "pfy-sg-motrull-nt08-145-l", "pfy-sg-motrull-nt08-145-xl", "pfy-sg-motrull-nt09-145-s", "pfy-sg-motrull-nt09-145-m", "pfy-sg-motrull-nt09-145-l", "pfy-sg-motrull-nt09-145-xl", "pfy-sg-motrull-nt10-145-s", "pfy-sg-motrull-nt10-145-m", "pfy-sg-motrull-nt10-145-l", "pfy-sg-motrull-nt10-145-xl", "pfy-sg-motrull-nt11-145-s", "pfy-sg-motrull-nt11-145-m", "pfy-sg-motrull-nt11-145-l", "pfy-sg-motrull-nt11-145-xl", "pfy-sg-motrull-nt12-145-s", "pfy-sg-motrull-nt12-145-m", "pfy-sg-motrull-nt12-145-l", "pfy-sg-motrull-nt12-145-xl", "pfy-sg-motrull-nt13-145-s", "pfy-sg-motrull-nt13-145-m", "pfy-sg-motrull-nt13-145-l", "pfy-sg-motrull-nt13-145-xl", "pfy-sg-motrull-nt14-145-s", "pfy-sg-motrull-nt14-145-m", "pfy-sg-motrull-nt14-145-l", "pfy-sg-motrull-nt14-145-xl", "pfy-sg-motrull-nt15-145-s", "pfy-sg-motrull-nt15-145-m", "pfy-sg-motrull-nt15-145-l", "pfy-sg-motrull-nt15-145-xl", "pfy-sg-motrull-nt16-145-s", "pfy-sg-motrull-nt16-145-m", "pfy-sg-motrull-nt16-145-l", "pfy-sg-motrull-nt16-145-xl", "pfy-sg-motrull-nt17-145-s", "pfy-sg-motrull-nt17-145-m", "pfy-sg-motrull-nt17-145-l", "pfy-sg-motrull-nt17-145-xl", "pfy-sg-motrull-nt18-145-s", "pfy-sg-motrull-nt18-145-m", "pfy-sg-motrull-nt18-145-l", "pfy-sg-motrull-nt18-145-xl", "pfy-sg-motrull-nt19-145-s", "pfy-sg-motrull-nt19-145-m", "pfy-sg-motrull-nt19-145-l", "pfy-sg-motrull-nt19-145-xl", "pfy-sg-motrull-nt20-145-s", "pfy-sg-motrull-nt20-145-m", "pfy-sg-motrull-nt20-145-l", "pfy-sg-motrull-nt20-145-xl", "pfy-sg-motrull-nt21-145-s", "pfy-sg-motrull-nt21-145-m", "pfy-sg-motrull-nt21-145-l", "pfy-sg-motrull-nt21-145-xl", "pfy-sg-motrull-nt22-145-s", "pfy-sg-motrull-nt22-145-m", "pfy-sg-motrull-nt22-145-l", "pfy-sg-motrull-nt22-145-xl", "pfy-sg-motrull-nt23-145-s", "pfy-sg-motrull-nt23-145-m", "pfy-sg-motrull-nt23-145-l", "pfy-sg-motrull-nt23-145-xl", "pfy-sg-motrull-nt24-145-s", "pfy-sg-motrull-nt24-145-m", "pfy-sg-motrull-nt24-145-l", "pfy-sg-motrull-nt24-145-xl", "pfy-sg-motrull-nt25-145-s", "pfy-sg-motrull-nt25-145-m", "pfy-sg-motrull-nt25-145-l", "pfy-sg-motrull-nt25-145-xl", "pfy-sg-motrull-nt26-145-s", "pfy-sg-motrull-nt26-145-m", "pfy-sg-motrull-nt26-145-l", "pfy-sg-motrull-nt26-145-xl", "pfy-sg-motrull-nt27-145-s", "pfy-sg-motrull-nt27-145-m", "pfy-sg-motrull-nt27-145-l", "pfy-sg-motrull-nt27-145-xl", "pfy-sg-motrull-nt28-145-s", "pfy-sg-motrull-nt28-145-m", "pfy-sg-motrull-nt28-145-l", "pfy-sg-motrull-nt28-145-xl", "pfy-sg-motrull-nt29-145-s", "pfy-sg-motrull-nt29-145-m", "pfy-sg-motrull-nt29-145-l", "pfy-sg-motrull-nt29-145-xl", "pfy-sg-motrull-nt30-145-s", "pfy-sg-motrull-nt30-145-m", "pfy-sg-motrull-nt30-145-l", "pfy-sg-motrull-nt30-145-xl", "pfy-sg-motrull-nt31-145-s", "pfy-sg-motrull-nt31-145-m", "pfy-sg-motrull-nt31-145-l", "pfy-sg-motrull-nt31-145-xl", "pfy-sg-motrull-nt32-145-s", "pfy-sg-motrull-nt32-145-m", "pfy-sg-motrull-nt32-145-l", "pfy-sg-motrull-nt32-145-xl", "pfy-sg-motrull-nt33-145-s", "pfy-sg-motrull-nt33-145-m", "pfy-sg-motrull-nt33-145-l", "pfy-sg-motrull-nt33-145-xl", "pfy-sg-motrull-nt34-145-s", "pfy-sg-motrull-nt34-145-m", "pfy-sg-motrull-nt34-145-l", "pfy-sg-motrull-nt34-145-xl", "pfy-sg-motrull-nt35-145-s", "pfy-sg-motrull-nt35-145-m", "pfy-sg-motrull-nt35-145-l", "pfy-sg-motrull-nt35-145-xl", "pfy-sg-motrull-nt36-145-s", "pfy-sg-motrull-nt36-145-m", "pfy-sg-motrull-nt36-145-l", "pfy-sg-motrull-nt36-145-xl", "pfy-sg-motrull-nt37-145-s", "pfy-sg-motrull-nt37-145-m", "pfy-sg-motrull-nt37-145-l", "pfy-sg-motrull-nt37-145-xl", "pfy-sg-motrull-nt38-145-s", "pfy-sg-motrull-nt38-145-m", "pfy-sg-motrull-nt38-145-l", "pfy-sg-motrull-nt38-145-xl", "pfy-sg-motrull-nt39-145-s", "pfy-sg-motrull-nt39-145-m", "pfy-sg-motrull-nt39-145-l", "pfy-sg-motrull-nt39-145-xl", "pfy-sg-motrull-nt40-145-s", "pfy-sg-motrull-nt40-145-m", "pfy-sg-motrull-nt40-145-l", "pfy-sg-motrull-nt40-145-xl", "pfy-sg-motrull-nt41-145-s", "pfy-sg-motrull-nt41-145-m", "pfy-sg-motrull-nt41-145-l", "pfy-sg-motrull-nt41-145-xl", "pfy-sg-motrull-nt42-145-s", "pfy-sg-motrull-nt42-145-m", "pfy-sg-motrull-nt42-145-l", "pfy-sg-motrull-nt42-145-xl", "pfy-sg-motrull-nt43-145-s", "pfy-sg-motrull-nt43-145-m", "pfy-sg-motrull-nt43-145-l", "pfy-sg-motrull-nt43-145-xl", "pfy-sg-motrull-nt44-145-s", "pfy-sg-motrull-nt44-145-m", "pfy-sg-motrull-nt44-145-l", "pfy-sg-motrull-nt44-145-xl", "pfy-sg-motrull-nt45-145-s", "pfy-sg-motrull-nt45-145-m", "pfy-sg-motrull-nt45-145-l", "pfy-sg-motrull-nt45-145-xl", "pfy-sg-motrull-nt46-145-s", "pfy-sg-motrull-nt46-145-m", "pfy-sg-motrull-nt46-145-l", "pfy-sg-motrull-nt46-145-xl", "pfy-sg-motrull-nt47-145-s", "pfy-sg-motrull-nt47-145-m", "pfy-sg-motrull-nt47-145-l", "pfy-sg-motrull-nt47-145-xl", "pfy-sg-motrull-nt48-145-s", "pfy-sg-motrull-nt48-145-m", "pfy-sg-motrull-nt48-145-l", "pfy-sg-motrull-nt48-145-xl", "pfy-sg-motrull-nt49-145-s", "pfy-sg-motrull-nt49-145-m", "pfy-sg-motrull-nt49-145-l", "pfy-sg-motrull-nt49-145-xl", "pfy-sg-motrull-nt50-145-s", "pfy-sg-motrull-nt50-145-m", "pfy-sg-motrull-nt50-145-l", "pfy-sg-motrull-nt50-145-xl", "pfy-sg-motrull-nt51-145-s", "pfy-sg-motrull-nt51-145-m", "pfy-sg-motrull-nt51-145-l", "pfy-sg-motrull-nt51-145-xl", "pfy-sg-motrull-nt52-145-s", "pfy-sg-motrull-nt52-145-m", "pfy-sg-motrull-nt52-145-l", "pfy-sg-motrull-nt52-145-xl", "pfy-sg-motrull-nt53-145-s", "pfy-sg-motrull-nt53-145-m", "pfy-sg-motrull-nt53-145-l", "pfy-sg-motrull-nt53-145-xl", "pfy-sg-motrull-nt54-145-s", "pfy-sg-motrull-nt54-145-m", "pfy-sg-motrull-nt54-145-l", "pfy-sg-motrull-nt54-145-xl", "pfy-sg-motrull-nt55-145-s", "pfy-sg-motrull-nt55-145-m", "pfy-sg-motrull-nt55-145-l", "pfy-sg-motrull-nt55-145-xl", "pfy-sg-motrull-nt56-145-s", "pfy-sg-motrull-nt56-145-m", "pfy-sg-motrull-nt56-145-l", "pfy-sg-motrull-nt56-145-xl", "pfy-sg-motrull-nt57-145-s", "pfy-sg-motrull-nt57-145-m", "pfy-sg-motrull-nt57-145-l", "pfy-sg-motrull-nt57-145-xl", "pfy-sg-motrull-nt58-145-s", "pfy-sg-motrull-nt58-145-m", "pfy-sg-motrull-nt58-145-l", "pfy-sg-motrull-nt58-145-xl", "pfy-sg-motrull-nt59-145-s", "pfy-sg-motrull-nt59-145-m", "pfy-sg-motrull-nt59-145-l", "pfy-sg-motrull-nt59-145-xl", "pfy-sg-motrull-nt60-145-s", "pfy-sg-motrull-nt60-145-m", "pfy-sg-motrull-nt60-145-l", "pfy-sg-motrull-nt60-145-xl", "pfy-sg-motrull-nt61-145-s", "pfy-sg-motrull-nt61-145-m", "pfy-sg-motrull-nt61-145-l", "pfy-sg-motrull-nt61-145-xl", "pfy-sg-motrull-nt62-145-s", "pfy-sg-motrull-nt62-145-m", "pfy-sg-motrull-nt62-145-l", "pfy-sg-motrull-nt62-145-xl", "pfy-sg-motrull-nt63-145-s", "pfy-sg-motrull-nt63-145-m", "pfy-sg-motrull-nt63-145-l", "pfy-sg-motrull-nt63-145-xl", "pfy-sg-motrull-nt64-145-s", "pfy-sg-motrull-nt64-145-m", "pfy-sg-motrull-nt64-145-l", "pfy-sg-motrull-nt64-145-xl", "pfy-sg-motrull-nt65-145-s", "pfy-sg-motrull-nt65-145-m", "pfy-sg-motrull-nt65-145-l", "pfy-sg-motrull-nt65-145-xl", "pfy-sg-motrull-nt66-145-s", "pfy-sg-motrull-nt66-145-m", "pfy-sg-motrull-nt66-145-l", "pfy-sg-motrull-nt66-145-xl", "pfy-sg-motrull-nt67-145-s", "pfy-sg-motrull-nt67-145-m", "pfy-sg-motrull-nt67-145-l", "pfy-sg-motrull-nt67-145-xl", "pfy-sg-motrull-nt68-145-s", "pfy-sg-motrull-nt68-145-m", "pfy-sg-motrull-nt68-145-l", "pfy-sg-motrull-nt68-145-xl", "pfy-sg-motrull-nt69-145-s", "pfy-sg-motrull-nt69-145-m", "pfy-sg-motrull-nt69-145-l", "pfy-sg-motrull-nt69-145-xl", "pfy-sg-motrull-nt70-145-s", "pfy-sg-motrull-nt70-145-m", "pfy-sg-motrull-nt70-145-l", "pfy-sg-motrull-nt70-145-xl", "pfy-sg-motrull-nt71-145-s", "pfy-sg-motrull-nt71-145-m", "pfy-sg-motrull-nt71-145-l", "pfy-sg-motrull-nt71-145-xl", "pfy-sg-motrull-nt72-145-s", "pfy-sg-motrull-nt72-145-m", "pfy-sg-motrull-nt72-145-l", "pfy-sg-motrull-nt72-145-xl", "pfy-sg-motrull-nt73-145-s", "pfy-sg-motrull-nt73-145-m", "pfy-sg-motrull-nt73-145-l", "pfy-sg-motrull-nt73-145-xl", "pfy-sg-motrull-nt74-145-s", "pfy-sg-motrull-nt74-145-m", "pfy-sg-motrull-nt74-145-l", "pfy-sg-motrull-nt74-145-xl", "pfy-sg-motrull-nt75-145-s", "pfy-sg-motrull-nt75-145-m", "pfy-sg-motrull-nt75-145-l", "pfy-sg-motrull-nt75-145-xl", "1386170811295076352", "CJMT1097764", "F609DCE2-7C0D-4B62-84CC-838B3FF87FE9", "CJQCNBQC00007", "1388767992162160640", "CJQC1109716", "30DDEDD0-A40A-4C21-A93A-59081F02BAE3", "CJQCNBQC00181", "84AF91DD-A51D-4A97-9650-B4A1166253FD", "CJQCNBFX00029", "1734143220638035968", "CJSJ1918571", "353E175F-5D07-47E7-8618-6AB920CBA301", "CJJJJTCF00126"]);
  function certified(item) { return !NORDIC_CERT_ONLY || [item.externalId, item.cjPid, item.id, item.sku].some(v => v != null && NORDIC_CERTIFIED.has(String(v))); }
  function storefrontItem() {
    return item => Boolean(item && item.image && certified(item));
  }

  /** One grid with every supplier (fixed order); only the very same product (supplier + id) is listed once. */
  function storefrontList() {
    const seen = new Set();
    const out = [];
    SOURCE_ORDER.forEach(key => {
      (window.nordicCatalogs[key] || []).forEach(item => {
        const k = key + "|" + String(item.externalId || item.id);
        if (seen.has(k)) return;
        seen.add(k);
        out.push(item);
      });
    });
    return groupPrintifySizes(out);
  }

  /* 2026-12-09 (Willy): one card per Printify garment. Printify rows are one per size (same printifyProductId, own
     printifyVariantId + signed quote). They are shown as ONE grid card; printify-sizes.js lets the customer choose
     size (and colour, if the same product has several) and puts the chosen size row itself in the cart, so checkout
     still sends that size's own variant and quote. The card has no quote of its own and can never be checked out. */
  const PFY_CARD_BASE = 6000000000000000;
  function pfyCardId(pid) { let h = 2166136261; const t = String(pid); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return PFY_CARD_BASE + h; }
  function pfySplit(name) {
    const noSize = String(name || "").replace(/\s+·\s+[^·]+$/, "");
    const at = noSize.lastIndexOf(" – ");
    return at > 0 ? { base: noSize.slice(0, at), color: noSize.slice(at + 3), noSize } : { base: noSize, color: "", noSize };
  }
  window.nordicPrintifyGroups = {};
  function groupPrintifySizes(list) {
    const byPid = new Map();
    list.forEach(item => {
      if (item && item.provider === "printify" && item.printifyProductId && item.size) {
        if (!byPid.has(item.printifyProductId)) byPid.set(item.printifyProductId, []);
        byPid.get(item.printifyProductId).push(item);
      }
    });
    const groups = {};
    const cardFor = new Map();
    byPid.forEach((rows, pid) => {
      if (rows.length < 2) return;
      rows.forEach(r => { r.pfsColor = pfySplit(r.name).color; });
      const colors = [];
      rows.forEach(r => { if (!colors.includes(r.pfsColor)) colors.push(r.pfsColor); });
      const first = rows[0];
      const parts = pfySplit(first.name);
      const id = pfyCardId(pid);
      const card = { ...first, id, name: colors.length > 1 ? parts.base : parts.noSize, quote: "", externalId: "pfy-card:" + pid, sku: "", size: "", pfyCard: true };
      groups[String(id)] = { id, pid, name: card.name, image: first.image, colors, rows };
      cardFor.set(pid, card);
    });
    window.nordicPrintifyGroups = groups;
    if (!cardFor.size) return list;
    const out = [];
    const placed = new Set();
    list.forEach(item => {
      const card = item && item.provider === "printify" && item.size ? cardFor.get(item.printifyProductId) : null;
      if (!card) { out.push(item); return; }
      if (placed.has(card.id)) return;
      placed.add(card.id);
      out.push(card);
    });
    /* add(cardId) from any other code path opens the size chooser instead of adding the card. */
    try {
      if (typeof add === "function" && !add.pfyWrapped) {
        const nativeAdd = add;
        const wrapped = function (id) {
          if (window.nordicPrintifyGroups[String(id)] && typeof window.nordicOpenSizePicker === "function") return window.nordicOpenSizePicker(id, { mode: "add" });
          if (window.nordicPrintifyGroups[String(id)]) return; /* never put the card itself in the cart */
          return nativeAdd.apply(this, arguments);
        };
        wrapped.pfyWrapped = true;
        window.nordicPrintifyNativeAdd = nativeAdd;
        window.add = wrapped;
      }
    } catch (_) {}
    return out;
  }

  function applyStorefront() {
    const list = withCrossCatalogFind(storefrontList());
    window.nordicActiveSupplier = "all";
    if (typeof products !== "undefined") {
      try { products = list; } catch (_) { window.products = list; }
    } else {
      window.products = list;
    }
    if (typeof data !== "undefined") {
      try {
        const toData = x => ({ id: x.id, n: x.name, c: x.cat, p: x.base, image: x.image, sku: x.sku, provider: x.provider, brand: x.brand });
        data = withCrossCatalogFind(list.map(toData), toData);
      } catch (_) {}
    }
    /* Keep the customer's chosen category filter while more products arrive (reset only if it no longer exists). */
    const cats = new Set(list.map(x => x.cat));
    if (typeof filter !== "undefined") { try { if (filter !== "All" && filter !== "Todos" && !cats.has(filter)) filter = "All"; } catch (_) {} }
    if (typeof f !== "undefined") { try { if (f !== "All" && !cats.has(f)) f = "All"; } catch (_) {} }
    if (typeof renderFilters === "function") renderFilters();
    else if (typeof rf === "function") rf();
    if (typeof renderProducts === "function") renderProducts();
    else if (typeof rp === "function") rp();
    if (typeof renderCart === "function") renderCart();
    else if (typeof rc === "function") rc();
    /* Re-apply a chosen sort order (commerce-runtime.js) to the appended products. */
    const sort = document.getElementById("nordicProductSort");
    if (sort && sort.value && sort.value !== "featured") sort.dispatchEvent(new Event("change"));
    setStatus("all · " + list.length, list.length > 0);
    try { window.dispatchEvent(new Event("nordic:catalog-updated")); } catch (_) {}
    return list;
  }

  window.setNordicSupplier = function () { return applyStorefront(); };

  window.loadNordicCatalog = async function (config) {
    const cfg = config || {};
    const category = cfg.category || "General";
    const query = cfg.query || "";
    const keep = storefrontItem();
    const loaders = {
      cj: cfg.cj === false ? Promise.resolve([]) : loadCjSelected(cfg), // store opted out of CJ: no request
      printify: loadPodCatalog("printify", category, query, config.region),
      gelato: loadPodCatalog("gelato", category, query, config.region),
      printful: loadPodCatalog("printful", category, query, config.region)
    };
    window.nordicCatalogs = { cj: [], printify: [], gelato: [], printful: [] };
    /* Render each supplier as soon as it answers (or falls back after its timeout). */
    const settle = key => loaders[key]
      .catch(() => [])
      .then(list => {
        window.nordicCatalogs[key] = (Array.isArray(list) ? list : [])
          .map(item => { const cat = catLabel(item, key, cfg); return { ...item, cat, tag: cat }; })
          .filter(keep);
        applyStorefront();
      });
    const background = SOURCE_ORDER.filter(key => BACKGROUND_SOURCES.includes(key)).map(settle);
    /* Search, saved cart and checkout start once the fast sources are in; background sources are added later. */
    await Promise.allSettled(SOURCE_ORDER.filter(key => !BACKGROUND_SOURCES.includes(key)).map(settle));
    const active = applyStorefront();
    window.nordicCatalogReady = true;
    try { window.dispatchEvent(new Event("nordic:catalog-ready")); } catch (_) {}
    if (!active.length) setStatus("local catalog, suppliers pending", false);
    Promise.allSettled(background).then(() => {
      applyStorefront();
      window.nordicCatalogComplete = true;
      try { window.dispatchEvent(new Event("nordic:catalog-complete")); } catch (_) {}
    });
    return active;
  };

  /* Kept for compatibility with older pages; supplier sourcing status is internal and no longer shown. */
  window.showGermanDropStatus = function () {};
})();
