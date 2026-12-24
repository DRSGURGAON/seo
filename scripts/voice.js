// Hindi AI voice-over for a video script (Gemini speech). Lines: "Narrator: ..." / "Mover: ..." (docs/voice/<name>.txt).
//   node scripts/voice.js docs/voice/rate-badha.txt [narratorVoice] [moverVoice]   -> voice.wav (24 kHz mono)
import fs from 'node:fs';
const [file, v1 = 'Puck', v2 = 'Algenib'] = process.argv.slice(2);
const key = process.env.GEMINI_API_KEY, API = 'https://generativelanguage.googleapis.com/v1beta/models';
const h = { 'content-type': 'application/json', 'x-goog-api-key': key };
const { models = [] } = await (await fetch(`${API}?pageSize=1000`, { headers: h })).json();
const tts = models.map(m => m.name.replace('models/', '')).filter(n => /tts/.test(n)).filter(n => process.env.ANY_MODEL || n.includes(process.env.TTS || "3.1")).sort((a, b) => /pro/.test(a) - /pro/.test(b) || b.localeCompare(a));
console.log('Speech models:', tts.join(', ') || '(none)');
const body = JSON.stringify({
  contents: [{ parts: [{ text: fs.readFileSync(file, 'utf8') }] }],
  generationConfig: { responseModalities: ['AUDIO'], speechConfig: { multiSpeakerVoiceConfig: { speakerVoiceConfigs: [['Narrator', v1], ['Mover', v2]].map(([speaker, voiceName]) => ({ speaker, voiceConfig: { prebuiltVoiceConfig: { voiceName } } })) } } },
});
for (const m of tts) {
  const r = await fetch(`${API}/${m}:generateContent`, { method: 'POST', headers: h, body });
  const j = await r.json().catch(() => ({}));
  const d = j.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData;
  if (!d) { console.log(m, r.status, (j.error?.message || 'no audio').slice(0, 60), JSON.stringify((j.error?.details || []).flatMap(d => d.violations?.map(v => [v.quotaId, v.quotaValue]) || d.retryDelay || []))); continue; }
  const pcm = Buffer.from(d.data, 'base64'), rate = +(d.mimeType.match(/rate=(\d+)/)?.[1] || 24000), w = Buffer.alloc(44);
  w.write('RIFF', 0); w.writeUInt32LE(36 + pcm.length, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(1, 22);
  w.writeUInt32LE(rate, 24); w.writeUInt32LE(rate * 2, 28); w.writeUInt16LE(2, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(pcm.length, 40);
  fs.writeFileSync('voice.wav', Buffer.concat([w, pcm]));
  console.log(`OK ${m} ${(pcm.length / 2 / rate).toFixed(1)}s`); process.exit(0);
}
process.exit(1);
