import { z } from "zod";

const envSchema = z
  .object({
    APP_ENV: z.enum(["dev", "test", "demo"]).default("dev"),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1, "DATABASE_URL est requis"),
    BETTER_AUTH_SECRET: z
      .string()
      .min(32, "BETTER_AUTH_SECRET doit contenir au moins 32 caractères"),
    BETTER_AUTH_URL: z.string().url().default("http://localhost:3000"),
    STORAGE_DRIVER: z.enum(["local", "s3"]).default("local"),
    S3_ENDPOINT: z.string().url().optional(),
    S3_REGION: z.string().optional(),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_FORCE_PATH_STYLE: z.enum(["true", "false"]).optional(),
    AWS_ENDPOINT_URL_S3: z.string().url().optional(),
    AWS_REGION: z.string().optional(),
    AWS_ACCESS_KEY_ID: z.string().optional(),
    AWS_SECRET_ACCESS_KEY: z.string().optional(),
    NEON_BUCKET: z.string().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.STORAGE_DRIVER !== "s3") return;

    const missing: string[] = [];
    if (!value.S3_BUCKET && !value.NEON_BUCKET) missing.push("S3_BUCKET ou NEON_BUCKET");
    if (!value.S3_ACCESS_KEY_ID && !value.AWS_ACCESS_KEY_ID) {
      missing.push("S3_ACCESS_KEY_ID ou AWS_ACCESS_KEY_ID");
    }
    if (!value.S3_SECRET_ACCESS_KEY && !value.AWS_SECRET_ACCESS_KEY) {
      missing.push("S3_SECRET_ACCESS_KEY ou AWS_SECRET_ACCESS_KEY");
    }
    if (missing.length > 0) {
      ctx.addIssue({
        code: "custom",
        message: `Stockage s3 incomplet : ${missing.join(", ")}`,
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cached) {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
      const details = parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ");
      throw new Error(`Configuration d'environnement invalide : ${details}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export const env = new Proxy({} as AppEnv, {
  get(_target, property: keyof AppEnv) {
    return getEnv()[property];
  },
});
