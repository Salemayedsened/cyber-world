import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  hasSave: boolean;
  muted: boolean;
  onContinue: () => void;
  onNewGame: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({
  hasSave,
  muted,
  onContinue,
  onNewGame,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#060a14]/70 p-6">
      <div className="w-full max-w-2xl bg-[#0c1324]/95 border border-slate-700/80 rounded-xl shadow-2xl p-8 md:p-10">
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-800">
          <span className="text-sm font-medium text-cyan-300">
            Small Robot, Giant World
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-900 text-sm font-medium text-slate-200 hover:bg-slate-800 hover:border-slate-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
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

        <div className="py-7">
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white [text-wrap:balance]">
            Cyber World
          </h1>
          <p className="mt-3 text-base text-slate-300 leading-relaxed max-w-xl">
            Navigate towering kitchen counters, garage toolboxes, backyard
            flowerpots, and secret underground pipes as a tiny combat robot.
            Battle rogue machines, gather scrap and tech cores, and craft
            upgrades.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-lg hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>{hasSave ? 'Continue Adventure' : 'Play'}</span>
            </button>

            {hasSave && (
              <button
                type="button"
                onClick={onNewGame}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>New Game</span>
              </button>
            )}
          </div>
        </div>

        <div className="pt-5 border-t border-slate-800">
          <h2 className="text-sm font-semibold text-slate-200 mb-3">
            Controls
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Move Robot</span>
              <span className="font-mono text-xs text-slate-100">W A S D</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Look / Orbit Camera</span>
              <span className="font-mono text-xs text-slate-100">
                Mouse · Arrow Keys
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Jump &amp; Jetpack Boost</span>
              <span className="font-mono text-xs text-slate-100">Space</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Phase Dash (Dodge)</span>
              <span className="font-mono text-xs text-cyan-300">Shift</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Fire Weapon / EMP Nova</span>
              <span className="font-mono text-xs text-cyan-300">
                L-Click · F / Q · R-Click
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Interact / Workshop</span>
              <span className="font-mono text-xs text-amber-300">
                E / Tab · U
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
