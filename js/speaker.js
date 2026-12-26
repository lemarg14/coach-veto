// Deux voix possibles :
// - téléphone : synthèse d'iOS. Elle a sa propre session audio : iOS baisse la musique puis la remonte.
// - studio : phrases ElevenLabs via /api/voix. Safari ne sait pas baisser la musique pour un
//   fichier audio ; mode "duck" = une synthèse muette tourne en parallèle pour déclencher la baisse,
//   mode "pause" = la musique est coupée le temps de la phrase. À choisir après essai sur l'iPhone.
// Sans réseau ou si le studio tarde, la voix du téléphone prend le relais.
const MOOD = { calm: { rate: 1, pitch: 1, volume: 1 }, nav: { rate: 1.03, pitch: 1, volume: 1 }, fun: { rate: 1.04, pitch: 1.1, volume: 1 }, hype: { rate: 1.12, pitch: 1.3, volume: 1 } };
export const VOICES = { hugo: 'Hugo, jeune et punchy', simon: 'Simon, animateur radio', lea: 'Léa, dynamique', clara: 'Clara, chaleureuse' };
const NOVELTY = /Eddy|Flo\b|Grand|Jacques|Reed|Rocko|Sandy|Shelley/;
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
export async function pingStudio(code) {
  try { const r = await fetch('/api/voix', { headers: { 'x-code': code || '' }, signal: AbortSignal.timeout(6000) }); return r.ok ? 'ok' : r.status === 401 ? 'code' : 'off'; } catch { return navigator.onLine ? 'off' : 'net'; }
}
export class Speaker {
  constructor() { this.q = []; this.cur = null; this.last = null; this.voiceName = null; this.mode = 'tel'; this.studio = 'hugo'; this.code = ''; this.audio = null; this.fail = 0; this.synth = window.speechSynthesis; }
  voices() {
    const s = v => (v.lang.replace('_', '-') === 'fr-FR' ? 0 : 1) + (NOVELTY.test(v.name) ? 2 : 0);
    return (this.synth?.getVoices() || []).filter(v => /^fr/i.test(v.lang)).sort((a, b) => s(a) - s(b));
  }
  // À appeler pendant un appui : iOS n'autorise l'audio qu'à partir de là
  unlock() {
    if (this.mode === 'tel' || !this.audio) return;
    try { if (navigator.audioSession) navigator.audioSession.type = this.mode === 'duck' ? 'transient' : 'transient-solo'; } catch { }
    this.audio.src = SILENCE; this.audio.play().catch(() => { }); this.fail = 0;
  }
  clip(m) {
    if (this.mode === 'tel' || !this.audio || this.fail >= 3 || !navigator.onLine) return null;
    const u = `/api/voix?v=${this.studio}&m=${m.mood}&t=${encodeURIComponent(m.text)}`;
    return fetch(u, { headers: { 'x-code': this.code }, signal: AbortSignal.timeout(8000) }).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { this.fail = 0; return URL.createObjectURL(b); }).catch(() => { this.fail++; return null; });
  }
  say(m) { // { text, mood, prio, ttl }
    const x = { ...m, exp: Date.now() + (m.ttl || 8) * 1000 }; x.snd = this.clip(x);
    this.q.push(x); this.q.sort((a, b) => b.prio - a.prio);
    if (m.prio >= 2) this.q = this.q.filter(y => y.prio > 0); // une consigne chasse le bavardage
    if (this.cur && m.prio >= 3 && this.cur.prio < 3) { this.hush(); setTimeout(() => this.next(), 60); } // un virage coupe la parole
    else this.next();
  }
  async next() {
    if (this.cur) return;
    let m; do { m = this.q.shift(); } while (m && m.exp < Date.now());
    if (!m) return;
    this.cur = this.last = m;
    if (m.snd) {
      const url = await Promise.race([m.snd, new Promise(r => setTimeout(r, m.prio >= 3 ? 1500 : 3000, null))]);
      if (this.cur !== m) return;
      if (url) return this.play(m, url);
    }
    this.speak(m);
  }
  done(m) { if (this.cur !== m) return; clearTimeout(m.w); this.cur = null; setTimeout(() => this.next(), 150); }
  utter(text, mood, volume) {
    const u = new SpeechSynthesisUtterance(text); u.lang = 'fr-FR'; Object.assign(u, MOOD[mood] || MOOD.calm); if (volume != null) u.volume = volume;
    const v = this.voices().find(x => x.voiceURI === this.voiceName); if (v) u.voice = v;
    return u;
  }
  speak(m) {
    if (!this.synth) return this.done(m);
    const u = m.u = this.utter(m.text, m.mood); u.onend = u.onerror = () => this.done(m);
    m.w = setTimeout(() => { this.synth.cancel(); this.done(m); }, 4000 + m.text.length * 110); // Safari oublie parfois "onend"
    this.synth.speak(u);
  }
  play(m, url) {
    const a = this.audio, end = () => { if (this.cur !== m) return; a.onended = a.onerror = null; if (this.mode === 'duck') this.synth?.cancel(); a.removeAttribute('src'); a.load(); URL.revokeObjectURL(url); this.done(m); };
    a.src = url; a.onended = end; a.onerror = () => { a.onended = a.onerror = null; if (this.cur === m) this.speak(m); };
    m.w = setTimeout(end, 5000 + m.text.length * 130);
    if (this.mode === 'duck' && this.synth) { m.u = this.utter(m.text + ' ' + m.text, 'calm', 0); this.synth.speak(m.u); }
    a.play().catch(() => { if (this.cur !== m) return; clearTimeout(m.w); this.synth?.cancel(); this.speak(m); });
  }
  hush() { const c = this.cur; this.cur = null; if (c) clearTimeout(c.w); if (this.audio && this.mode !== 'tel') { this.audio.onended = this.audio.onerror = null; this.audio.pause(); } this.synth?.cancel(); }
  repeat() { if (this.last) this.say({ ...this.last, prio: 2, ttl: 10 }); }
  stop() { this.q = []; this.hush(); }
}
