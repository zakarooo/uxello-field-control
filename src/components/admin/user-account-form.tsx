import { Field, Input, inputClassName } from "@/components/ui";
import { SelectField, TextField, type Option } from "@/components/form-fields";
import { ROLE_LABELS } from "@/lib/labels";
import type { ManagedUser, UserAdminOptions } from "@/server/services/user-admin";

export function UserAccountFields({
  options,
  user,
  mode,
}: {
  options: UserAdminOptions;
  user?: ManagedUser;
  mode: "create" | "update";
}) {
  const statusOptions: Option[] = [
    { value: "active", label: "Actif" },
    { value: "suspended", label: "Suspendu" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label="Nom complet *"
          name="name"
          required
          defaultValue={user?.name}
          placeholder="Ex. Camille Rousseau"
        />
        {mode === "create" ? (
          <TextField
            label="E-mail *"
            name="email"
            type="email"
            required
            placeholder="prenom.nom@exemple.fr"
            hint="Identifiant de connexion unique."
          />
        ) : (
          <Field label="E-mail" htmlFor="email-display" hint="L'e-mail de connexion n'est pas modifiable.">
            <Input id="email-display" value={user?.email ?? ""} readOnly disabled />
          </Field>
        )}
        <TextField
          label="Fonction"
          name="jobTitle"
          defaultValue={user?.jobTitle}
          placeholder="Ex. Responsable QSE"
        />
        <SelectField
          label="Statut *"
          name="status"
          required
          defaultValue={user?.status === "suspended" ? "suspended" : "active"}
          options={statusOptions}
          hint="Un compte suspendu perd immédiatement ses sessions."
        />
        <SelectField
          label="Entité"
          name="businessUnitId"
          defaultValue={user?.businessUnitId ?? ""}
          options={[
            { value: "", label: "Non affectée" },
            ...options.businessUnits.map((unit) => ({ value: unit.id, label: unit.name })),
          ]}
          className="sm:col-span-2"
        />
      </div>

      {mode === "create" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label="Mot de passe temporaire *"
            name="password"
            type="password"
            required
            hint="10 caractères minimum. À transmettre par un canal sécurisé."
          />
        </div>
      ) : null}

      <fieldset>
        <legend className="text-sm font-semibold text-navy-900">Rôles *</legend>
        <p className="mt-1 text-xs text-muted">
          Les permissions effectives sont l&apos;union des rôles attribués.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {options.roles.map((role) => (
            <label
              key={role.id}
              className="flex items-start gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm"
            >
              <input
                type="checkbox"
                name="roleCodes"
                value={role.code}
                defaultChecked={user?.roleCodes.includes(role.code) ?? false}
                className="mt-0.5 size-4 rounded border-line text-brand-600"
              />
              <span>
                <span className="font-semibold text-navy-900">
                  {ROLE_LABELS[role.code] ?? role.name}
                </span>
                {role.description ? (
                  <span className="mt-0.5 block text-xs text-muted">{role.description}</span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-navy-900">Sites autorisés</legend>
        <p className="mt-1 text-xs text-muted">
          Périmètre explicite pour les rôles limités à certains sites. Laisser vide pour ne rien
          restreindre ici.
        </p>
        {options.sites.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Aucun site dans l&apos;organisation.</p>
        ) : (
          <select
            name="siteIds"
            multiple
            size={Math.min(8, Math.max(3, options.sites.length))}
            defaultValue={user?.siteIds ?? []}
            className={`${inputClassName} mt-2`}
            aria-label="Sites autorisés"
          >
            {options.sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.customerName} — {site.name}
              </option>
            ))}
          </select>
        )}
        <p className="mt-1 text-[11px] text-muted">
          Sélection multiple : Ctrl (Windows) ou Cmd (macOS) pour ajouter un site.
        </p>
      </fieldset>
    </div>
  );
}
