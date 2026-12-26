// Fonction Vercel : transforme une phrase en voix ElevenLabs.
// Variables à régler dans Vercel (Settings, Environment Variables) :
//   ELEVENLABS_API_KEY  ta clé ElevenLabs (jamais dans le code)
//   VOIX_CODE           un code que tu inventes, à taper une fois dans l'app
const VOICES = { hugo: '3Tp5mYhT9wrfnry9pzvV', simon: 'mvhJVdVoTWVUtL4keT7W', lea: 'KSyQzmsYhFbuOhqj1Xxv', clara: 'glDtoWIoIgk38YbycCwG' };
const TON = {
  calm: { stability: 0.5, similarity_boost: 0.75, style: 0.2, speed: 1 },
  nav: { stability: 0.6, similarity_boost: 0.75, style: 0.1, speed: 1.05 },
  fun: { stability: 0.4, similarity_boost: 0.75, style: 0.4, speed: 1.03 },
  hype: { stability: 0.25, similarity_boost: 0.75, style: 0.75, speed: 1.1 },
};
const no = (status, msg) => new Response(msg, { status, headers: { 'cache-control': 'no-store' } });
export async function GET(req) {
  const key = process.env.ELEVENLABS_API_KEY, code = process.env.VOIX_CODE;
  if (!key || !code) return no(503, 'Voix studio non configurée');
  if (req.headers.get('x-code') !== code) return no(401, 'Code incorrect');
  const q = new URL(req.url, 'https://x').searchParams, text = q.get('t');
  if (!text) return no(200, 'ok');
  const id = VOICES[q.get('v')], ton = TON[q.get('m')];
  if (!id || !ton || text.length > 400) return no(400, 'Demande invalide');
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}?output_format=mp3_44100_64`, {
    method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: 'eleven_flash_v2_5', language_code: 'fr', voice_settings: { ...ton, use_speaker_boost: true } }),
  });
  if (!r.ok) { console.error('ElevenLabs', r.status, (await r.text()).slice(0, 300)); return no(502, 'ElevenLabs a refusé la demande'); }
  return new Response(r.body, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=31536000, immutable' } });
}
