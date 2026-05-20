import React, { useEffect, useRef } from 'react';
import { ChordTimestamp } from '../types';

interface ChordTimelineProps {
  chords: ChordTimestamp[];
  activeChordId: string | null;
  duration: number;
  onSeek: (time: number) => void;
}

export default React.memo(function ChordTimeline({
  chords,
  activeChordId,
  duration,
  onSeek
}: ChordTimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const formatTime = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const activeChord = activeChordId ? chords.find(c => c.id === activeChordId) : null;

  useEffect(() => {
    if (activeChord) {
      const activeEl = document.getElementById(`chord-segment-${activeChord.id}`);
      if (activeEl) {
        activeEl.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'center'
        });
      }
    }
  }, [activeChord?.id]);

  return (
    <div className="glass-panel rounded-xl p-4 flex flex-col overflow-hidden shrink-0 border border-slate-800 bg-slate-900/40 font-sans">
      <div className="font-mono text-[9px] font-bold text-slate-500 mb-3 px-1 uppercase tracking-widest select-none">
        CHORD PROGRESSION TIMELINE
      </div>

      {/* Horizontal scrollable timeline sequence */}
      <div ref={containerRef} className="flex-grow flex gap-3 overflow-x-auto items-center px-1 pb-1 scrollbar-thin">
        {chords.map((c) => {
          // Check if active based on playhead position
          const isActive = c.id === activeChordId;

          return (
            <button
              id={`chord-segment-${c.id}`}
              key={c.id}
              onClick={() => onSeek(c.startTime)}
              className={`shrink-0 w-32 h-16 rounded-lg text-left p-3 border relative overflow-hidden group cursor-pointer transition-all ${
                isActive
                  ? 'border-cyan-400 bg-cyan-950/20 shadow-[0_0_12px_rgba(34,211,238,0.22)]'
                  : 'border-slate-800/80 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-950/60'
              }`}
            >
              {/* Soft glow highlight on group hover or active state */}
              <div className={`absolute inset-0 bg-cyan-400/5 transition-opacity duration-300 ${
                isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`} />

              <div className="flex flex-col justify-between h-full relative z-10">
                <div className={`font-sans font-bold text-base tracking-tight leading-none ${
                  isActive ? 'text-cyan-400 text-glow-cyan' : 'text-slate-200'
                }`}>
                  {c.chord}
                </div>
                
                <div className="font-mono text-[10px] text-slate-500 font-medium tracking-tight">
                  {formatTime(c.startTime)} - {formatTime(c.endTime)}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
});
