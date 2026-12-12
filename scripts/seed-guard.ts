/**
 * Garde-fou du seed DEMO.
 * Le seed réinitialise les données : il ne doit jamais pouvoir cibler
 * une base de production par simple absence de APP_ENV.
 */
export function assertDemoSeedAllowed(
  appEnv: string | undefined,
  databaseUrl: string,
): void {
  if (appEnv === "production") {
    throw new Error("Le seed de démonstration refuse de s'exécuter en production.");
  }

  const isNeon = /neon\.tech/i.test(databaseUrl);
  if (isNeon && appEnv !== "demo") {
    throw new Error(
      "Seed DEMO refusé sur une base Neon sans APP_ENV=demo. Utilisez APP_ENV=demo pour une branche de démonstration.",
    );
  }
}
