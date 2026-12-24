"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { text } from "@/app/actions/form-state";
import { requireRecruiter } from "@/lib/auth/dal";
import { completeSession, createSession, deleteSession, getJob, getSession } from "@/lib/db";
import { candidateIdentity } from "@/lib/db/helpers";
import { sendInviteEmail } from "@/lib/email/invite";
import { candidateDisplayName, candidateIdentitySchema, formalName } from "@/lib/interview/greeting";

export interface InviteState {
  error?: string;
  notice?: string;
  link?: string;
  email?: string;
  sessionId?: string;
  maxAttempts?: number;
  emailed?: boolean;
  /** « Monsieur Dupont »: how the interviewer will greet the candidate. */
  greetedAs?: string;
  /** What the recruiter typed, so that an error does not empty the form. */
  values?: Record<string, string>;
}

function interviewOrigin(h: Headers): string {
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const protocol = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${protocol}://${host}`;
}

const reserveSchema = z.object({
  jobId: z.string().min(1),
  email: z.email("Indiquez un e-mail valide."),
  maxAttempts: z.coerce.number().int().min(1).max(5),
  candidate: candidateIdentitySchema,
});

/** Creates a candidate interview link. Does not send e-mail yet. */
export async function reserveInvite(_previous: InviteState, formData: FormData): Promise<InviteState> {
  const recruiter = await requireRecruiter();
  const values = Object.fromEntries(
    ["civility", "first_name", "last_name", "email", "max_attempts"].map((name) => [name, text(formData, name)]),
  );
  const parsed = reserveSchema.safeParse({
    jobId: text(formData, "jobId"),
    email: values.email.toLowerCase(),
    maxAttempts: values.max_attempts || "1",
    candidate: { civility: values.civility, first_name: values.first_name, last_name: values.last_name },
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Vérifiez les informations du candidat.", values };
  }

  const job = await getJob(recruiter.agency.id, parsed.data.jobId);
  if (!job || job.status !== "open") {
    return { error: "Ce poste n'accepte pas de nouveaux entretiens (il est introuvable ou fermé).", values };
  }

  const session = await createSession(recruiter.agency.id, {
    jobId: job.id,
    candidateEmail: parsed.data.email,
    candidateLabel: candidateDisplayName(parsed.data.candidate),
    candidate: parsed.data.candidate,
    maxAttempts: parsed.data.maxAttempts,
  });
  if (!session) return { error: "Impossible de créer l’invitation pour ce poste.", values };

  const link = `${interviewOrigin(await headers())}/interview/${session.token}`;
  refresh();
  return {
    link,
    email: parsed.data.email,
    greetedAs: formalName(parsed.data.candidate) ?? undefined,
    sessionId: session.id,
    maxAttempts: session.max_attempts,
  };
}

const sendSchema = z.object({
  sessionId: z.string().min(1),
});

/** Sends the invitation e-mail for an already created interview link. */
export async function sendReservedInvite(_previous: InviteState, formData: FormData): Promise<InviteState> {
  const recruiter = await requireRecruiter();
  const previous: InviteState = {
    link: text(formData, "link") || undefined,
    email: text(formData, "email") || undefined,
    sessionId: text(formData, "sessionId") || undefined,
    maxAttempts: Number(text(formData, "maxAttempts") || 0) || undefined,
  };

  const parsed = sendSchema.safeParse({ sessionId: text(formData, "sessionId") });
  if (!parsed.success) {
    return { ...previous, error: "Invitation introuvable." };
  }

  const session = await getSession(recruiter.agency.id, parsed.data.sessionId);
  if (!session) {
    return { ...previous, error: "Ce lien n’est plus disponible." };
  }
  if (!session.candidate_email) {
    return { ...previous, error: "Aucun e-mail associé à cette invitation." };
  }

  const job = await getJob(recruiter.agency.id, session.job_id);
  if (!job) return { ...previous, error: "Poste introuvable." };

  const link = previous.link || `${interviewOrigin(await headers())}/interview/${session.token}`;
  const emailResult = await sendInviteEmail({
    to: session.candidate_email,
    agencyName: recruiter.agency.name,
    jobTitle: job.title,
    interviewUrl: link,
    candidate: candidateIdentity(session),
    maxAttempts: session.max_attempts,
  });

  const base: InviteState = {
    link,
    email: session.candidate_email,
    sessionId: session.id,
    maxAttempts: session.max_attempts,
  };

  if (emailResult.sent) {
    return { ...base, emailed: true, notice: `E-mail envoyé à ${session.candidate_email}.` };
  }
  if (emailResult.reason === "missing_key") {
    return {
      ...base,
      notice: "E-mail non envoyé (RESEND_API_KEY manquant). Copiez le lien.",
    };
  }
  return {
    ...base,
    notice: `Envoi échoué : ${emailResult.detail ?? "erreur d’envoi"}.`,
  };
}

/** Closes an interview the candidate left open, and builds the report from what was said. */
export async function closeSession(formData: FormData): Promise<void> {
  const recruiter = await requireRecruiter();
  const session = await getSession(recruiter.agency.id, text(formData, "id"));
  if (session && session.status !== "completed") await completeSession(session.token, "left");
  refresh();
}

/** Deletes an interview with its transcript and report. There is no undo. */
export async function removeSession(formData: FormData): Promise<void> {
  const recruiter = await requireRecruiter();
  await deleteSession(recruiter.agency.id, text(formData, "id"));
  redirect("/recruiter/sessions");
}
