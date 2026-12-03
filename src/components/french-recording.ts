import { maxRecordingSeconds, recordingSampleRate } from '@/domain/french-voice';

export async function openRecording(onLimit: () => void) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Microphone indisponible dans ce navigateur.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true } });
  let recorder: MediaRecorder;
  try { recorder = new MediaRecorder(stream); }
  catch (error) { stream.getTracks().forEach(track => track.stop()); throw error; }
  const chunks: Blob[] = [];
  const meter = openInputMeter(stream);
  let timeout: ReturnType<typeof setTimeout> | undefined;
  let cancelled = false;
  const release = () => { clearTimeout(timeout); meter?.close(); stream.getTracks().forEach(track => track.stop()); };
  const finished = new Promise<Blob | null>(resolve => {
    recorder.ondataavailable = event => { if (!cancelled && event.data.size) chunks.push(event.data); };
    recorder.onstop = () => { release(); resolve(cancelled ? null : new Blob(chunks, { type: recorder.mimeType })); };
    recorder.onerror = () => { release(); resolve(null); };
  });
  function stop() { if (recorder.state !== 'inactive') recorder.stop(); }
  try { recorder.start(); }
  catch (error) { release(); throw error; }
  timeout = setTimeout(() => { stop(); onLimit(); }, maxRecordingSeconds * 1000);
  return { stop, finished, inputLevel: meter?.level, cancel: () => { cancelled = true; stop(); release(); } };
}

function openInputMeter(stream: MediaStream) {
  let context: AudioContext | undefined;
  try {
    const audio = new AudioContext();
    context = audio;
    const source = audio.createMediaStreamSource(stream);
    const analyser = audio.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    void audio.resume().catch(() => {});
    return {
      level: () => {
        if (audio.state !== 'running') return 0;
        analyser.getFloatTimeDomainData(samples);
        let power = 0;
        for (const sample of samples) power += sample * sample;
        return Math.min(1, Math.sqrt(power / samples.length) * 3);
      },
      close: () => { if (audio.state !== 'closed') void audio.close().catch(() => {}); },
    };
  } catch {
    if (context) void context.close().catch(() => {});
    return undefined;
  }
}

export async function recordingToWav(blob: Blob) {
  const source = new AudioContext();
  let decoded: AudioBuffer;
  try { decoded = await source.decodeAudioData(await blob.arrayBuffer()); }
  finally { await source.close(); }
  const length = Math.min(maxRecordingSeconds * recordingSampleRate, Math.floor(decoded.duration * recordingSampleRate));
  if (length < recordingSampleRate / 4) throw new Error('Enregistrement trop court.');
  const resampler = new OfflineAudioContext(1, length, recordingSampleRate);
  const audio = resampler.createBufferSource();
  audio.buffer = decoded;
  audio.connect(resampler.destination);
  audio.start();
  const samples = (await resampler.startRendering()).getChannelData(0);
  const wav = new ArrayBuffer(44 + length * 2);
  const view = new DataView(wav);
  for (const [offset, tag] of [[0, 'RIFF'], [8, 'WAVE'], [12, 'fmt '], [36, 'data']] as const) {
    [...tag].forEach((character, index) => view.setUint8(offset + index, character.charCodeAt(0)));
  }
  view.setUint32(4, wav.byteLength - 8, true);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, recordingSampleRate, true);
  view.setUint32(28, recordingSampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  view.setUint32(40, length * 2, true);
  let peak = 0;
  samples.forEach((sample, index) => {
    peak = Math.max(peak, Math.abs(sample));
    view.setInt16(44 + index * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true);
  });
  if (peak < 0.005) throw new Error('Aucun son détecté.');
  return (await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(new Blob([wav], { type: 'audio/wav' }));
  }));
}
