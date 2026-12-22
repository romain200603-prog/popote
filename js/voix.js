// Lire une étape à voix haute, avec la voix française de l'appareil.
const synthese = window.speechSynthesis;
export const peutLire = !!synthese && 'SpeechSynthesisUtterance' in window;

let lecture = 0;
let phrase = null; // gardée ici : sans cela, certains navigateurs l'oublient avant la fin

/** Une voix de l'appareil, plutôt qu'une voix qui passe par internet. Sans elle, le navigateur choisit. */
function voix() {
  const V = synthese.getVoices().filter(v => /^fr[-_]FR/i.test(v.lang) && v.localService);
  return V.find(v => v.default) || V.find(v => /audrey|aur[ée]lie|marie|thomas|denise|julie|hortense/i.test(v.name)) || null;
}

/** parle(oui) : appelée quand la voix commence, et quand elle se tait. */
export function lireTout(texte, parle = () => {}) {
  if (!peutLire) return;
  taire();
  const tour = lecture;
  phrase = new SpeechSynthesisUtterance(texte);
  phrase.lang = 'fr-FR';
  phrase.rate = 0.95;
  const v = voix();
  if (v) phrase.voice = v;
  phrase.onstart = () => { if (tour === lecture) parle(true); };
  phrase.onend = phrase.onerror = () => { if (tour === lecture) parle(false); };
  synthese.speak(phrase);
}

export function taire() {
  lecture += 1;
  if (peutLire) synthese.cancel();
}
