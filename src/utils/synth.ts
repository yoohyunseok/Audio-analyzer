// Real-time warm synthesizer pad audio generator using HTML5 Web Audio API

const CHORD_FREQUENCIES: Record<string, number[]> = {
  // Preset C Minor / spectral analysis track
  'Cm7': [130.81, 155.56, 196.00, 233.08, 311.13], // C3, Eb3, G3, Bb3, Eb4
  'Fm9': [174.61, 207.65, 261.63, 311.13, 392.00], // F3, Ab3, C4, Eb4, G4
  'G7alt': [196.00, 246.94, 349.23, 415.30, 466.16], // G3, B3, F4, Ab4, Bb4
  'Abmaj7': [103.83, 130.81, 155.56, 196.00, 261.63], // Ab2, C3, Eb3, G3, C4

  // Cyberpunk Track (F# Minor)
  'F#m': [185.00, 220.00, 277.18, 369.99],
  'Dmaj7': [146.83, 185.00, 220.00, 277.18, 329.63],
  'Bm7': [123.47, 146.83, 185.00, 220.00, 293.66],
  'C#7': [138.59, 174.61, 207.65, 277.18, 311.13],

  // Golden Hour Track (G Major)
  'G': [98.00, 146.83, 196.00, 293.66, 392.00],
  'Em7': [82.41, 146.83, 196.00, 246.94, 329.63],
  'Cadd9': [130.81, 164.81, 196.00, 261.63, 293.66],
  'D': [146.83, 220.00, 293.66, 369.99, 440.00],
  
  // High-fidelity defaults
  'Am7': [110.00, 130.81, 164.81, 196.00, 246.94],
  'Dm7': [146.83, 174.61, 220.00, 261.63, 293.66],
  'G7': [196.00, 246.94, 293.66, 349.23, 392.00],
  'Cmaj7': [130.81, 164.81, 196.00, 246.94, 261.63]
};

export class DAWPolySynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lowpassFilter: BiquadFilterNode | null = null;
  private activeOscillators: { osc: OscillatorNode; gain: GainNode }[] = [];
  private currentPlayingChord: string | null = null;

  constructor() {
    // Audio Context is initialized lazily upon direct user gesture
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioContextClass();
      
      // Master lowpass filter to create a warm retro vibe
      this.lowpassFilter = this.ctx.createBiquadFilter();
      this.lowpassFilter.type = 'lowpass';
      this.lowpassFilter.frequency.setValueAtTime(800, this.ctx.currentTime);
      this.lowpassFilter.Q.setValueAtTime(1.5, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.12, this.ctx.currentTime); // keep volumes moderate and professional

      this.lowpassFilter.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public playChord(chord: string, cleanPrevious = true) {
    this.initCtx();
    if (!this.ctx || !this.lowpassFilter) return;

    if (this.currentPlayingChord === chord && this.activeOscillators.length > 0) {
      return; // Already playing
    }

    if (cleanPrevious || this.currentPlayingChord !== chord) {
      this.stopActiveNotes();
    }

    const freqs = CHORD_FREQUENCIES[chord] || CHORD_FREQUENCIES[chord.trim()] || [130.81, 164.81, 196.00];
    this.currentPlayingChord = chord;

    const now = this.ctx.currentTime;
    
    // Animate filter cutoff lightly over time to create a beautiful movement (phasing effect!)
    if (this.lowpassFilter) {
      this.lowpassFilter.frequency.setValueAtTime(600, now);
      this.lowpassFilter.frequency.exponentialRampToValueAtTime(1200, now + 1.8);
    }

    freqs.forEach((freq, idx) => {
      if (!this.ctx || !this.lowpassFilter) return;
      
      const osc = this.ctx.createOscillator();
      const voiceGain = this.ctx.createGain();

      // Combine Triangle and Sawtooth for analog texture
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      
      // De-tune oscillators slightly for lovely analog chorus thickness
      osc.detune.setValueAtTime(idx * 4 - 8, now);

      // ADSR volume envelope: soft attack
      voiceGain.gain.setValueAtTime(0, now);
      voiceGain.gain.linearRampToValueAtTime(0.18, now + 0.15); // soft start
      voiceGain.gain.exponentialRampToValueAtTime(0.11, now + 0.8); // decay
      
      osc.connect(voiceGain);
      voiceGain.connect(this.lowpassFilter);
      osc.start(now);

      this.activeOscillators.push({ osc, gain: voiceGain });
    });
  }

  public stopActiveNotes() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    
    this.activeOscillators.forEach(({ osc, gain }) => {
      try {
        // Fast release to prevent click pops
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
        setTimeout(() => {
          try { osc.stop(); } catch(e) {}
        }, 120);
      } catch (e) {
        try { osc.stop(); } catch(err) {}
      }
    });
    this.activeOscillators = [];
    this.currentPlayingChord = null;
  }

  public setVolume(volume: number) {
    this.initCtx();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(volume * 0.15, this.ctx.currentTime);
    }
  }

  public close() {
    this.stopActiveNotes();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }

  public getAnalyserNode(): AnalyserNode | null {
    this.initCtx();
    if (!this.ctx || !this.masterGain) return null;
    
    // Create an AnalyserNode to feed real physical feedback to the spectral graphs
    const analyser = this.ctx.createAnalyser();
    analyser.fftSize = 128;
    this.masterGain.connect(analyser);
    return analyser;
  }
}
