// Startup environment validation. Runs once per process; cached afterwards.
// Reports which optional integrations are configured without making external
// calls. (Network availability is verified by /api/diagnostics on demand.)

export interface EnvCheck {
  key: string;
  scope: string;
  required: boolean;
  configured: boolean;
  hint: string;
}

const CHECKS: Omit<EnvCheck, "configured">[] = [
  { key: "JWT_SECRET",            scope: "Authentication",       required: true,  hint: "Used to sign OSWAT session tokens. Set to a long random string." },
  { key: "DATABASE_URL",          scope: "Database (optional)",  required: false, hint: "Postgres URL for persistent auth + workspace. App runs in demo mode without it." },
  { key: "OPENAI_API_KEY",        scope: "AI Assistant (LLM)",   required: false, hint: "Enables OpenAI-backed analyst narrative. Rule engine works without it." },
  { key: "ANTHROPIC_API_KEY",     scope: "AI Assistant (LLM)",   required: false, hint: "Enables Anthropic-backed analyst narrative (takes precedence over OpenAI)." },
  { key: "VIRUSTOTAL_API_KEY",    scope: "Domain / IP / Hash",   required: false, hint: "Adds VirusTotal reputation + community votes. Free tier available." },
  { key: "SECURITYTRAILS_API_KEY",scope: "Domain",               required: false, hint: "Adds subdomain history. Free tier available." },
  { key: "ABUSEIPDB_API_KEY",     scope: "IP / Domain pivot",    required: false, hint: "Adds abuse confidence scoring. Free tier: 1000 req/day." },
  { key: "HUNTER_API_KEY",        scope: "Email",                required: false, hint: "Adds deliverability scoring. Free tier: 25 req/month." },
  { key: "HIBP_API_KEY",          scope: "Email",                required: false, hint: "Adds breach lookup. Paid. Password-exposure check is free without key." },
  { key: "NUMVERIFY_API_KEY",     scope: "Phone",                required: false, hint: "Adds carrier / line-type metadata. Free tier available." },
  { key: "OTX_API_KEY",           scope: "Threat Intel",         required: false, hint: "Adds AlienVault OTX pulses. Free with registration." },
  { key: "CIRCL_USER",            scope: "Threat Intel",         required: false, hint: "Passive DNS via CIRCL.lu (basic auth, free for vetted users)." },
  { key: "CIRCL_PASS",            scope: "Threat Intel",         required: false, hint: "Companion to CIRCL_USER." },
  { key: "URLSCAN_API_KEY",       scope: "URL analysis",         required: false, hint: "urlscan.io (free tier available)." },
  { key: "INTELX_API_KEY",        scope: "Breach search",        required: false, hint: "Intelligence X (free tier available)." },
  { key: "DEHASHED_EMAIL",        scope: "Breach search",        required: false, hint: "DeHashed account email (paid)." },
  { key: "DEHASHED_API_KEY",      scope: "Breach search",        required: false, hint: "DeHashed API key (paid)." },
  { key: "SUPABASE_URL",          scope: "Image storage",        required: false, hint: "Supabase project URL — enables image upload for reverse search." },
  { key: "SUPABASE_SERVICE_KEY",  scope: "Image storage",        required: false, hint: "Supabase service_role key (server-only)." },
  { key: "GOOGLE_VISION_API_KEY", scope: "Image reverse search", required: false, hint: "Google Cloud Vision WEB_DETECTION (paid; free quota 1000/mo)." },
];

let cached: EnvCheck[] | null = null;

export function validateEnv(): EnvCheck[] {
  if (cached) return cached;
  cached = CHECKS.map((c) => ({ ...c, configured: !!process.env[c.key] }));
  return cached;
}

export function envSummary() {
  const checks = validateEnv();
  const required = checks.filter((c) => c.required);
  const missingRequired = required.filter((c) => !c.configured).map((c) => c.key);
  const optionalConfigured = checks.filter((c) => !c.required && c.configured).length;
  const optionalTotal = checks.filter((c) => !c.required).length;
  return { checks, missingRequired, optionalConfigured, optionalTotal };
}
