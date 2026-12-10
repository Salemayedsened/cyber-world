import { ArrowRight, Play, RotateCcw, Home } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface WaveClearModalProps {
  hud: HudSnapshot;
  onNextWave: () => void;
}

export function WaveClearModal({ hud, onNextWave }: WaveClearModalProps) {
  const noHitBonus = hud.waveDamageTaken === 0;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#060913]/70 backdrop-blur-sm p-6">
      <div className="w-full max-w-md bg-[#0D1426]/95 border border-cyan-500/40 rounded-xl shadow-2xl p-7">
        <div className="text-xs font-medium text-cyan-300 mb-1">
          Wave {hud.wave} Complete · {hud.sectorName}
        </div>
        <h2 className="font-display text-3xl font-bold text-white">
          Sector Cleared
        </h2>

        <div className="mt-6 grid grid-cols-2 gap-4 py-4 border-y border-slate-800 text-sm">
          <div>
            <div className="text-slate-400">Enemies Defeated</div>
            <div className="font-mono-num text-xl font-bold text-white mt-0.5">
              {hud.waveKills}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Current Score</div>
            <div className="font-mono-num text-xl font-bold text-cyan-300 mt-0.5">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Hull Restored</div>
            <div className="font-mono-num text-base font-semibold text-emerald-400 mt-0.5">
              +20 HP
            </div>
          </div>
          <div>
            <div className="text-slate-400">No-Hit Bonus</div>
            <div
              className={`font-mono-num text-base font-semibold mt-0.5 ${
                noHitBonus ? 'text-amber-300' : 'text-slate-500'
              }`}
            >
              {noHitBonus ? '+300' : '0'}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onNextWave}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-base hover:bg-cyan-300 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <span>Next Wave</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <div className="text-center text-xs text-slate-400">
            Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-slate-200">Enter</kbd> or{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-slate-200">Space</kbd> to continue
          </div>
        </div>
      </div>
    </div>
  );
}

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitleMenu: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onTitleMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#060913]/75 backdrop-blur-sm p-6">
      <div className="w-full max-w-sm bg-[#0D1426]/95 border border-slate-700 rounded-xl shadow-2xl p-7">
        <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
        <p className="mt-1 text-sm text-slate-400">
          Press Esc or P to resume combat.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-base hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Resume</span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Run</span>
          </button>
          <button
            type="button"
            onClick={onTitleMenu}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-transparent border border-slate-800 text-slate-300 font-medium text-sm hover:bg-slate-900 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>Title Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudSnapshot;
  isNewHighScore: boolean;
  onRetry: () => void;
  onTitleMenu: () => void;
}

export function GameOverModal({
  hud,
  isNewHighScore,
  onRetry,
  onTitleMenu,
}: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#060913]/80 backdrop-blur-sm p-6">
      <div className="w-full max-w-md bg-[#0D1426]/95 border border-rose-500/40 rounded-xl shadow-2xl p-7">
        <div className="text-xs font-medium text-rose-400 mb-1">
          {isNewHighScore ? 'New High Score Achieved' : 'Run Ended'}
        </div>
        <h2 className="font-display text-3xl font-bold text-white">
          Game Over
        </h2>

        <div className="mt-6 grid grid-cols-2 gap-4 py-4 border-y border-slate-800 text-sm">
          <div>
            <div className="text-slate-400">Final Score</div>
            <div className="font-mono-num text-2xl font-bold text-white mt-0.5">
              {hud.score.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-slate-400">High Score</div>
            <div className="font-mono-num text-2xl font-bold text-cyan-300 mt-0.5">
              {hud.highScore.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Wave Reached</div>
            <div className="font-mono-num text-base font-semibold text-slate-200 mt-0.5">
              Wave {hud.wave}
            </div>
          </div>
          <div>
            <div className="text-slate-400">Total Kills</div>
            <div className="font-mono-num text-base font-semibold text-slate-200 mt-0.5">
              {hud.totalKills}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onRetry}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-base hover:bg-cyan-300 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Retry</span>
          </button>
          <button
            type="button"
            onClick={onTitleMenu}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 font-medium text-sm hover:bg-slate-800 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>Title Menu</span>
          </button>
          <div className="text-center text-xs text-slate-400">
            Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-slate-200">R</kbd> or{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 font-mono text-slate-200">Enter</kbd> to retry instantly
          </div>
        </div>
      </div>
    </div>
  );
}
