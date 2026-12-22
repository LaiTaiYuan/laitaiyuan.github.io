// Plucked notes synthesised on the fly, for the stacking game and the keys on
// the 3D desk. The audio context is only made when the first note is asked
// for, which is always inside a tap or a key press.
export function createSynth(volume = 0.2) {
  let audio: AudioContext | null = null;
  let out: GainNode | null = null;
  const ready = () => {
    if (!audio) {
      const Context =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Context) return null;
      audio = new Context();
      out = audio.createGain();
      out.gain.value = volume;
      out.connect(audio.destination);
    }
    if (audio.state === "suspended") void audio.resume();
    return audio;
  };
  return {
    ready,
    note(
      frequency: number,
      delay: number,
      length: number,
      type: "sine" | "triangle",
      peak: number,
    ) {
      const context = ready();
      if (!context || !out) return;
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      oscillator.connect(gain).connect(out);
      oscillator.start(start);
      oscillator.stop(start + length + 0.05);
    },
    close() {
      void audio?.close();
      audio = null;
    },
  };
}
