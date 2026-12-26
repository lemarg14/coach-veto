// Toutes les phrases du coach. {x} = valeur insérée. Ajoute ou modifie librement :
// le coach pioche au hasard sans répéter tant que la liste n'est pas épuisée.
// mood : calm (posé), nav (guidage), fun (léger), hype (il hausse le ton)
export const PHRASES = {
  start: { mood: 'fun', t: [
    "C'est parti ! {km} kilomètres au programme, {asc} mètres de dénivelé. Séance du jour : {session}. On commence tranquille.",
    "GPS calé, jambes branchées. Aujourd'hui : {session}, sur {km} kilomètres. Les dix premières minutes, tu te retiens. Oui, même si ça démange.",
    "On y va ! {km} kilomètres et {asc} mètres à grimper. Séance : {session}. Je m'occupe du chemin, tu t'occupes des pédales."] },
  wind_head: { mood: 'calm', t: [
    "Info vent : {w} kilomètres heure, plutôt de face au départ. Ne regarde pas trop ta vitesse, je corrige mes consignes en fonction."] },
  wind_tail: { mood: 'fun', t: [
    "Vent de {w} kilomètres heure, plutôt dans le dos au départ. Profite, mais garde des forces : il faudra bien rentrer."] },

  // ---- Guidage
  turn_far: { mood: 'nav', t: ["Dans {m} mètres, {dir}."] },
  turn_near: { mood: 'nav', t: ["{Dir}."] },
  turn_near_then: { mood: 'nav', t: ["{Dir}, puis {dir2}."] },
  off: { mood: 'nav', t: ["Tu es hors du parcours. Continue prudemment, je recalcule.", "On n'est plus sur le tracé. Pas grave, je cherche un chemin."] },
  rerouted: { mood: 'nav', t: ["C'est bon, nouvel itinéraire trouvé. On rejoint le parcours."] },
  reroute_fail: { mood: 'nav', t: ["Je n'arrive pas à recalculer, sans doute le réseau. Reviens sur la ligne affichée sur la carte."] },
  straight: { mood: 'nav', t: ["C'est tout droit pendant {len}.", "Rien à tourner pendant {len}, suis la route."] },
  back_on: { mood: 'nav', t: ["Te revoilà sur le parcours.", "Et voilà, on est de retour sur la bonne route."] },
  gps_gap: { mood: 'nav', t: ["J'avais perdu le GPS. C'est revenu, on continue."] },

  // ---- Relief
  climb_soon: { mood: 'calm', t: [
    "Une montée arrive dans {m} mètres : {len}, à {g} pour cent de moyenne. Passe un braquet plus souple avant le pied.",
    "Dans {m} mètres, ça grimpe : {len} à {g} pour cent. Commence en dessous de ce que tu crois pouvoir tenir.",
    "Bosse en vue dans {m} mètres. {len}, {g} pour cent. Relâche les épaules et respire par le ventre."] },
  climb_soon_steep: { mood: 'calm', t: [
    "Attention, du sérieux dans {m} mètres : {len} à {g} pour cent. Petit braquet tout de suite, et patience au pied.",
    "Dans {m} mètres, un mur : {len} à {g} pour cent. On ne l'attaque pas, on l'use."] },
  climb_in: { mood: 'calm', t: [
    "Dans cette montée, vise entre {lo} et {hi} au compteur, avec une cadence souple.",
    "Bon rythme dans cette pente : {lo} à {hi}. Assis, mains en haut du guidon, le dos long.",
    "Régulier. Entre {lo} et {hi}, ça suffit. La montée se gagne dans la deuxième moitié."] },
  climb_in_feel: { mood: 'calm', t: [
    "Pente raide : oublie le compteur. Tout à gauche, et un souffle régulier.",
    "Ici la vitesse n'a aucune importance. Le plus petit braquet, le buste vers l'avant, et ça passe."] },
  climb_half: { mood: 'fun', t: [
    "La moitié de la montée est faite. Le plus dur, c'est ce qu'on imagine.",
    "Mi-pente. Si tu peux encore râler, c'est que tu gères bien.",
    "Moitié faite. Relâche la mâchoire, elle ne fait pas avancer le vélo."] },
  climb_end: { mood: 'hype', t: [
    "Allez ! Encore {m} mètres ! Tu ne lâches rien !",
    "Le sommet est là ! {m} mètres ! Pousse, pousse, pousse !",
    "Allez allez allez ! {m} mètres et c'est plié !",
    "On y est presque ! {m} mètres ! Debout sur les pédales si tu veux, mais on va au bout !"] },
  climb_top: { mood: 'fun', t: [
    "Sommet ! Montée avalée en {time}, à {avg} de moyenne. Continue de mouliner, laisse le souffle redescendre.",
    "Et voilà le haut. {gain} mètres de dénivelé en {time}. Une gorgée quand la route est dégagée.",
    "C'est monté ! {time}, {avg} de moyenne. La gravité te doit un service, elle va te le rendre."] },
  descent: { mood: 'calm', t: [
    "Ça descend. Mains en bas du guidon, regard loin, on freine avant le virage.",
    "Descente. Récupère, tourne les jambes sans forcer, et garde les doigts sur les freins.",
    "On redescend. Vitesse raisonnable : je préfère un coach avec un élève entier."] },

  // ---- Conseils d'allure
  // cur = ta vitesse, lo et hi = la fourchette à lire sur le compteur
  too_fast: { mood: 'calm', t: [
    "Tu es à {cur}, c'est un peu trop. L'idéal ici, c'est entre {lo} et {hi}. Relâche un peu.",
    "{cur} au compteur, au-dessus de l'objectif. Redescends entre {lo} et {hi}, garde du jus pour la suite.",
    "Doucement : {cur}, alors qu'on cherche {lo} à {hi}. Tu dois pouvoir parler en phrases complètes."] },
  too_fast_hard: { mood: 'calm', t: [
    "Tu es à {cur}, trop rapide pour tenir jusqu'au bout. Cale-toi entre {lo} et {hi}.",
    "{cur}, c'est généreux, mais au-dessus. Reviens entre {lo} et {hi}, sinon la fin du bloc va te présenter la facture."] },
  too_slow: { mood: 'fun', t: [
    "Tu es à {cur}, il t'en manque un peu. Monte entre {lo} et {hi}.",
    "{cur} au compteur, tu as de la marge. On cherche {lo} à {hi}.",
    "{cur}. Petit coup de mou, ou tu admires le paysage ? L'objectif, c'est {lo} à {hi}."] },
  too_slow_hard: { mood: 'hype', t: [
    "Tu es à {cur}, il faut remonter ! Entre {lo} et {hi} ! C'est maintenant que ça compte !",
    "{cur}, c'est en dessous ! Relance, je veux voir {lo} au compteur !",
    "On ne s'endort pas ! {cur} pour l'instant, objectif {lo} à {hi}, allez !"] },
  on_target: { mood: 'fun', t: [
    "Tu es à {cur}, l'objectif est entre {lo} et {hi}. En plein dedans, ne change rien.",
    "{cur} au compteur, fourchette {lo} à {hi}. C'est bien, garde exactement ça.",
    "{cur}, c'est très propre. Un vrai métronome, avec un casque.",
    "Tu te situes bien : {cur}, pour un objectif de {lo} à {hi}. Vérifie juste que tes épaules sont basses."] },
  warm_ok: { mood: 'calm', t: [
    "Tu es à {cur}, tranquille, et c'est parfait pour s'échauffer. Reste sous {hi}.",
    "{cur} au compteur. Rien ne presse, l'échauffement sert à ça. Plafond à {hi}."] },
  on_target_hard: { mood: 'hype', t: [
    "{cur} ! En plein dans l'objectif ! Tiens ça !",
    "Parfait, {cur} au compteur ! Reste entre {lo} et {hi}, c'est exactement le bon effort !",
    "{cur} ! C'est ça que je veux ! On ne bouge plus !"] },
  back_target: { mood: 'fun', t: [
    "Voilà, {cur}. Là, tu es dans la bonne zone.",
    "Bien corrigé : {cur}, entre {lo} et {hi}. On reste là."] },
  // Mêmes verdicts en montée (g = pente)
  climb_ok: { mood: 'fun', t: [
    "Tu montes à {cur} dans du {g} pour cent. C'est le bon effort, garde ça.",
    "{cur} sur une pente à {g} pour cent : c'est bien dosé. La vitesse paraît faible, elle est normale."] },
  climb_fast: { mood: 'calm', t: [
    "Tu montes à {cur} dans du {g} pour cent, c'est trop fort pour tenir. Redescends vers {lo} à {hi}.",
    "{cur} dans cette pente, tu vas le payer plus haut. Vise {lo} à {hi} et mouline."] },
  climb_slow: { mood: 'fun', t: [
    "Tu montes à {cur}, la pente est à {g} pour cent. Tu peux aller chercher {lo} à {hi}.",
    "{cur} dans du {g} pour cent, il y a de la marge. Essaie {lo} à {hi}."] },
  headwind: { mood: 'calm', t: [
    "Vent de face ici, donc j'ai baissé l'objectif : {lo} à {hi}. Tu es à {cur}. Baisse le buste et garde l'effort.",
    "Le vent fait son intéressant. Coudes fléchis, braquet plus souple. Entre {lo} et {hi}, tu es dans le bon effort. Là, tu es à {cur}."] },

  // ---- Exercices
  brief: { mood: 'calm', t: ["Mode d'emploi. Garde un œil sur ton compteur : je te donne une fourchette de vitesse, et je te dis régulièrement si tu es dedans, au-dessus ou en dessous. Elle change avec la pente et le vent, c'est normal."] },
  b_warm: { mood: 'calm', t: ["Échauffement, {dur}. Braquet souple, jambes qui tournent, tu dois pouvoir chanter. Vise {lo} à {hi} au compteur. Personne n'est obligé d'écouter."] },
  b_steady: { mood: 'calm', t: [
    "Partie en endurance, {dur}. Un effort où tu peux tenir une conversation. Ici, ça donne entre {lo} et {hi} au compteur.",
    "Endurance pour {dur}. C'est là que se construit le moteur, même si ça paraît facile. Entre {lo} et {hi} au compteur."] },
  b_warm_feel: { mood: 'calm', t: ["Échauffement, {dur}. Braquet souple, jambes qui tournent, sans regarder la vitesse pour l'instant."] },
  b_steady_feel: { mood: 'calm', t: ["Partie en endurance, {dur}. À la sensation ici : un effort où tu peux tenir une conversation."] },
  b_free: { mood: 'fun', t: ["À partir d'ici, c'est libre. Roule au plaisir, je te guide et je commente."] },
  b_tempo: { mood: 'calm', t: ["Bloc tempo, {dur}. Tu respires fort, mais tu peux encore lâcher une phrase courte. Vise entre {lo} et {hi} au compteur."] },
  b_tempo_feel: { mood: 'calm', t: ["Bloc tempo, {dur}. À la sensation ici : effort six sur dix, tu peux encore lâcher une phrase courte."] },
  b_threshold_feel: { mood: 'hype', t: ["Bloc {n} sur {tot} ! {dur} au seuil, à la sensation ! Effort huit sur dix, souffle fort mais contrôlé !"] },
  b_threshold: { mood: 'hype', t: [
    "Bloc {n} sur {tot} ! {dur} au seuil ! Vise entre {lo} et {hi} au compteur, et pars progressif !",
    "C'est l'heure ! Bloc {n} sur {tot}, {dur} ! Entre {lo} et {hi} au compteur, le souffle fort mais contrôlé !"] },
  b_vo2: { mood: 'hype', t: [
    "Go ! {dur} à fond contrôlé ! {n} sur {tot} !",
    "Allez, {n} sur {tot} ! {dur} ! On envoie !",
    "Numéro {n} sur {tot} ! C'est parti, {dur} ! Appuie !"] },
  b_sprint: { mood: 'hype', t: ["Sprint {n} sur {tot} ! Si la route est libre, tout ce que tu as ! {dur} !"] },
  b_spin: { mood: 'calm', t: ["Exercice de vélocité, {dur}. Un braquet plus petit, et tu tournes vite, sans rebondir sur la selle. Vise un tour et demi de pédale par seconde."] },
  b_force: { mood: 'calm', t: ["Exercice de force, {dur}. Un braquet plus gros, reste assis, pousse lentement et fort, environ un tour par seconde. Si un genou râle, on arrête tout de suite."] },
  b_oneleg: { mood: 'calm', t: ["Exercice de coup de pédale, {dur}. Les deux pieds restent en place, mais concentre-toi sur la jambe droite, puis la gauche. Imagine que tu racles de la boue sous ta semelle, en bas du cercle."] },
  b_test: { mood: 'hype', t: ["C'est le test ! {dur}, le meilleur effort que tu peux tenir jusqu'au bout ! Vise entre {lo} et {hi} au compteur pour commencer, et surtout ne pars pas trop vite !"] },
  b_test_feel: { mood: 'hype', t: ["C'est le test ! {dur}, le meilleur effort que tu peux tenir jusqu'au bout ! Pars à huit sur dix, et garde de quoi finir !"] },
  b_hills: { mood: 'fun', t: ["À partir de maintenant, chaque bosse est un exercice. On monte fort, on récupère partout ailleurs. Le relief décide, et moi je commente."] },
  b_rest: { mood: 'calm', t: [
    "Récupère, {dur}. Tourne les jambes, souffle long.",
    "On relâche, {dur}. Petit braquet, épaules basses, une gorgée si la route est dégagée.",
    "Repos actif, {dur}. Tu l'as mérité."] },
  b_rest_short: { mood: 'calm', t: ["Relâche, {dur}.", "Souffle, {dur}.", "Tranquille, {dur}."] },
  b_cool: { mood: 'calm', t: ["Retour au calme. On rentre en douceur, petit braquet, on laisse descendre le cœur."] },
  b_wait: { mood: 'calm', t: [
    "Le prochain bloc arrive, mais j'attends un meilleur morceau de route.",
    "Je garde le prochain exercice au chaud, le terrain ne s'y prête pas tout de suite."] },
  half_work: { mood: 'hype', t: [
    "La moitié est faite ! Tu tiens le bon bout, on garde ça !",
    "Mi-parcours du bloc ! Solide ! Continue !",
    "Moitié ! Respire, relâche les mains, et on repart pour l'autre !"] },
  minute_left: { mood: 'hype', t: [
    "Dernière minute ! Allez, on ne lâche rien !",
    "Une minute ! C'est cette minute-là qui te fait progresser !",
    "Encore une minute ! Tu râleras après !"] },
  ten_left: { mood: 'hype', t: ["Dix secondes ! Tout ! Allez !", "Dix secondes ! À fond !", "Encore dix ! Pousse !"] },
  report_ok: { mood: 'fun', t: [
    "Terminé ! {avg} de moyenne sur le bloc, en plein dans l'objectif. Très beau boulot.",
    "Stop ! Bloc réussi : {avg} de moyenne, effort bien dosé. Tes jambes te détestent, ton cœur te remercie."] },
  report_high: { mood: 'fun', t: ["Terminé ! {avg} de moyenne, un peu au-dessus de l'objectif. Costaud, mais pars plus sage au prochain."] },
  report_low: { mood: 'fun', t: ["Terminé ! {avg} de moyenne, un peu en dessous de l'objectif. Aucun drame : si c'était déjà dur, appuie sur trop dur et je règle."] },
  test_done: { mood: 'hype', t: ["Terminé ! Énorme effort ! Le résultat t'attend à l'arrivée ! Maintenant, tu souffles."] },
  session_done: { mood: 'fun', t: ["La séance est bouclée. Le reste, c'est du bonus en endurance.", "Exercices terminés ! Maintenant on roule tranquille et on savoure."] },

  // ---- Vie de la sortie
  km: { mood: 'calm', t: [
    "{km} kilomètres, à {avg} de moyenne. {pace} Arrivée dans environ {eta}.",
    "Point d'étape : {km} kilomètres faits, moyenne {avg}. {pace} Encore {left}, soit à peu près {eta}."] },
  half: { mood: 'fun', t: [
    "Moitié du parcours ! À partir de maintenant, chaque coup de pédale te rapproche de la douche.",
    "On est à la moitié. Tu gères bien, on garde le même sérieux au retour."] },
  drink: { mood: 'calm', t: [
    "Pense à boire deux ou trois gorgées, même sans soif, dès que la route est dégagée.",
    "Petit rappel : le bidon n'est pas décoratif.",
    "Hydratation ! Une gorgée maintenant évite un coup de mou plus tard."] },
  eat: { mood: 'calm', t: [
    "Ça fait un moment qu'on roule. Mange quelque chose, une barre ou une banane. La fringale, on la raconte, on ne la vit pas.",
    "C'est l'heure de manger un petit bout. Avant d'avoir faim, c'est tout le secret."] },
  stop: { mood: 'fun', t: ["Pause détectée. J'arrête le chrono.", "On s'arrête ? Chrono en pause. Je ne juge pas."] },
  go: { mood: 'fun', t: ["C'est reparti, chrono relancé.", "Et on y retourne. Reprends en douceur."] },
  tip: { mood: 'calm', t: [
    "Petit contrôle de posture : coudes souples, épaules basses, mains légères. Tu tiens un guidon, pas une bouée.",
    "Pense à ta cadence. Si les cuisses brûlent, allège le braquet. Si le souffle s'emballe, remets une dent.",
    "Le conseil du moment : change de position toutes les dix minutes. En haut, sur les cocottes, en bas. Ton dos dira merci.",
    "Regarde loin devant. Le vélo va où vont les yeux, et les yeux adorent les nids-de-poule.",
    "Tu veux progresser ? La régularité bat l'héroïsme. Trois sorties moyennes valent mieux qu'un exploit et deux semaines de canapé.",
    "Expire à fond. L'air entrera tout seul, il est bien élevé.",
    "Profite du décor deux secondes. C'est aussi pour ça qu'on a sorti le vélo.",
    "Pédale rond : tu pousses vers l'avant en haut, tu tires vers l'arrière en bas.",
    "Anticipe tes vitesses. On change avant la pente, pas au milieu en priant."] },
  cheer: { mood: 'hype', t: [
    "Allez, belle énergie ! On continue comme ça !",
    "Tu roules fort aujourd'hui ! J'adore !",
    "Ça, c'est du vélo ! Allez !"] },
  easier: { mood: 'calm', t: ["Compris, je baisse l'intensité. Mieux vaut finir avec le sourire."] },
  harder: { mood: 'hype', t: ["Ah, tu en veux plus ? Parfait, je monte le niveau !"] },
  last_km: { mood: 'hype', t: ["Dernier kilomètre ! Tu l'as fait, savoure !", "Plus qu'un kilomètre ! Allez, on finit avec le sourire !"] },
  finish: { mood: 'hype', t: [
    "Arrivée ! {km} kilomètres, {avg} de moyenne ! Bravo, vraiment !",
    "C'est fini ! {km} kilomètres dans les jambes, {avg} de moyenne ! Superbe sortie !"] },
  test_voice: { mood: 'calm', t: ["Salut, c'est ton coach. Si ta musique vient de baisser, tout fonctionne."] },
  test_point: { mood: 'fun', t: ["Tu es à 24, l'objectif est entre 23 et 26. En plein dedans, ne change rien."] },
  test_hype: { mood: 'hype', t: ["Et quand ça grimpe, je parle comme ça ! Allez allez allez ! On ne lâche rien !"] },
};

const bags = {};
export function phrase(key, vars = {}, rnd = Math.random) {
  const p = PHRASES[key];
  if (!p) throw new Error('Phrase inconnue : ' + key);
  if (!bags[key]?.length) bags[key] = p.t.map((_, i) => i);
  const [i] = bags[key].splice(Math.floor(rnd() * bags[key].length), 1);
  const text = p.t[i].replace(/\{(\w+)\}/g, (_, k) => {
    if (vars[k] === undefined) throw new Error(`Variable ${k} manquante pour ${key}`);
    return vars[k];
  });
  return { text: text.charAt(0).toUpperCase() + text.slice(1), mood: p.mood };
}
