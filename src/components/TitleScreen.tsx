import { Play, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  highScore: number;
  muted: boolean;
  onPlay: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  highScore,
  muted,
  onPlay,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#060913]/75 backdrop-blur-sm p-6">
      <div className="w-full max-w-2xl bg-[#0D1426]/95 border border-slate-700/70 rounded-xl shadow-2xl p-8 md:p-10">
        {/* Header bar with High Score & Sound Toggle */}
        <div className="flex items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div className="flex items-center gap-3 text-sm text-slate-300">
            <span className="text-slate-400">High Score</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono-num font-bold text-cyan-300">
              {highScore.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900/90 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
            aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
          >
            {muted ? (
              <>
                <VolumeX className="w-4 h-4 text-rose-400" />
                <span>Muted</span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 text-cyan-400" />
                <span>Sound On</span>
              </>
            )}
          </button>
        </div>

        {/* Title & Premise */}
        <div className="py-7">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
            Neon Drift Vanguard
          </h1>
          <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-xl">
            Sprint, double-jump, and phase-dash through escalating cyber-arena
            waves. Read enemy attack telegraphs, chain combos, and clear the
            deck with charged shockwaves.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onPlay}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-lg tracking-wide hover:bg-cyan-300 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>Play</span>
            </button>
            <span className="text-sm text-slate-400">
              Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-xs text-slate-200">Enter</kbd> or{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-xs text-slate-200">Space</kbd> to start
            </span>
          </div>
        </div>

        {/* Concise Controls Guide */}
        <div className="pt-6 border-t border-slate-800">
          <h2 className="text-sm font-semibold text-slate-200 mb-4">
            Controls
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Move &amp; Drop Platform</span>
              <span className="font-mono text-xs text-slate-100 whitespace-nowrap">
                A / D · Arrows · S
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Jump &amp; Double-Jump</span>
              <span className="font-mono text-xs text-slate-100 whitespace-nowrap">
                W · Up · Space
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Phase Dash (Invulnerable)</span>
              <span className="font-mono text-xs text-cyan-300 whitespace-nowrap">
                Shift · L · Right-Click
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Energy Blaster</span>
              <span className="font-mono text-xs text-cyan-300 whitespace-nowrap">
                Left-Click · J
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Charged Shockwave</span>
              <span className="font-mono text-xs text-amber-300 whitespace-nowrap">
                K · E
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-400">Pause Game</span>
              <span className="font-mono text-xs text-slate-100 whitespace-nowrap">
                Esc · P
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
