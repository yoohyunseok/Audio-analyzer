export interface ChordTimestamp {
  id: string;
  chord: string;
  startTime: number; // in seconds
  endTime: number; // in seconds
}

export interface AudioTrack {
  id: string;
  name: string;
  key: string;
  bpm: number;
  timeSignature: string;
  description: string;
  duration: number; // in seconds
  chords: ChordTimestamp[];
  frequencyPattern: 'jazz' | 'techno' | 'folky' | 'classical';
}

export interface GeminiAnalysis {
  tonalFeel: string;
  improvisationScale: string;
  chordTips: string;
  mixingAdvice: string;
  creativeIdeas: string[];
}
