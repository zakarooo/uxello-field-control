"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/server/auth";
import { getActor } from "@/server/auth/actor";
import { requestMeta, writeAudit } from "@/server/audit";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide"),
  password: z.string().min(1, "Mot de passe requis").max(128),
});

export type LoginState = {
  error: string | null;
};

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: "Saisissez une adresse e-mail et un mot de passe valides." };
  }

  const requestHeaders = await headers();
  const meta = await requestMeta();

  try {
    await auth.api.signInEmail({
      body: { email: parsed.data.email, password: parsed.data.password },
      headers: requestHeaders,
    });
  } catch {
    await writeAudit({
      action: "login_failed",
      entityType: "auth",
      entityId: parsed.data.email,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }).catch(() => undefined);
    return { error: "Identifiants incorrects ou compte indisponible." };
  }

  const session = await auth.api.getSession({ headers: requestHeaders });
  if (session?.user) {
    const actor = await getActor();
    await writeAudit({
      organizationId: actor?.organizationId ?? null,
      actorId: session.user.id,
      action: "login",
      entityType: "session",
      entityId: session.session.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }).catch((error) => {
      console.error("Échec de l'écriture d'audit à la connexion", error);
    });
  }

  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });

  if (session?.user) {
    const actor = await getActor();
    const meta = await requestMeta();
    await writeAudit({
      organizationId: actor?.organizationId ?? null,
      actorId: session.user.id,
      action: "logout",
      entityType: "session",
      entityId: session.session.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    }).catch((error) => {
      console.error("Échec de l'écriture d'audit à la déconnexion", error);
    });

    await auth.api.signOut({ headers: requestHeaders });
  }

  redirect("/login");
}
