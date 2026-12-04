"use client";

import { Pencil } from "lucide-react";
import { useId, useState, useTransition } from "react";

import { updateDisplayName } from "@/app/(app)/profile/actions";
import { Button } from "@/components/ui/button";
import { fieldClass, labelClass } from "@/components/ui/field";

import { MAX_DISPLAY_NAME_LENGTH, displayNameError } from "./display-name";

/**
 * Profile "Account": the editable display name (`PATCH /api/v1/me`, api
 * §3.1e, P7-D8) and the read-only email, profile id and creation date.
 */
export function AccountCard({
  displayName,
  email,
  profileId,
  createdAt,
}: {
  displayName: string | null;
  email: string | null;
  profileId: string;
  createdAt: string;
}) {
  const [name, setName] = useState(displayName);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <section
      aria-label="Account"
      className="space-y-4 rounded-lg border border-border bg-background p-6"
    >
      <div className="flex min-h-8 items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Account</h2>
        {editing ? null : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSaved(false);
              setEditing(true);
            }}
          >
            <Pencil aria-hidden />
            Edit name
          </Button>
        )}
      </div>
      {editing ? (
        <DisplayNameForm
          initial={name ?? ""}
          onCancel={() => setEditing(false)}
          onSaved={(next) => {
            setName(next);
            setEditing(false);
            setSaved(true);
          }}
        />
      ) : null}
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {editing ? null : (
          <Field label="Display name">
            {name ? name : <span className="text-muted-foreground">Not set</span>}
          </Field>
        )}
        <Field label="Email">{email ?? "—"}</Field>
        <Field label="Created">{createdAt}</Field>
        <Field label="Profile id" mono>
          {profileId}
        </Field>
      </dl>
      {saved ? (
        <p role="status" className="text-sm text-foreground">
          Name saved.
        </p>
      ) : null}
    </section>
  );
}

function DisplayNameForm({
  initial,
  onCancel,
  onSaved,
}: {
  initial: string;
  onCancel: () => void;
  onSaved: (name: string) => void;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const problem = displayNameError(value);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await updateDisplayName(value);
      // Wrap the post-await updates so the result and the end of saving
      // commit together (see PreferencesForm).
      startTransition(() => {
        if ("error" in result) setError(result.error);
        else onSaved(result.displayName);
      });
    });
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Edit display name" className="space-y-2">
      <label htmlFor={id} className={labelClass}>
        Display name
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          className={`${fieldClass} w-full sm:max-w-sm`}
          value={value}
          maxLength={MAX_DISPLAY_NAME_LENGTH}
          autoComplete="name"
          autoFocus
          disabled={pending}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !pending) onCancel();
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-help`}
        />
        <div className="flex gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        </div>
      </div>
      <p id={`${id}-help`} className="text-xs text-muted-foreground">
        Shown around the app. Up to {MAX_DISPLAY_NAME_LENGTH} characters.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </form>
  );
}

function Field({
  label,
  mono,
  children,
}: {
  label: string;
  mono?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className={`mt-1 text-sm ${mono ? "font-mono text-xs break-all" : "break-words"}`}>
        {children}
      </dd>
    </div>
  );
}
