// UPI (Unified Payments Interface) VPA parsing + PSP detection.
// India-specific OSINT. Uses NPCI public mappings — no external network calls.

export interface UpiReport {
  vpa: string;
  valid: boolean;
  handle: string;
  username: string;
  psp: { provider: string | null; bank: string | null; appHint: string | null };
  category: "individual" | "merchant" | "unknown";
  merchantHint: string | null;
  notes: string[];
  warnings: string[];
}

const VPA_RE = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/;

const PSP_MAP: Record<string, { provider: string; bank?: string; app?: string }> = {
  okhdfcbank: { provider: "HDFC Bank", bank: "HDFC", app: "Google Pay" },
  okicici:    { provider: "ICICI Bank", bank: "ICICI", app: "Google Pay" },
  oksbi:      { provider: "State Bank of India", bank: "SBI", app: "Google Pay" },
  okaxis:     { provider: "Axis Bank", bank: "Axis", app: "Google Pay" },
  paytm:      { provider: "Paytm Payments Bank", bank: "Paytm", app: "Paytm" },
  ybl:        { provider: "Yes Bank", bank: "Yes", app: "PhonePe" },
  ibl:        { provider: "IDFC First Bank", bank: "IDFC First", app: "PhonePe" },
  axl:        { provider: "Axis Bank", bank: "Axis", app: "PhonePe" },
  apl:        { provider: "Axis Bank", bank: "Axis", app: "Amazon Pay" },
  abfspay:    { provider: "Aditya Birla Idea Payments Bank", bank: "ABFS" },
  airtel:     { provider: "Airtel Payments Bank", bank: "Airtel" },
  freecharge: { provider: "Axis Bank", bank: "Axis", app: "Freecharge" },
  icici:      { provider: "ICICI Bank", bank: "ICICI", app: "iMobile / Pockets" },
  hdfcbank:   { provider: "HDFC Bank", bank: "HDFC", app: "HDFC PayZapp" },
  axisbank:   { provider: "Axis Bank", bank: "Axis" },
  barodampay: { provider: "Bank of Baroda", bank: "BoB" },
  kotak:      { provider: "Kotak Mahindra Bank", bank: "Kotak", app: "Kotak 811" },
  indus:      { provider: "IndusInd Bank", bank: "IndusInd" },
  yesbank:    { provider: "Yes Bank", bank: "Yes" },
  yapl:       { provider: "Yes Bank", bank: "Yes" },
  rbl:        { provider: "RBL Bank", bank: "RBL" },
  fbl:        { provider: "Federal Bank", bank: "Federal" },
  upi:        { provider: "BHIM (NPCI)", bank: "NPCI", app: "BHIM" },
  jio:        { provider: "Jio Payments Bank", bank: "Jio" },
  ptaxis:     { provider: "Axis Bank", bank: "Axis", app: "Paytm" },
  ptyes:      { provider: "Yes Bank", bank: "Yes", app: "Paytm" },
};

const MERCHANT_KEYWORDS = ["merchant", "store", "shop", "biz", "business", "pay", "billing"];

export function analyzeUpi(vpaInput: string): UpiReport {
  const vpa = vpaInput.trim();
  const valid = VPA_RE.test(vpa);
  const notes: string[] = [];
  const warnings: string[] = [];

  if (!valid) {
    return {
      vpa,
      valid: false,
      handle: "",
      username: "",
      psp: { provider: null, bank: null, appHint: null },
      category: "unknown",
      merchantHint: null,
      notes: [],
      warnings: ["VPA does not match NPCI format <username>@<psp-handle>"],
    };
  }

  const [username, handle] = vpa.split("@");
  const handleLower = handle.toLowerCase();
  const usernameLower = username.toLowerCase();
  const pspEntry = PSP_MAP[handleLower];
  if (!pspEntry) warnings.push("Unknown PSP handle (not in curated NPCI map)");

  let category: UpiReport["category"] = "individual";
  let merchantHint: string | null = null;

  if (/^[0-9]{10}$/.test(username)) {
    notes.push("Username matches 10-digit mobile pattern");
  }
  for (const kw of MERCHANT_KEYWORDS) {
    if (handleLower.includes(kw) || usernameLower.includes(kw)) {
      category = "merchant";
      merchantHint = kw;
      break;
    }
  }
  if (handleLower.startsWith("paytm-") || handleLower.startsWith("merchant.")) {
    category = "merchant";
    merchantHint = "explicit-merchant-handle";
  }

  return {
    vpa,
    valid,
    handle,
    username,
    psp: {
      provider: pspEntry?.provider ?? null,
      bank: pspEntry?.bank ?? null,
      appHint: pspEntry?.app ?? null,
    },
    category,
    merchantHint,
    notes,
    warnings,
  };
}
