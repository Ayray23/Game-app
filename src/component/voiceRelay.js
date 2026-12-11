import workletUrl from './voiceCapture.worklet.js?url&no-inline';

export async function createVoiceRelay(context, stream, transmit) {
  await context.audioWorklet.addModule(workletUrl);
  const input = context.createMediaStreamSource(stream);
  const capture = new AudioWorkletNode(context, 'voice-capture');
  const silence = context.createGain();
  silence.gain.value = 0;
  input.connect(capture).connect(silence).connect(context.destination);
  let nextTime = 0;
  capture.port.onmessage = event => {
    if (stream.getAudioTracks().some(track => track.enabled)) transmit(event.data);
  };
  return {
    play(frame) {
      if (!(frame instanceof ArrayBuffer) || frame.byteLength !== 5120) return;
      const samples = new Int16Array(frame);
      const buffer = context.createBuffer(1, samples.length, 16000);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) channel[i] = samples[i] / 32768;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      if (nextTime > context.currentTime + 0.6) return;
      nextTime = Math.max(nextTime, context.currentTime + 0.015);
      source.start(nextTime);
      nextTime += buffer.duration;
    },
    close() {
      capture.port.onmessage = null;
      capture.port.close();
      input.disconnect();
      capture.disconnect();
      silence.disconnect();
    }
  };
}
