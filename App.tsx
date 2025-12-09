import React, { useState, useRef, ChangeEvent } from 'react';
import { SparkScene } from './components/Sparks';
import { Music, Upload, Play, Pause } from 'lucide-react';

const App: React.FC = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');

  // Refs for audio processing
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);

  // Initialize Audio Context on user interaction (first play)
  const initAudioContext = () => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      audioContextRef.current = new AudioContextClass();
      
      if (audioRef.current) {
        analyserRef.current = audioContextRef.current.createAnalyser();
        analyserRef.current.fftSize = 256; // Defines resolution of frequency data
        
        sourceRef.current = audioContextRef.current.createMediaElementSource(audioRef.current);
        sourceRef.current.connect(analyserRef.current);
        analyserRef.current.connect(audioContextRef.current.destination);
      }
    } else if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
  };

  const handleFileUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
      setFileName(file.name);
      setIsPlaying(false);
      
      // Clean up old object URL if exists
      return () => URL.revokeObjectURL(url);
    }
  };

  const togglePlay = () => {
    if (!audioUrl) return;

    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      initAudioContext();
      audioRef.current?.play().then(() => {
        setIsPlaying(true);
      }).catch(err => console.error("Playback failed:", err));
    }
  };

  return (
    <div className="relative w-full h-screen bg-neutral-950 overflow-hidden flex flex-col items-center">
      
      {/* 3D Canvas Layer */}
      <SparkScene analyserRef={analyserRef} />

      {/* Main Content Layer (Z-Indexed above Canvas) */}
      <div className="relative z-10 w-full h-full flex flex-col items-center justify-center pointer-events-none">
        
        {/* Header / Audio Controls */}
        <div className="p-6 bg-neutral-900/60 backdrop-blur-md border border-neutral-800/50 rounded-2xl shadow-2xl flex flex-col items-center gap-4 pointer-events-auto max-w-md w-full mx-4 transition-all duration-300 hover:bg-neutral-900/80">
          <div className="flex items-center gap-3 w-full">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-400">
              <Music size={24} />
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-lg font-bold text-white truncate">
                {fileName || "Select a track"}
              </h1>
              <p className="text-xs text-neutral-400 uppercase tracking-wider">
                Rhythm Rain
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 w-full">
            <label className="flex-1 cursor-pointer group">
              <input 
                type="file" 
                accept="audio/*" 
                className="hidden" 
                onChange={handleFileUpload} 
              />
              <div className="h-12 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 rounded-xl flex items-center justify-center gap-2 transition-colors text-sm font-medium text-neutral-300 group-hover:text-white">
                <Upload size={18} />
                <span>Upload MP3</span>
              </div>
            </label>

            <button
              onClick={togglePlay}
              disabled={!audioUrl}
              className={`h-12 w-12 rounded-xl flex items-center justify-center transition-all ${
                !audioUrl 
                  ? 'bg-neutral-800 text-neutral-600 cursor-not-allowed' 
                  : isPlaying 
                    ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-lg shadow-amber-500/20' 
                    : 'bg-white hover:bg-neutral-200 text-black shadow-lg shadow-white/10'
              }`}
            >
              {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
            </button>
          </div>
          
          <audio 
            ref={audioRef} 
            src={audioUrl || ''} 
            onEnded={() => setIsPlaying(false)}
            crossOrigin="anonymous"
          />
        </div>

        <div className="mt-8 text-neutral-600 text-xs font-mono tracking-widest opacity-50">
           AUDIO VISUALIZER
        </div>
      </div>
    </div>
  );
};

export default App;
