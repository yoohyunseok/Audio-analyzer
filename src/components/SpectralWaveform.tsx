import React, { useEffect, useRef, useState } from 'react';
import { ChordTimestamp } from '../types';

interface SpectralWaveformProps {
  isPlaying: boolean;
  currentTimeRef: React.MutableRefObject<number>;
  duration: number;
  zoom: number;
  chords: ChordTimestamp[];
  frequencyPattern: string;
  analyserNode: AnalyserNode | null;
  onSeek: (time: number) => void;
  loopStart: number;
  loopEnd: number;
  useABLoop: boolean;
}

export default React.memo(function SpectralWaveform({
  isPlaying,
  currentTimeRef,
  duration,
  zoom,
  chords,
  frequencyPattern,
  analyserNode,
  onSeek,
  loopStart,
  loopEnd,
  useABLoop
}: SpectralWaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState<number>(0);

  // Keep references of critical reactive properties close to avoid effect re-triggers!
  const isPlayingRef = useRef(isPlaying);
  const durationRef = useRef(duration);
  const zoomRef = useRef(zoom);
  const chordsRef = useRef(chords);
  const analyserNodeRef = useRef(analyserNode);
  const hoverTimeRef = useRef(hoverTime);
  const hoverXRef = useRef(hoverX);
  const loopStartRef = useRef(loopStart);
  const loopEndRef = useRef(loopEnd);
  const useABLoopRef = useRef(useABLoop);

  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { durationRef.current = duration; }, [duration]);
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { chordsRef.current = chords; }, [chords]);
  useEffect(() => { analyserNodeRef.current = analyserNode; }, [analyserNode]);
  useEffect(() => { hoverTimeRef.current = hoverTime; }, [hoverTime]);
  useEffect(() => { hoverXRef.current = hoverX; }, [hoverX]);
  useEffect(() => { loopStartRef.current = loopStart; }, [loopStart]);
  useEffect(() => { loopEndRef.current = loopEnd; }, [loopEnd]);
  useEffect(() => { useABLoopRef.current = useABLoop; }, [useABLoop]);

  // Generate static wave heights once to keep consistency during zoom & scrolling
  const staticHeightsRef = useRef<number[]>([]);
  if (staticHeightsRef.current.length === 0) {
    const arr = [];
    for (let i = 0; i < 300; i++) {
      const baseVal = Math.sin(i * 0.05) * 20 + Math.cos(i * 0.15) * 10 + 45;
      const noise = Math.random() * 8 - 4;
      arr.push(Math.max(10, Math.min(100, baseVal + noise)));
    }
    staticHeightsRef.current = arr;
  }

  // Handle canvas sizing ONLY when outer dimensions or zoom levels truly transform
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const fitCanvas = () => {
      if (containerRef.current && canvas) {
        const dpr = window.devicePixelRatio || 1;
        const width = containerRef.current.clientWidth * zoom;
        const height = containerRef.current.clientHeight;
        
        // To avoid wipe flicker, only edit canvas metrics if actual dimensions changed
        if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
          canvas.width = width * dpr;
          canvas.height = height * dpr;
          canvas.style.width = `${width}px`;
          canvas.style.height = `${height}px`;
          const ctx = canvas.getContext('2d');
          if (ctx) ctx.scale(dpr, dpr);
        }
      }
    };

    fitCanvas();

    const observer = new ResizeObserver(() => {
      fitCanvas();
    });
    if (containerRef.current) observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
    };
  }, [zoom]);

  // Decoupled continuous rendering animation loop running smoothly at 60 FPS
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let bufLength = analyserNodeRef.current ? analyserNodeRef.current.frequencyBinCount : 64;
    let dataArray = new Uint8Array(bufLength);

    const draw = () => {
      const W = canvas.width / (window.devicePixelRatio || 1);
      const H = canvas.height / (window.devicePixelRatio || 1);

      if (W === 0 || H === 0) {
        animationRef.current = requestAnimationFrame(draw);
        return;
      }

      // Draw background and clear viewport buffer
      ctx.clearRect(0, 0, W, H);

      const cachedChords = chordsRef.current;
      const cachedDuration = durationRef.current;
      const cachedCurrentTime = currentTimeRef.current;
      const cachedIsPlaying = isPlayingRef.current;
      const cachedAnalyserNode = analyserNodeRef.current;
      const cachedHoverTime = hoverTimeRef.current;
      const cachedHoverX = hoverXRef.current;
      const cachedLoopStart = loopStartRef.current;
      const cachedLoopEnd = loopEndRef.current;
      const cachedUseABLoop = useABLoopRef.current;

      // Update native arrays dynamically when source updates
      if (cachedAnalyserNode) {
        if (bufLength !== cachedAnalyserNode.frequencyBinCount) {
          bufLength = cachedAnalyserNode.frequencyBinCount;
          dataArray = new Uint8Array(bufLength);
        }
      }

      // 1. Draw Chord Highlight Regions background
      cachedChords.forEach((c) => {
        const startX = (c.startTime / cachedDuration) * W;
        const endX = (c.endTime / cachedDuration) * W;
        const width = endX - startX;

        const hash = c.chord.charCodeAt(0) + c.chord.charCodeAt(1 || 0);
        const color = hash % 2 === 0 ? 'rgba(34, 211, 238, 0.015)' : 'rgba(168, 85, 247, 0.015)';

        ctx.fillStyle = color;
        ctx.fillRect(startX, 0, width, H);
        
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(startX, 0);
        ctx.lineTo(startX, H);
        ctx.stroke();
      });
      ctx.setLineDash([]); // Reset dash config

      // 2. Compute dynamic frequency buffer values
      if (cachedIsPlaying) {
        if (cachedAnalyserNode) {
          cachedAnalyserNode.getByteFrequencyData(dataArray);
        } else {
          for (let i = 0; i < bufLength; i++) {
            const phase = Date.now() * 0.012;
            const amp = Math.sin(i * 0.2 + phase) * Math.cos(i * 0.1 - phase * 0.5);
            dataArray[i] = Math.max(10, (amp + 1) * 70 + Math.random() * 30);
          }
        }
      } else {
        for (let i = 0; i < bufLength; i++) {
          dataArray[i] = 15 + Math.random() * 5;
        }
      }

      // 3. Draw Audio Spectrum bars
      const cachedHeights = staticHeightsRef.current;
      const totalBars = 95;
      const barSpacing = W / totalBars;
      const centerY = H / 2;

      for (let i = 0; i < totalBars; i++) {
        const x = i * barSpacing;
        const indexMapping = Math.min(bufLength - 1, Math.floor((i / totalBars) * bufLength));
        
        const staticVal = cachedHeights[i % cachedHeights.length] / 100;
        const realVal = cachedIsPlaying ? (dataArray[indexMapping] / 255) * 45 : 4;
        
        const upperHeight = Math.max(3, (staticVal * centerY * 0.6) + realVal * 0.85);
        const lowerHeight = upperHeight * 0.65;

        const isPastPlayhead = x < (cachedCurrentTime / cachedDuration) * W;

        // Draw upper bars (Cyan gradient)
        const gradTop = ctx.createLinearGradient(x, centerY, x, centerY - upperHeight);
        if (isPastPlayhead) {
          gradTop.addColorStop(0, '#06b6d4'); 
          gradTop.addColorStop(1, '#22d3ee'); 
        } else {
          gradTop.addColorStop(0, 'rgba(45, 52, 73, 0.45)');
          gradTop.addColorStop(1, 'rgba(115, 125, 150, 0.2)');
        }
        ctx.fillStyle = gradTop;
        ctx.fillRect(x + 1.2, centerY - upperHeight, barSpacing - 2.4, upperHeight);

        // Draw mirrored bottom bars (electric violet translucent)
        const gradBottom = ctx.createLinearGradient(x, centerY, x, centerY + lowerHeight);
        if (isPastPlayhead) {
          gradBottom.addColorStop(0, 'rgba(168, 85, 247, 0.44)'); 
          gradBottom.addColorStop(1, 'rgba(168, 85, 247, 0.04)');
        } else {
          gradBottom.addColorStop(0, 'rgba(45, 52, 73, 0.25)');
          gradBottom.addColorStop(1, 'rgba(52, 60, 85, 0.05)');
        }
        ctx.fillStyle = gradBottom;
        ctx.fillRect(x + 1.2, centerY, barSpacing - 2.4, lowerHeight);
      }

      // 3.5. Draw A-B Loop highlight overlay if configured
      const ax = (cachedLoopStart / cachedDuration) * W;
      const bx = (cachedLoopEnd / cachedDuration) * W;

      if (cachedUseABLoop) {
        // Draw shaded zone between A and B
        ctx.fillStyle = 'rgba(34, 211, 238, 0.12)';
        ctx.fillRect(ax, 0, bx - ax, H);

        // Draw dashed orange-cyan boundaries
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(ax, 0);
        ctx.lineTo(ax, H);
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx, H);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 1;

        // Draw 'A' and 'B' flag labels at the top
        ctx.fillStyle = '#22d3ee'; // Cyan
        ctx.fillRect(ax - 8, 2, 16, 14);
        ctx.fillStyle = '#060e20';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('A', ax - 2.5, 12);

        ctx.fillStyle = '#a855f7'; // Purple-Violet
        ctx.fillRect(bx - 8, 2, 16, 14);
        ctx.fillStyle = '#060e20';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('B', bx - 2.5, 12);
      } else {
        // Draw fainter inactive A/B bounds to let users know they can define them
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.beginPath();
        ctx.moveTo(ax, 0);
        ctx.lineTo(ax, H);
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx, H);
        ctx.stroke();

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(ax - 8, 2, 16, 14);
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('A', ax - 2.5, 12);

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx - 8, 2, 16, 14);
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 9px monospace';
        ctx.fillText('B', bx - 2.5, 12);
      }

      // 4. Draw seek hover indicator line
      if (cachedHoverTime !== null) {
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.4)';
        ctx.setLineDash([2, 2]);
        ctx.beginPath();
        ctx.moveTo(cachedHoverX, 0);
        ctx.lineTo(cachedHoverX, H);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#171f33';
        ctx.strokeStyle = '#3c494c';
        const formattedHover = formatDuration(cachedHoverTime);
        const textWidth = ctx.measureText(formattedHover).width;
        
        ctx.fillRect(Math.max(2, cachedHoverX - textWidth/2 - 6), H - 24, textWidth + 12, 18);
        ctx.strokeRect(Math.max(2, cachedHoverX - textWidth/2 - 6), H - 24, textWidth + 12, 18);
        ctx.fillStyle = '#8aebff';
        ctx.font = '10px monospace';
        ctx.fillText(formattedHover, Math.max(6, cachedHoverX - textWidth/2), H - 11);
      }

      // 5. Draw real-time vertical pure white playhead line
      const playheadX = (cachedCurrentTime / cachedDuration) * W;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, H);
      ctx.stroke();
      
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1;

      animationRef.current = requestAnimationFrame(draw);
    };

    animationRef.current = requestAnimationFrame(draw);

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, []);

  const formatDuration = (val: number) => {
    const mins = Math.floor(val / 60);
    const secs = Math.floor(val % 60);
    const ms = Math.floor((val % 1) * 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${ms.toString().padStart(2, '0')}`;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const computedPercentage = x / rect.width;
    const targetSecond = Math.max(0, Math.min(duration, computedPercentage * duration));

    setHoverX(x);
    setHoverTime(targetSecond);
  };

  const handleMouseLeave = () => {
    setHoverTime(null);
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const computedPercentage = x / rect.width;
    const seekTarget = Math.max(0, Math.min(duration, computedPercentage * duration));
    onSeek(seekTarget);
  };

  return (
    <div 
      ref={containerRef} 
      className="relative flex-grow h-[200px] w-full min-w-full overflow-x-auto overflow-y-hidden custom-grid-bg bg-slate-950/40 rounded-lg border border-slate-800/40"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleCanvasClick}
        className="block cursor-col-resize h-full min-h-full"
      />
    </div>
  );
});
