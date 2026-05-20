import React, { useState } from 'react';
import { AudioTrack } from '../types';
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  RotateCcw, 
  FileMusic, 
  ChevronDown, 
  Gauge, 
  Repeat, 
  Flag, 
  Sliders 
} from 'lucide-react';

interface AudioControlsProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  isLooping: boolean;
  onToggleLoop: () => void;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  activeTrack: AudioTrack;
  availableTracks: AudioTrack[];
  onSelectTrack: (track: AudioTrack) => void;

  // Tempo Speed variables
  tempoFactor: number;
  onTempoChange: (tempo: number) => void;

  // A-B Loop configurations
  useABLoop: boolean;
  onToggleABLoop: () => void;
  loopStart: number;
  loopEnd: number;
  onSetLoopStart: () => void;
  onSetLoopEnd: () => void;
  onResetABLoop: () => void;
}

const AudioControls = ({
  isPlaying,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  isLooping,
  onToggleLoop,
  zoom,
  onZoomChange,
  activeTrack,
  availableTracks,
  onSelectTrack,
  tempoFactor,
  onTempoChange,
  useABLoop,
  onToggleABLoop,
  loopStart,
  loopEnd,
  onSetLoopStart,
  onSetLoopEnd,
  onResetABLoop
}: AudioControlsProps) => {
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);

  // Traditional speeds
  const TEMPO_PRESETS = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;
  };

  return (
    <aside className="w-full md:w-80 flex flex-col gap-6 shrink-0 font-sans">
      
      {/* 1. Track Picker and Meta Info Card */}
      <div className="relative glass-panel rounded-xl p-5 border border-slate-800 bg-slate-900/40 outline-none select-none">
        
        {/* Decorative Track Serial Tag */}
        <div className="absolute top-4 right-4 text-right">
          <span className="font-mono text-[10px] text-slate-500 font-medium tracking-widest block">
            TRK-{(activeTrack.id || '001').padStart(3, '0')}
          </span>
        </div>

        <h2 className="font-sans font-semibold text-lg text-slate-200 tracking-tight mb-3">Track Selector</h2>
        
        {/* Custom Track Selector Dropdown to match premium DAWs */}
        <div className="relative mb-5">
          <button 
            id="track-select-dropdown"
            onClick={() => setIsSelectorOpen(!isSelectorOpen)}
            className="w-full flex justify-between items-center px-3.5 py-2.5 text-left bg-slate-950/60 hover:bg-slate-950 border border-slate-800 hover:border-cyan-500/50 rounded-lg text-xs font-mono font-medium text-slate-300 transition-all cursor-pointer"
          >
            <span className="truncate flex items-center gap-2">
              <FileMusic className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              {activeTrack.name}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 ml-1 shrink-0" />
          </button>

          {isSelectorOpen && (
            <div className="absolute z-30 left-0 right-0 mt-1 md:mt-1.5 p-1 bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-lg shadow-xl max-h-48 overflow-y-auto">
              {availableTracks.map((tr) => (
                <button
                  key={tr.id}
                  onClick={() => {
                    onSelectTrack(tr);
                    setIsSelectorOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 text-xs font-sans rounded-md transition-colors ${
                    activeTrack.id === tr.id
                      ? 'bg-cyan-500/10 text-cyan-400 font-medium'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  {tr.name} ({tr.bpm} BPM)
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Dynamic Details Stats Grid */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="bg-slate-950/40 p-3.5 rounded-lg border border-slate-800/40 transition-all hover:bg-slate-950/65">
            <div className="font-mono text-[9px] font-semibold text-slate-500 tracking-widest mb-1.5 uppercase select-none">KEY</div>
            <div className="font-sans font-bold text-base text-cyan-400 tracking-tight text-glow-cyan">
              {activeTrack.key}
            </div>
          </div>
          
          <div className="bg-slate-950/40 p-3.5 rounded-lg border border-slate-800/40 transition-all hover:bg-slate-950/65">
            <div className="font-mono text-[9px] font-semibold text-slate-500 tracking-widest mb-1.5 uppercase select-none font-bold">BPM</div>
            <div className="font-sans font-bold text-base text-cyan-400 tracking-tight text-glow-cyan">
              {(activeTrack.bpm * tempoFactor).toFixed(1)}
              {tempoFactor !== 1.0 && (
                <span className="text-[10px] ml-1.5 text-slate-400 font-normal">
                  ({activeTrack.bpm.toFixed(0)})
                </span>
              )}
            </div>
          </div>

          <div className="bg-slate-950/40 p-3.5 rounded-lg border border-slate-800/40 col-span-2 transition-all hover:bg-slate-950/65">
            <div className="font-mono text-[9px] font-semibold text-slate-500 tracking-widest mb-1.5 uppercase select-none">TIME SIGNATURE</div>
            <div className="font-sans font-medium text-sm text-slate-300">
              {activeTrack.timeSignature}
            </div>
          </div>
        </div>

      </div>

      {/* 2. Transport Control Panel */}
      <div className="glass-panel rounded-xl p-5 border border-slate-800 bg-slate-900/40 flex flex-col gap-5">
        <div className="flex justify-between items-center px-2">
          
          {/* Previous Track Trigger */}
          <button 
            id="prev-track"
            aria-label="Previous Track"
            onClick={onPrevTrack}
            className="w-11 h-11 flex items-center justify-center rounded-full border border-slate-800 text-slate-400 hover:border-cyan-500/50 hover:text-cyan-400 bg-slate-950/20 hover:bg-slate-900/50 transition-all cursor-pointer shadow-sm hover:scale-105"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          {/* Core Master Dynamic Play Trigger */}
          <button 
            id="toggle-play"
            aria-label={isPlaying ? "Pause Track" : "Play Track"}
            onClick={onTogglePlay}
            className="w-16 h-16 flex items-center justify-center rounded-full bg-cyan-400 text-slate-950 glow-cyan hover:bg-cyan-300 transition-all hover:scale-105 cursor-pointer active:scale-95"
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 fill-slate-950 text-slate-950" />
            ) : (
              <Play className="w-6 h-6 fill-slate-950 text-slate-950 ml-0.5" />
            )}
          </button>

          {/* Next Track Trigger */}
          <button 
            id="next-track"
            aria-label="Next Track"
            onClick={onNextTrack}
            className="w-11 h-11 flex items-center justify-center rounded-full border border-slate-800 text-slate-400 hover:border-cyan-500/50 hover:text-cyan-400 bg-slate-950/20 hover:bg-slate-900/50 transition-all cursor-pointer shadow-sm hover:scale-105"
          >
            <SkipForward className="w-5 h-5" />
          </button>
        </div>

        {/* Global Loop toggler */}
        <div className="flex justify-center -mb-1">
          <button 
            id="loop-toggle"
            onClick={onToggleLoop} 
            className={`px-4 py-1.5 rounded-lg border flex items-center gap-2 text-xs font-mono font-medium transition-all cursor-pointer ${
              isLooping 
                ? 'bg-cyan-500/15 border-cyan-400 text-cyan-400 font-semibold' 
                : 'border-slate-800 text-slate-500 hover:bg-slate-800/30'
            }`}
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isLooping && !useABLoop ? 'animate-spin' : ''}`} style={{ animationDuration: '3s' }} />
            TRACK LOOP
          </button>
        </div>

        {/* Dynamic Zoom level slider */}
        <div className="pt-2 border-t border-slate-800/60">
          <div className="flex justify-between items-center mb-2">
            <span className="font-mono text-[10px] text-slate-500 font-bold tracking-widest uppercase">ZOOM DEPTH</span>
            <span className="font-mono text-[11px] text-cyan-400 font-bold">{zoom}x</span>
          </div>
          <div className="relative flex items-center">
            <input 
              id="zoom-slider"
              type="range"
              min="1"
              max="8"
              step="1"
              value={zoom}
              onChange={(e) => onZoomChange(Number(e.target.value))}
              className="w-full h-1 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-cyan-400"
            />
          </div>
        </div>

      </div>

      {/* 3. Tempo Speed Adjustments Panel (신규 추가) */}
      <div className="glass-panel rounded-xl p-5 border border-slate-800 bg-slate-900/40 flex flex-col gap-4">
        <div className="flex items-center gap-2 border-b border-slate-800/65 pb-2.5">
          <Gauge className="w-4 h-4 text-cyan-400" />
          <h3 className="font-semibold text-xs text-slate-200 tracking-wider font-mono uppercase">TEMPO PLAY SPEED</h3>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {TEMPO_PRESETS.map((factor) => {
            const isSelected = tempoFactor === factor;
            return (
              <button
                key={factor}
                onClick={() => onTempoChange(factor)}
                className={`py-1.5 rounded-md text-[10px] font-mono font-bold border transition-all cursor-pointer ${
                  isSelected 
                    ? 'bg-cyan-400 text-slate-950 border-cyan-400 glow-cyan' 
                    : 'bg-slate-950/40 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                {factor.toFixed(2)}x
              </button>
            );
          })}
        </div>

        {/* Manual Fine Tuning Slider */}
        <div className="mt-1">
          <div className="flex justify-between items-center mb-2">
            <span className="font-mono text-[9px] text-slate-500 font-bold tracking-widest uppercase">FINE TUNE SPEED</span>
            <span className="font-mono text-[10px] text-cyan-400 font-semibold">{(tempoFactor * 100).toFixed(0)}%</span>
          </div>
          <input 
            type="range"
            min="0.30"
            max="2.50"
            step="0.05"
            value={tempoFactor}
            onChange={(e) => onTempoChange(Number(e.target.value))}
            className="w-full h-1 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
        </div>
      </div>

      {/* 4. A-B Section Loop (구간 반복 기능) Panel (신규 추가) */}
      <div className="glass-panel rounded-xl p-5 border border-slate-800 bg-slate-900/40 flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-slate-800/65 pb-2.5">
          <div className="flex items-center gap-2">
            <Repeat className="w-4 h-4 text-cyan-400" />
            <h3 className="font-semibold text-xs text-slate-200 tracking-wider font-mono uppercase">A-B SECTION LOOP</h3>
          </div>
          
          {/* Main Loop Trigger Switch */}
          <button
            onClick={onToggleABLoop}
            className={`px-2 py-0.5 rounded text-[9px] font-mono font-bold transition-all ${
              useABLoop 
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-400/50' 
                : 'bg-slate-950 text-slate-500 border border-slate-800 hover:text-slate-400'
            }`}
          >
            {useABLoop ? 'ACTIVE' : 'INACTIVE'}
          </button>
        </div>

        {/* Marker feedback details */}
        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
          <div className="bg-slate-950/60 p-2 rounded border border-slate-850">
            <div className="text-[8px] text-slate-500 uppercase tracking-wider mb-1 font-bold">START [MARKER A]</div>
            <div className="text-cyan-400 font-bold">{formatSeconds(loopStart)}</div>
          </div>
          
          <div className="bg-slate-950/60 p-2 rounded border border-slate-850">
            <div className="text-[8px] text-slate-500 uppercase tracking-wider mb-1 font-bold font-bold">END [MARKER B]</div>
            <div className="text-violet-400 font-bold">{formatSeconds(loopEnd)}</div>
          </div>
        </div>

        {/* Fast buttons to configure markers based on current time */}
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={onSetLoopStart}
              className="py-1.5 flex items-center justify-center gap-1.5 bg-slate-950 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-400 rounded-lg font-mono text-[10px] font-semibold transition-all cursor-pointer"
              title="Set current time as Loop Start"
            >
              <Flag className="w-3 h-3 text-cyan-400" />
              SET START A
            </button>

            <button
              onClick={onSetLoopEnd}
              className="py-1.5 flex items-center justify-center gap-1.5 bg-slate-950 border border-slate-800 hover:border-violet-500/40 text-slate-300 hover:text-violet-400 rounded-lg font-mono text-[10px] font-semibold transition-all cursor-pointer"
              title="Set current time as Loop End"
            >
              <Flag className="w-3 h-3 text-violet-400" />
              SET END B
            </button>
          </div>

          <button
            onClick={onResetABLoop}
            className="w-full py-1.5 bg-slate-950 hover:bg-slate-900 text-slate-500 hover:text-slate-300 font-mono text-[9px] uppercase tracking-wider rounded-lg border border-slate-800 transition-colors cursor-pointer"
          >
            RESET LOOP WINDOW
          </button>
        </div>
      </div>

    </aside>
  );
}

export default React.memo(AudioControls);
