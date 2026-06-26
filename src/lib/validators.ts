import { z } from "zod";

export const LoginInput = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8).max(256),
});

export const RegisterInput = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-zA-Z0-9_]+$/, "Letters, digits, underscore only"),
  password: z
    .string()
    .min(10)
    .max(256)
    .refine((p) => /[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p), "Need upper, lower, and digit"),
  fullName: z.string().trim().min(1).max(120).optional(),
});

export const CaseCreate = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(4000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).default("MEDIUM"),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

export const CaseUpdate = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(4000).nullable().optional(),
  status: z.enum(["ACTIVE", "REVIEW", "CLOSED", "ARCHIVED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

export const EntityCreate = z.object({
  type: z.enum(["username", "email", "phone", "domain", "ip", "image", "url", "hash"]),
  value: z.string().trim().min(1).max(2048),
  metadata: z.unknown().optional(),
  source: z.string().max(200).optional(),
  confidence: z.number().int().min(0).max(100).optional(),
  riskScore: z.number().int().min(0).max(100).optional(),
  verification: z.enum(["verified", "partial", "unverified", "failed"]).optional(),
  tags: z.array(z.string()).max(20).optional(),
  notes: z.string().max(2000).optional(),
});

export const EntityUpdate = EntityCreate.partial();

export const NoteCreate = z.object({
  body: z.string().trim().min(1).max(20000),
  pinned: z.boolean().optional(),
});

export const NoteUpdate = z.object({
  body: z.string().trim().min(1).max(20000).optional(),
  pinned: z.boolean().optional(),
});

export const TimelineEventCreate = z.object({
  occurredAt: z.string().datetime(),
  label: z.string().trim().min(1).max(200),
  detail: z.string().max(4000).optional(),
  source: z.string().min(1).max(200),
});

export const UpiInput = z
  .string()
  .trim()
  .min(3)
  .max(255)
  .regex(/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,64}$/, "Invalid UPI VPA");

export const EmailQuery = z.string().trim().toLowerCase().email().max(254);

export const PhoneInput = z
  .string()
  .trim()
  .min(4)
  .max(20)
  .regex(/^\+?[1-9]\d{1,14}$/, "E.164 format required (+1234567890)");

export const PhoneCountryHint = z
  .string()
  .trim()
  .length(2)
  .regex(/^[A-Za-z]{2}$/, "Two-letter ISO country code")
  .optional();

export const DomainInput = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(253)
  .regex(
    /^(?!-)[a-z0-9-]{1,63}(\.[a-z0-9-]{1,63})*\.[a-z]{2,63}$/,
    "Invalid domain (must have a TLD of at least 2 chars)"
  );

export const IpInput = z
  .string()
  .trim()
  .refine((v) => {
    const v4 = /^(\d{1,3}\.){3}\d{1,3}$/.test(v);
    if (v4) return v.split(".").every((o) => Number(o) >= 0 && Number(o) <= 255);
    return /^[0-9a-fA-F:]+$/.test(v) && v.includes(":");
  }, "Invalid IPv4 or IPv6 address");

export const UsernameInput = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .regex(/^[a-zA-Z0-9._-]+$/, "Only letters, digits, dot, underscore, dash");

export const HashInput = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]+$/, "Hex digits only")
  .refine((v) => [32, 40, 64].includes(v.length), "Must be MD5/SHA-1/SHA-256");

export const UrlInput = z
  .string()
  .trim()
  .url()
  .max(2048)
  .refine(
    (u) => u.startsWith("http://") || u.startsWith("https://"),
    "Must be http:// or https://"
  );

export const BreachInput = z.object({
  type: z.enum(["email", "username"]),
  value: z.string().trim().min(1).max(254),
});

export const SettingsUpdate = z.object({
  theme: z.enum(["dark", "light"]).optional(),
  notifications: z.boolean().optional(),
  autoSave: z.boolean().optional(),
  defaultModule: z.string().trim().min(1).max(40).optional(),
  language: z.string().trim().min(2).max(8).optional(),
});

export const ReportCreate = z.object({
  title: z.string().trim().min(1).max(200),
  summary: z.string().max(4000).optional(),
  classification: z.enum(["INTERNAL", "TLP:AMBER", "CONFIDENTIAL", "PUBLIC"]).default("INTERNAL"),
  format: z.enum(["pdf", "json", "csv", "docx", "html"]).default("pdf"),
  caseId: z.string().optional(),
});
