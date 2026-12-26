# Coach vélo

Deux écrans, sans base de données ni compte : `index.html` (préparer la sortie sur le laptop) et `ride.html` (le coach sur l'iPhone).

## En ligne
Dépôt GitHub privé relié à Vercel, sans réglage de build : chaque envoi sur GitHub met le site à jour. Le HTTPS est obligatoire pour le GPS de l'iPhone.

## Voix studio (facultatif)
Dans Vercel, Settings puis Environment Variables, ajouter puis redéployer :
- `ELEVENLABS_API_KEY` : ta clé ElevenLabs
- `VOIX_CODE` : un code inventé, à taper une fois dans l'app (il évite qu'un inconnu consomme tes crédits)

Chaque phrase déjà entendue est gardée sur le téléphone et ne coûte plus rien. Les phrases avec des chiffres sont générées à la demande.

## Où modifier quoi
- `js/phrases.js` : tout ce que dit le coach (`mood: 'hype'` = il hausse le ton)
- `js/core.js` : moteur (virages, montées, séances, allure conseillée)
- `js/speaker.js` : voix. La balise `<audio>` ne sert qu'à la voix studio : l'utiliser autrement couperait Spotify.
- `api/voix.js` : passerelle vers ElevenLabs
- `sw.js` : hors connexion. Changer le numéro `cv-2` si la liste des fichiers change.

## Tests
`npm test` (toutes les séances sur un vrai parcours en Suisse Normande), ou `node tests/coach.test.js seuil -v` pour lire tout ce que dit le coach pendant une séance.

## Limites connues
- iPhone verrouillé = GPS coupé. Utiliser le bouton « Poche » (écran noir). Seule une app native lèverait cette limite.
- Watts et « équivalent plat » estimés avec vitesse, pente, poids et vent : utile pour comparer, pas exact.
- Services gratuits utilisés : BRouter (itinéraires, parfois lent), IGN (carte, adresses), Open-Meteo (vent). Les coordonnées du parcours leur sont envoyées.
