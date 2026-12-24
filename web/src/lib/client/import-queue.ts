import type { ImportResult } from "@/lib/ats/views";

/** Vercel refuses requests above 4.5 MB. */
export const MAX_CV_BYTES = 4 * 1024 * 1024;
const PARALLEL = 3;
/** Reading a CV takes a few seconds, sometimes much more. */
const TIMEOUT_MS = 180_000;

export interface ImportItem {
  id: number;
  name: string;
  /** « refused »: by the browser, so sending it again is useless. */
  status: "waiting" | "sending" | "refused" | ImportResult["status"];
  message?: string;
  candidateId?: string;
  label?: string;
}

export const isFinished = (item: ImportItem) => item.status !== "waiting" && item.status !== "sending";

/** Why a file is not worth sending, or null. */
export async function refusalOf(file: File): Promise<string | null> {
  if (file.size > MAX_CV_BYTES) return "Ce fichier dépasse 4 Mo.";
  // The content decides: a renamed Word file is not a PDF. Some tools write a few bytes before the header.
  const start = await file.slice(0, 1024).text().catch(() => "");
  return start.includes("%PDF-") ? null : "Ce fichier n’est pas un PDF.";
}

async function sendFile(file: File, jobId?: string): Promise<ImportResult> {
  const body = new FormData();
  body.set("file", file);
  if (jobId) body.set("jobId", jobId);
  const res = await fetch("/api/recruiter/candidates/import", {
    method: "POST", body, signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const result = (await res.json().catch(() => null)) as (Partial<ImportResult> & { error?: string }) | null;
  if (result?.status && result.message) return result as ImportResult;
  if (res.status === 401) return failed("Votre session a expiré. Reconnectez-vous, puis réessayez.");
  return failed(result?.error ?? "Le serveur n’a pas pu traiter ce fichier.");
}

const failed = (message: string): ImportResult => ({ status: "failed", message });

/** Sends the CVs one per request, a few at a time. A file that fails never stops the others. */
export class ImportQueue {
  private items: ImportItem[] = [];
  private readonly files = new Map<number, File>();
  private readonly listeners = new Set<() => void>();
  private active = 0;
  private nextId = 1;
  private readonly send: (file: File) => Promise<ImportResult>;

  constructor(jobId?: string, send?: (file: File) => Promise<ImportResult>) {
    this.send = send ?? ((file) => sendFile(file, jobId));
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  /** A new array after each change. */
  readonly getItems = () => this.items;

  async add(files: File[]): Promise<void> {
    const checked = await Promise.all(files.map(async (file) => ({ file, refusal: await refusalOf(file) })));
    const added = checked.map(({ file, refusal }): ImportItem => {
      const id = this.nextId++;
      if (refusal) return { id, name: file.name, status: "refused", message: refusal };
      this.files.set(id, file);
      return { id, name: file.name, status: "waiting" };
    });
    this.items = [...this.items, ...added];
    this.changed();
    this.pump();
  }

  /** Sends the failed files again: one, or all. */
  retry(id?: number): void {
    this.items = this.items.map((item) =>
      item.status === "failed" && (id === undefined || item.id === id)
        ? { id: item.id, name: item.name, status: "waiting" }
        : item,
    );
    this.changed();
    this.pump();
  }

  /** Forgets the finished files. */
  clear(): void {
    this.items = this.items.filter((item) => !isFinished(item));
    this.changed();
  }

  private pump(): void {
    while (this.active < PARALLEL) {
      const next = this.items.find((item) => item.status === "waiting");
      if (!next) return;
      this.active++;
      this.update(next.id, { status: "sending" });
      void this.run(next.id);
    }
  }

  private async run(id: number): Promise<void> {
    const result = await this.send(this.files.get(id)!).catch(() =>
      failed("L’envoi a échoué. Vérifiez votre connexion, puis réessayez."),
    );
    if (result.status !== "failed") this.files.delete(id);
    this.active--;
    this.update(id, result);
    this.pump();
  }

  private update(id: number, change: Partial<ImportItem>): void {
    this.items = this.items.map((item) => (item.id === id ? { ...item, ...change } : item));
    this.changed();
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }
}
