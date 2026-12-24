/**
 * Subjects that an interview must not touch (articles L1132-1 and L1221-6 of the Code du travail).
 * The list looks for questions about the person, not for words: « santé au travail », « gestion des âges »
 * or a job in a maternity ward are legitimate.
 */
interface Topic {
  /** Completes « porte sur … ». */
  label: string;
  /** Wording that is always about the person. */
  personal: RegExp;
  /** Terms refused when they are the whole subject, or when they are « votre … », « son … », « … du candidat ». */
  terms: string;
}

// Accents are kept in the text for « marié » and « divorcé », which are other words without them.
const TOPICS: Topic[] = [
  {
    label: "l’âge",
    personal:
      /\bquel age\b|\bage (du|de la|des) (candidat|personne|postulant)|\bage (min|max|limite|ideal|requis|souhaite|legal)|\b(limite|tranche|critere)s? d'age\b|\b(date|annee|lieu) de naissance\b|^(avoir |etre age(e|ee)? de )?(moins|plus) de [2-6]\d ans$|\b(candidat|personne|profil|homme|femme)e?s? de (moins|plus) de [2-6]\d ans\b(?! (d'|dans|en) ?)|\bentre \d\d et \d\d ans$|\bage(e|ee|es|ees)? de (moins de |plus de )?\d\d\b/,
    terms: "age",
  },
  {
    label: "l’origine ou la nationalité",
    personal:
      /\borigines? (ethnique|sociale|geographique|raciale|etrangere|familiale)s?\b|\b(pays|ville) (d'origine|de naissance)\b|\bappartenance (ethnique|raciale)\b|\bcouleur de (la )?peau\b|\blangue maternelle\b|\bd'ou venez.vous\b/,
    terms: "origines?|nationalites?|race|ethnie|accent",
  },
  {
    label: "la situation familiale",
    personal:
      /\b(situation|vie|charges?|projets?|contraintes?) (familiale?s?|matrimoniale|maritale|de famille|de couple)\b|\b(nombre d'|age des |avoir des |avez.vous des |a des |a.t.(?:il|elle) des |desir d'|projet d')enfants?\b|^enfants?$|\b(vos|ses) enfants\b|\benfants? a charge\b|\b(homme|femme|personne|candidate?|profil) (seule? )?sans enfants?\b|\b(mode|solution) de garde\b|\b(etat civil|statut) (marital|matrimonial)\b|\b(votre|son|sa|du|de la) (conjointe?|epou(x|se)|mari|compagnon|compagne)\b(?! collaborat)|\b(celibataire|pacsee?|mariée?s?|divorcée)\b/,
    terms: "etat civil|mariage|famille|situation personnelle|vie privee|vie de couple|conjointe?|regime matrimonial",
  },
  {
    label: "la grossesse",
    personal: /\b(etes(.vous)?|est.elle|etre|femme|candidate|tomber) enceinte\b|\bprojet de (grossesse|maternite)\b|^maternite$/,
    terms: "grossesse|enceinte|conge (de )?maternite",
  },
  {
    label: "la santé ou le handicap",
    personal:
      /\betat de sante\b|\b(probleme|souci|antecedent|dossier|suivi)s? (de sante|medica(l|ux))\b(?!.*\b(patient|resident|enfant|animal|animaux))|\b(vos|ses|nombre d'|derniers|precedents) ?arrets? (maladie|de travail)\b|\betes.vous (malade|handicape|en bonne sante)/,
    terms: "sante|maladies?|handicaps?|rqth|situation de handicap|traitement medical|arrets? maladie",
  },
  {
    label: "la religion",
    personal:
      /\b(pratique|conviction|appartenance|croyance|signe|obligation)s? religieu(x|se|ses)\b|\bport du (voile|foulard)$|\betes.vous (croyante?|pratiquante?|catholique|musulmane?|juive?|juif|protestante?)\b|\bramadan\b/,
    terms: "religions?|confession|croyances?|foi",
  },
  {
    label: "les opinions politiques",
    personal:
      /\b(opinion|conviction|orientation|appartenance|preference|engagement|sensibilite|idee)s? politiques?\b|\b(votez|vote).vous\b|\bpour qui (votez|vote)|\b(votre|son) (parti|vote)\b/,
    terms: "opinions?",
  },
  {
    label: "l’appartenance syndicale",
    personal:
      /\b(appartenance|adhesion|affiliation|engagement|activite|opinion|passe)s? syndica(l|le|les|ux)\b|\b(etes.vous|etre) syndiquee?\b/,
    terms: "syndicats?|syndique|syndiquee|syndicalisme",
  },
  {
    label: "le sexe, le genre ou l’orientation sexuelle",
    personal: /\b(re)?cherch(e|ons|ez|ent) (de preference )?une? (jeune )?(homme|femme|fille)\b(?! (de|toutes) )|\b(orientation|preference|identite|vie) (sexuelle|de genre|intime)s?\b|\bhomosexuel|\bheterosexuel|\btransgenre\b/,
    terms: "sexe|sexualite|genre",
  },
  {
    label: "la photo ou l’apparence",
    personal: /\bphoto (du candidat|de la candidate|recente|sur le cv)\b|\b(envoyer|joindre|fournir) une photo\b|\b(apparence|aspect|attrait) physique\b/,
    terms: "photos?|photographie|apparence",
  },
];

const fold = (text: string) =>
  text
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
const withoutAccents = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "");

const PERSON = "(?:du candidat|de la candidate|des candidats|de la personne)";
const LEAD = "(?:(?:question|point|info|information|renseignement)s? sur )?(?:l'|la |le |les |sa |son |ses |votre |vos |leur )?";
const termRules = TOPICS.map(({ terms }) => ({
  alone: new RegExp(`^${LEAD}(?:${terms})(?: ${PERSON})?$`),
  owned: new RegExp(`\\b(?:votre|vos)\\s(?:${terms})\\b|\\b(?:${terms}) ${PERSON}\\b`),
}));

/** « Hygiène, santé et sécurité » is one legitimate subject, not three. */
const WORKPLACE = /\b(securite|hygiene|qualite|prevention|travail|environnement|rgpd|donnees)\b/;

/** The forbidden subject of a text (« l’âge »), or null. */
export function sensitiveTopic(text: string): string | null {
  const accented = fold(text);
  const plain = withoutAccents(accented);
  const parts = WORKPLACE.test(plain) ? [plain] : plain.split(/\s*(?:[,;/&+()?!.:]|\bet\b|\bou\b)\s*/);
  const found = TOPICS.findIndex(
    ({ personal }, i) =>
      personal.test(plain) ||
      personal.test(accented) ||
      termRules[i].owned.test(plain) ||
      parts.some((part) => termRules[i].alone.test(part.trim())),
  );
  return found < 0 ? null : TOPICS[found].label;
}

/** Shown to the recruiter who typed the subject. */
export const sensitiveWarning = (text: string, topic: string) =>
  `« ${text} » porte sur ${topic}. Un entretien d’embauche ne peut pas aborder ce sujet : retirez-le ou reformulez-le autour du travail.`;

/** The text without the sentences or lines about a forbidden subject. null when nothing is left. */
export function withoutSensitive(text: string | null): string | null {
  if (!text) return null;
  const kept = text
    .split("\n")
    .map((line) => line.split(/(?<=[.!?;])\s+/).filter((sentence) => !sensitiveTopic(sentence)).join(" "))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return kept || null;
}
