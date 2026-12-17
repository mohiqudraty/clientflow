import "server-only";
import { z } from "zod";

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const optionalString = z.preprocess(emptyToUndefined, z.string().min(1).optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("ClientFlow"),

  DATABASE_URL: optionalString,
  DIRECT_URL: optionalString,
  AUTH_SECRET: optionalString,
  AUTH_URL: optionalUrl,

  REDIS_URL: optionalUrl,

  RESEND_API_KEY: optionalString,
  EMAIL_FROM: z.string().min(1).default("ClientFlow <noreply@clientflow.local>"),

  STRIPE_SECRET_KEY: optionalString,
  STRIPE_WEBHOOK_SECRET: optionalString,
  STRIPE_PRO_PRICE_ID: optionalString,
  STRIPE_ENTERPRISE_PRICE_ID: optionalString,

  AI_PROVIDER: z.enum(["openai", "gemini", "anthropic"]).default("openai"),
  AI_API_KEY: optionalString,
  AI_MODEL: z.string().min(1).default("gpt-4o-mini"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cachedEnv: ServerEnv | null = null;

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv;

  const vercelHost =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL
      : process.env.VERCEL_URL;
  const parsed = serverEnvSchema.safeParse({
    ...process.env,
    NEXT_PUBLIC_APP_URL:
      process.env.NEXT_PUBLIC_APP_URL ??
      (vercelHost ? `https://${vercelHost}` : undefined),
  });
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid server environment configuration:\n${issues}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function getIntegrationReadiness() {
  const env = getServerEnv();
  return {
    database: Boolean(env.DATABASE_URL),
    auth: Boolean(env.AUTH_SECRET),
    redis: Boolean(env.REDIS_URL),
    email: Boolean(env.RESEND_API_KEY),
    stripe: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET),
    ai: Boolean(env.AI_API_KEY),
  };
}
