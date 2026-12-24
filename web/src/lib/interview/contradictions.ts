import type { CheckItem, InterviewAnalysis } from "@/lib/interview/analysis";

/** Every contradiction, whichever part of the analysis found it. */
export function contradictionsOf(analysis: InterviewAnalysis): Pick<CheckItem, "statement" | "evidence">[] {
  const found: Pick<CheckItem, "statement" | "evidence">[] = analysis.to_check.filter((c) => c.kind === "contradiction");
  for (const question of analysis.hard_questions ?? []) {
    if (question.answer !== "contradiction") continue;
    const alreadyThere = found.some(({ evidence }) => {
      const turns = new Set(evidence.map((e) => e.turn_id));
      return question.evidence.filter((e) => turns.has(e.turn_id)).length >= 2;
    });
    if (!alreadyThere) found.push({ statement: question.statement, evidence: question.evidence });
  }
  return found;
}
