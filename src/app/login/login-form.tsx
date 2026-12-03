"use client";

import { useActionState } from "react";
import { ArrowRight, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { loginAction, type LoginState } from "@/server/actions/auth";
import { Button, Input } from "@/components/ui";

const DEMO_ACCOUNTS = [
  { email: "admin@demo.local", role: "Administrateur général" },
  { email: "affaires@demo.local", role: "Responsable d'affaires" },
  { email: "technicien@demo.local", role: "Technicien" },
  { email: "client@demo.local", role: "Responsable du site client" },
];

const initialState: LoginState = { error: null };

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <div>
      <form action={formAction} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-xs font-semibold text-navy-900">
            Adresse e-mail
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="email"
              name="email"
              type="email"
              list="demo-accounts"
              autoComplete="username"
              defaultValue="admin@demo.local"
              required
              className="h-11 pl-9"
              placeholder="prenom.nom@exemple.fr"
            />
          </div>
          <datalist id="demo-accounts">
            {DEMO_ACCOUNTS.map((account) => (
              <option key={account.email} value={account.email}>
                {account.role}
              </option>
            ))}
          </datalist>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-xs font-semibold text-navy-900">
            Mot de passe
          </label>
          <div className="relative">
            <LockKeyhole
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className="h-11 pl-9"
              placeholder="Mot de passe"
            />
          </div>
        </div>

        {state.error ? (
          <div
            role="alert"
            className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm font-medium text-danger-700"
          >
            {state.error}
          </div>
        ) : null}

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Connexion en cours…" : "Se connecter"}
          {pending ? null : <ArrowRight className="size-4" aria-hidden="true" />}
        </Button>
      </form>

      <div className="mt-6 rounded-xl border border-line bg-navy-50/60 p-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-navy-800">
          <ShieldCheck className="size-4 text-brand-600" aria-hidden="true" />
          Accès de démonstration
        </div>
        <p className="mt-2 text-xs leading-5 text-muted">
          Mot de passe commun : <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-navy-900">Demo!2026</code>
        </p>
        <ul className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((account) => (
            <li key={account.email} className="rounded-lg border border-line bg-white px-2.5 py-2">
              <p className="font-semibold text-navy-900">{account.role}</p>
              <p className="mt-0.5 truncate font-mono text-[10px] text-muted">{account.email}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[10px] leading-4 text-muted">
          Comptes et données entièrement fictifs. Ne jamais utiliser de données clients réelles dans
          cet environnement.
        </p>
      </div>
    </div>
  );
}
