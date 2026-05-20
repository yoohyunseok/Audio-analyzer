import React, { useEffect, useRef, useState } from 'react';
import { AudioTrack, ChordTimestamp } from './types';
import SpectralWaveform from './components/SpectralWaveform';
import AudioControls from './components/AudioControls';
import ChordTimeline from './components/ChordTimeline';
import { DAWPolySynth } from './utils/synth';
import { Music, Volume2, VolumeX, Sparkles } from 'lucide-react';

function generateChords(
  trackId: string,
  bpm: number,
  chordsProgression: string[],
  beatsPerChord: number,
  targetDurationSeconds: number
): ChordTimestamp[] {
  const secondsPerBeat = 60 / bpm;
  const chordDuration = secondsPerBeat * beatsPerChord;
  const chordsCount = Math.ceil(targetDurationSeconds / chordDuration);
  const chords: ChordTimestamp[] = [];
  
  for (let i = 0; i < chordsCount; i++) {
    const startTime = parseFloat((i * chordDuration).toFixed(3));
    const endTime = parseFloat(Math.min(targetDurationSeconds, (i + 1) * chordDuration).toFixed(3));
    const chord = chordsProgression[i % chordsProgression.length];
    chords.push({
      id: `${trackId}_ch_${i}`,
      chord,
      startTime,
      endTime
    });
  }
  
  return chords;
}

const PRESET_TRACKS: AudioTrack[] = [
  {
    id: "1",
    name: "C Minor Chillwave Loop",
    key: "C Minor",
    bpm: 128.0,
    timeSignature: "4/4",
    description: "Deep analog chillwave synth session emphasizing warm lowpass modulation on structural minor chords.",
    duration: 180, // Exactly 3 minutes
    frequencyPattern: 'jazz',
    chords: generateChords("1", 128.0, ["Cm7", "Fm9", "G7alt", "Cm7", "Abmaj7"], 8, 180)
  },
  {
    id: "2",
    name: "Neon Cyberpunk Anthem",
    key: "F# Minor",
    bpm: 140.0,
    timeSignature: "4/4",
    description: "Thumping modular synth bassline with metallic elements and sharp frequency resonance.",
    duration: 180, // Exactly 3 minutes
    frequencyPattern: 'techno',
    chords: generateChords("2", 140.0, ["F#m", "Dmaj7", "Bm7", "C#7"], 8, 180)
  },
  {
    id: "3",
    name: "Golden Hour Acoustic",
    key: "G Major",
    bpm: 95.0,
    timeSignature: "4/4",
    description: "Warm organic acoustic simulation of dynamic chords with light phasing and soft delay effects.",
    duration: 180, // Exactly 3 minutes
    frequencyPattern: 'folky',
    chords: generateChords("3", 95.0, ["G", "Em7", "Cadd9", "D"], 8, 180)
  }
];

const TransportTimeDisplay = ({ timeRef }: { timeRef: React.MutableRefObject<number> }) => {
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let anim: number;
    const update = () => {
      if (spanRef.current) {
        const val = timeRef.current;
        const mins = Math.floor(val / 60);
        const secs = Math.floor(val % 60);
        const ms = Math.floor((val % 1) * 100);
        spanRef.current.textContent = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;
      }
      anim = requestAnimationFrame(update);
    };
    anim = requestAnimationFrame(update);
    return () => cancelAnimationFrame(anim);
  }, [timeRef]);

  return <span ref={spanRef}>00:00:00</span>;
};

export default function App() {
  const [tracks] = useState<AudioTrack[]>(PRESET_TRACKS);
  const [activeTrackIndex, setActiveTrackIndex] = useState(0);
  const activeTrack = tracks[activeTrackIndex];

  // Transport and audio configuration states
  const [isPlaying, setIsPlaying] = useState(false);
  const currentTimeRef = useRef(0);
  const [activeChordId, setActiveChordId] = useState<string | null>(null);
  const activeChordIdRef = useRef<string | null>(null);
  
  const [isLooping, setIsLooping] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [isMuted, setIsMuted] = useState(false); // Mutes the browsers synthesizer sounds

  // Tempo Playback speed controls
  const [tempoFactor, setTempoFactor] = useState(1.0);

  // A-B Segment loop repeats
  const [useABLoop, setUseABLoop] = useState(false);
  const [loopStart, setLoopStart] = useState(0);
  const [loopEnd, setLoopEnd] = useState(12);

  const synthRef = useRef<DAWPolySynth | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const playTimerRef = useRef<number | null>(null);
  const lastTickTimeRef = useRef<number>(0);

  // Establish standard loop boundaries when active song changes
  useEffect(() => {
    setLoopStart(0);
    setLoopEnd(activeTrack.duration);
    currentTimeRef.current = 0;
    setActiveChordId(null);
    activeChordIdRef.current = null;
  }, [activeTrackIndex, activeTrack.duration]);

  // Initialize synthesizer engine safely
  const getSynth = (): DAWPolySynth => {
    if (!synthRef.current) {
      synthRef.current = new DAWPolySynth();
      const node = synthRef.current.getAnalyserNode();
      setAnalyser(node);
    }
    return synthRef.current;
  };

  // Detect active chord at specific playhead time offset
  const getActiveChord = (time: number): ChordTimestamp | null => {
    return activeTrack.chords.find((c) => time >= c.startTime && time < c.endTime) || null;
  };

  const activeChord = activeChordId ? activeTrack.chords.find(c => c.id === activeChordId) : null;

  // Playback ticking controller
  useEffect(() => {
    if (isPlaying) {
      lastTickTimeRef.current = performance.now();
      
      const tick = () => {
        const now = performance.now();
        // Calculate raw real elapsed seconds, factored by user tempo speed
        const delta = (now - lastTickTimeRef.current) / 1000;
        lastTickTimeRef.current = now;

        let nextTime = currentTimeRef.current + delta * tempoFactor;

        // Process loop mechanics
        if (useABLoop) {
          if (nextTime >= loopEnd || nextTime < loopStart) {
            nextTime = loopStart;
          }
        } else {
          if (nextTime >= activeTrack.duration) {
            if (isLooping) {
              nextTime = 0;
            } else {
              setIsPlaying(false);
              getSynth().stopActiveNotes();
              currentTimeRef.current = activeTrack.duration;
              return;
            }
          }
        }

        currentTimeRef.current = nextTime;

        // Dynamically play appropriate synth chords based on current playhead progression
        const chord = getActiveChord(nextTime);
        
        if (chord?.id !== activeChordIdRef.current) {
          activeChordIdRef.current = chord?.id || null;
          setActiveChordId(chord?.id || null);
        }

        if (chord && !isMuted) {
          getSynth().playChord(chord.chord, false);
        } else {
          getSynth().stopActiveNotes();
        }

        playTimerRef.current = requestAnimationFrame(tick);
      };

      playTimerRef.current = requestAnimationFrame(tick);
    } else {
      if (playTimerRef.current) {
        cancelAnimationFrame(playTimerRef.current);
        playTimerRef.current = null;
      }
      if (synthRef.current) {
        synthRef.current.stopActiveNotes();
      }
    }

    return () => {
      if (playTimerRef.current) {
        cancelAnimationFrame(playTimerRef.current);
      }
    };
  }, [isPlaying, activeTrackIndex, isLooping, isMuted, tempoFactor, useABLoop, loopStart, loopEnd, activeTrack.duration]);

  // Clean oscillators when active indexes change or mute status flips
  useEffect(() => {
    if (synthRef.current) {
      synthRef.current.stopActiveNotes();
    }
    if (isPlaying && activeChord && !isMuted) {
      getSynth().playChord(activeChord.chord, true);
    }
  }, [activeTrackIndex, isMuted, isPlaying]);

  const handleTogglePlay = () => {
    const hostSynth = getSynth();
    if (!isPlaying) {
      setIsPlaying(true);
      if (activeChord && !isMuted) {
        hostSynth.playChord(activeChord.chord, true);
      }
    } else {
      setIsPlaying(false);
      hostSynth.stopActiveNotes();
    }
  };

  const handleSeek = (time: number) => {
    // Keep seek targets within A-B repeat region if active
    let targetTime = time;
    if (useABLoop) {
      targetTime = Math.max(loopStart, Math.min(loopEnd, time));
    }
    currentTimeRef.current = targetTime;
    
    const newChord = getActiveChord(targetTime);
    if (newChord?.id !== activeChordIdRef.current) {
      activeChordIdRef.current = newChord?.id || null;
      setActiveChordId(newChord?.id || null);
    }

    if (isPlaying) {
      if (newChord && !isMuted) {
        getSynth().playChord(newChord.chord, true);
      } else {
        getSynth().stopActiveNotes();
      }
    }
  };

  const handlePrevTrack = () => {
    setActiveTrackIndex((prev) => (prev > 0 ? prev - 1 : tracks.length - 1));
  };

  const handleNextTrack = () => {
    setActiveTrackIndex((prev) => (prev < tracks.length - 1 ? prev + 1 : 0));
  };

  const handleSetLoopStart = () => {
    const roundedTime = parseFloat(currentTimeRef.current.toFixed(2));
    const safeStart = Math.min(roundedTime, loopEnd - 0.5);
    setLoopStart(Math.max(0, safeStart));
  };

  const handleSetLoopEnd = () => {
    const roundedTime = parseFloat(currentTimeRef.current.toFixed(2));
    const safeEnd = Math.max(roundedTime, loopStart + 0.5);
    setLoopEnd(Math.min(activeTrack.duration, safeEnd));
  };

  const handleResetABLoop = () => {
    setLoopStart(0);
    setLoopEnd(activeTrack.duration);
  };

  const formatTransportTime = (val: number) => {
    const mins = Math.floor(val / 60);
    const secs = Math.floor(val % 60);
    const ms = Math.floor((val % 1) * 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen flex flex-col font-sans antialiased text-slate-150 bg-[#0b1326] relative overflow-x-hidden">
      
      {/* Dynamic Digital Header NavBar */}
      <nav className="fixed top-0 left-0 w-full z-50 flex justify-between items-center px-6 md:px-10 py-3.5 bg-slate-950/80 backdrop-blur-md border-b border-slate-800/60 shadow-sm">
        <div className="flex items-center gap-8">
          <div className="font-header-logo text-xl md:text-2xl font-bold tracking-tighter text-cyan-400 text-glow-cyan flex items-center gap-2">
            <Music className="w-5 h-5 md:w-6 md:h-6 text-cyan-400 stroke-[2.5]" />
            Audio Analyzer
          </div>
          {/* Removed My Library link */}
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-3.5">
          {/* Real-time Synth Mute/Volume controller */}
          <button
            id="synth-sound-toggler"
            onClick={() => setIsMuted(!isMuted)}
            className={`p-2.5 rounded-full border transition-all cursor-pointer ${
              isMuted 
                ? 'border-slate-850 bg-slate-950/20 text-slate-500' 
                : 'border-cyan-500/30 bg-cyan-500/5 text-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.15)]'
            }`}
            title={isMuted ? "Unmute Live Synth Pad" : "Mute Live Synth Pad"}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </nav>

      {/* Main Core Grid Desktop View */}
      <main className="flex-grow flex flex-col md:flex-row pt-24 px-6 md:px-10 pb-10 gap-6 max-w-[1440px] mx-auto w-full">
        
        {/* Left Side: DAW player controllers */}
        <AudioControls 
          isPlaying={isPlaying}
          onTogglePlay={handleTogglePlay}
          onPrevTrack={handlePrevTrack}
          onNextTrack={handleNextTrack}
          isLooping={isLooping}
          onToggleLoop={() => setIsLooping(!isLooping)}
          zoom={zoom}
          onZoomChange={(v) => setZoom(v)}
          activeTrack={activeTrack}
          availableTracks={tracks}
          onSelectTrack={(tr) => {
            const idx = tracks.findIndex(t => t.id === tr.id);
            if (idx !== -1) {
              setActiveTrackIndex(idx);
            }
          }}
          
          // Tempo speeds config
          tempoFactor={tempoFactor}
          onTempoChange={(factor) => setTempoFactor(factor)}

          // A-B configurations
          useABLoop={useABLoop}
          onToggleABLoop={() => setUseABLoop(!useABLoop)}
          loopStart={loopStart}
          loopEnd={loopEnd}
          onSetLoopStart={handleSetLoopStart}
          onSetLoopEnd={handleSetLoopEnd}
          onResetABLoop={handleResetABLoop}
        />

        {/* Right Column: High-performance visualizers */}
        <section className="flex-grow flex flex-col gap-6 min-w-0">
          
          {/* Main Visualizer Area */}
          <div className="glass-panel rounded-xl p-5 md:p-6 flex flex-col flex-grow relative border border-slate-800 bg-slate-900/40 select-none">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-sans font-semibold text-lg text-slate-200 tracking-tight flex items-center gap-2">
                Spectral Analysis
              </h3>
              
              {/* Audio timeline tick */}
              <div className="flex items-center gap-2 font-mono text-xs text-slate-300">
                <span className="px-2 py-1 rounded bg-slate-950/60 border border-slate-850 text-[11px] font-semibold tracking-wide text-cyan-400">
                  <TransportTimeDisplay timeRef={currentTimeRef} />
                </span>
                <span className="text-slate-500 font-medium select-none">/</span>
                <span className="text-slate-400 font-medium">
                  {formatTransportTime(activeTrack.duration)}
                </span>
              </div>
            </div>

            {/* Canvas holder */}
            <div className="flex-grow flex flex-col justify-center relative">
              
              {/* Dynamic Overlay Floating Chords matching active interval */}
              <div id="chord-overlay-timeline" className="absolute top-4 left-0 w-full flex justify-center gap-3 px-8 z-20 pointer-events-none select-none text-center">
                {(() => {
                  const activeIdx = activeTrack.chords.findIndex(c => c.id === activeChordId);
                  if (activeIdx === -1) return null;
                  
                  const start = Math.max(0, activeIdx - 2);
                  const end = Math.min(activeTrack.chords.length, activeIdx + 3);
                  const slice = activeTrack.chords.slice(start, end);
                  
                  return slice.map((c) => {
                    const isActive = c.id === activeChordId;
                    return (
                      <div 
                        key={c.id}
                        className={`font-mono text-xs font-bold px-3 py-1.5 rounded-md border backdrop-blur-sm transition-all duration-300 ${
                          isActive
                            ? 'text-cyan-400 bg-cyan-950/45 border-cyan-400/80 shadow-[0_0_12px_rgba(34,211,238,0.3)] scale-110 font-bold z-10'
                            : 'text-slate-400 bg-slate-950/25 border-slate-800/40 opacity-50 scale-95'
                        }`}
                      >
                        {c.chord}
                      </div>
                    );
                  });
                })()}
              </div>

              {/* High precision canvas visualizer supporting AB markers */}
              <SpectralWaveform 
                isPlaying={isPlaying}
                currentTimeRef={currentTimeRef}
                duration={activeTrack.duration}
                zoom={zoom}
                chords={activeTrack.chords}
                frequencyPattern={activeTrack.frequencyPattern}
                analyserNode={analyser}
                onSeek={handleSeek}
                loopStart={loopStart}
                loopEnd={loopEnd}
                useABLoop={useABLoop}
              />
            </div>
          </div>

          {/* Chord sequence timeline strip */}
          <ChordTimeline 
            chords={activeTrack.chords}
            activeChordId={activeChordId}
            duration={activeTrack.duration}
            onSeek={handleSeek}
          />

        </section>
      </main>

      {/* Visual Workspace footer */}
      <footer className="w-full py-6 px-6 md:px-10 flex flex-col md:flex-row justify-between items-center gap-4 mt-auto bg-slate-950 border-t border-slate-850/25">
        <div className="font-sans font-bold text-[#b4c3e2] text-sm tracking-tight flex items-center gap-1.5">
          <Music className="w-4 h-4 text-cyan-400" />
          Audio Analyzer
        </div>
        
        <div className="flex gap-5 text-[11px] font-mono tracking-wider">
          <a href="#" className="text-slate-500 hover:text-cyan-400 transition-colors">PRIVACY POLICY</a>
          <a href="#" className="text-slate-500 hover:text-cyan-400 transition-colors">TERMS OF SERVICE</a>
          <a href="#" className="text-slate-500 hover:text-cyan-400 transition-colors">TECHNICAL SUPPORT</a>
        </div>
        
        <div className="font-mono text-[10px] text-slate-500 tracking-wide">
          © 2026 Audio Analyzer. Precision Engineering for Sound.
        </div>
      </footer>
    </div>
  );
}
