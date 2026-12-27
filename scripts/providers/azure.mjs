// Azure Speech text-to-speech REST API.
// https://learn.microsoft.com/azure/ai-services/speech-service/rest-text-to-speech
// Needs AZURE_SPEECH_KEY and AZURE_SPEECH_REGION. Neither is ever written to disk or to the app.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const ssml = (c) => `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${c.lang}"><voice name="${c.voice}"><prosody pitch="${c.pitch}" rate="${c.rate}">${esc(c.text)}</prosody></voice></speak>`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function generate(clips, { save, fail, rpm }) {
  const key = process.env.AZURE_SPEECH_KEY, region = process.env.AZURE_SPEECH_REGION || 'westeurope';
  if (!key) throw new Error('AZURE_SPEECH_KEY is not set. See "Generating the audio" in README.md. No audio was created.');
  const url = `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`;
  for (const c of clips) {
    const started = Date.now();
    try {
      for (let attempt = 1; ; attempt++) {
        const r = await fetch(url, { method: 'POST', body: ssml(c), signal: AbortSignal.timeout(30000), headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'audio-build' } });
        if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); if (b.length < 1000) throw new Error('Azure returned an empty clip'); save(c, b); break; }
        if (r.status === 401 || r.status === 403) { const e = new Error(`Azure refused the key (HTTP ${r.status}). Check the key and that the region is "${region}".`); e.fatal = true; throw e; }
        if (attempt >= 6 || (r.status !== 429 && r.status < 500)) throw new Error(`HTTP ${r.status}`);
        await sleep((Number(r.headers.get('retry-after')) || 5 * attempt) * 1000);
      }
    } catch (e) { if (e.fatal) throw e; fail(c, e); }
    await sleep(Math.max(0, 60000 / rpm - (Date.now() - started)));
  }
}
