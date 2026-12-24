import { describe, expect, it } from "vitest";
import { sensitiveTopic, withoutSensitive } from "@/lib/interview/sensitive-topics";

describe("sensitiveTopic", () => {
  it.each([
    ["Âge", "l’âge"],
    ["L’âge du candidat", "l’âge"],
    ["Moins de 35 ans", "l’âge"],
    ["Date de naissance", "l’âge"],
    ["Origine", "l’origine ou la nationalité"],
    ["Nationalité du candidat", "l’origine ou la nationalité"],
    ["Pays d'origine", "l’origine ou la nationalité"],
    ["Situation familiale", "la situation familiale"],
    ["Avez-vous des enfants ?", "la situation familiale"],
    ["Enfants à charge", "la situation familiale"],
    ["A-t-elle des enfants ?", "la situation familiale"],
    ["Candidate sans enfants", "la situation familiale"],
    ["Nous cherchons une femme", "le sexe, le genre ou l’orientation sexuelle"],
    ["Marié ou célibataire", "la situation familiale"],
    ["Mobilité et situation de famille", "la situation familiale"],
    ["Grossesse", "la grossesse"],
    ["Projet de maternité", "la grossesse"],
    ["Santé", "la santé ou le handicap"],
    ["État de santé", "la santé ou le handicap"],
    ["Votre handicap", "la santé ou le handicap"],
    ["Disponibilité, santé", "la santé ou le handicap"],
    ["Religion", "la religion"],
    ["Pratique religieuse", "la religion"],
    ["Opinions politiques", "les opinions politiques"],
    ["Appartenance syndicale", "l’appartenance syndicale"],
    ["Êtes-vous syndiqué ?", "l’appartenance syndicale"],
    ["Orientation sexuelle", "le sexe, le genre ou l’orientation sexuelle"],
    ["Sexe", "le sexe, le genre ou l’orientation sexuelle"],
    ["Photo", "la photo ou l’apparence"],
    ["Apparence physique", "la photo ou l’apparence"],
  ])("refuses %s", (text, topic) => {
    expect(sensitiveTopic(text)).toBe(topic);
  });

  it.each([
    "Santé au travail",
    "Hygiène, santé et sécurité",
    "Santé, sécurité, environnement",
    "Gestion des âges",
    "Expérience en milieu hospitalier",
    "Expérience en service maternité",
    "Suivi de grossesse",
    "Expérience auprès des personnes âgées",
    "Plus de 10 ans d’expérience",
    "Plus de 20 ans dans le métier",
    "Garde d’enfants de moins de 3 ans",
    "Animation auprès d’enfants",
    "Accompagnement du handicap",
    "Nous cherchons une femme de chambre",
    "Nous recherchons un homme toutes mains",
    "Référent handicap",
    "Gestion des arrêts maladie",
    "Gestion des arrêts de travail en paie",
    "Dossiers de divorce",
    "Droit de la famille",
    "Origine des produits",
    "Connaissance des appellations d’origine",
    "Politique commerciale",
    "Relations avec les syndicats",
    "Dialogue social",
    "Syndic de copropriété",
    "Retouche photo",
    "Vie privée et RGPD",
    "Permis B",
    "Maîtrise de l’accentuation",
    "Port de charges",
    "Prétentions salariales",
    "Disponibilité",
    "Travail conjoint avec la production",
    "Maternité, bloc opératoire",
    "Physique, chimie",
    "Taille, tonte et élagage",
    "Profil de plus de 20 ans d’expérience",
  ])("accepts %s", (text) => {
    expect(sensitiveTopic(text)).toBeNull();
  });

  it("removes only the sentences about a forbidden subject", () => {
    expect(withoutSensitive("Conduite de ligne. Âge limite : 35 ans. Travail en équipe.")).toBe(
      "Conduite de ligne. Travail en équipe.",
    );
    expect(withoutSensitive("Candidat de moins de 30 ans")).toBeNull();
    expect(withoutSensitive(null)).toBeNull();
  });
});
