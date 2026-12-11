import { Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onResetProgress: () => void;
  onTitleMenu: () => void;
}

export function PauseModal({
  onResume,
  onResetProgress,
  onTitleMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a14]/80 p-6">
      <div className="w-full max-w-sm bg-[#0c1324] border border-slate-700 rounded-xl shadow-2xl p-7">
        <h2 className="font-display text-2xl font-bold text-white">Paused</h2>
        <p className="mt-1 text-sm text-slate-400">
          Progress, resources, and upgrades are saved automatically.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-base hover:bg-cyan-300 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Resume</span>
          </button>
          <button
            type="button"
            onClick={onTitleMenu}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-medium text-sm hover:bg-slate-700 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Title Menu</span>
          </button>
          <button
            type="button"
            onClick={onResetProgress}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-transparent border border-rose-500/40 text-rose-300 font-medium text-sm hover:bg-rose-950/50 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Save Data</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  hud: HudSnapshot;
  onRespawn: () => void;
  onTitleMenu: () => void;
}

export function GameOverModal({
  hud,
  onRespawn,
  onTitleMenu,
}: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a14]/85 p-6">
      <div className="w-full max-w-md bg-[#0c1324] border border-rose-500/50 rounded-xl shadow-2xl p-7">
        <div className="text-xs font-medium text-rose-400 mb-1">
          Chassis Offline · {hud.zoneName}
        </div>
        <h2 className="font-display text-3xl font-bold text-white">
          System Disabled
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          Your collected scrap, batteries, tech cores, and upgrades remain
          intact. Rebuild at the nearest safe point.
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 py-4 border-y border-slate-800 text-xs font-mono-num">
          <div>
            <div className="text-slate-400 font-sans">Enemies</div>
            <div className="text-lg font-bold text-white mt-0.5">
              {hud.enemiesDefeated}
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Bosses</div>
            <div className="text-lg font-bold text-amber-300 mt-0.5">
              {hud.defeatedBosses.length}/4
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Secrets</div>
            <div className="text-lg font-bold text-cyan-300 mt-0.5">
              {hud.secretsFound.length}/{hud.totalSecrets}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onRespawn}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-base hover:bg-cyan-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Rebuild &amp; Continue</span>
          </button>
          <button
            type="button"
            onClick={onTitleMenu}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 font-medium text-sm hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Title Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}

interface VictoryModalProps {
  hud: HudSnapshot;
  onKeepExploring: () => void;
  onTitleMenu: () => void;
}

export function VictoryModal({
  hud,
  onKeepExploring,
  onTitleMenu,
}: VictoryModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a14]/85 p-6">
      <div className="w-full max-w-md bg-[#0c1324] border border-emerald-400/50 rounded-xl shadow-2xl p-7">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-300 mb-2">
          <Trophy className="w-4 h-4" />
          <span>Campaign Complete</span>
        </div>
        <h2 className="font-display text-3xl font-bold text-white">
          Cyber World Secured
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          You conquered the Kitchen, Garage, and Backyard Garden! Continue
          exploring to uncover all 5 secret vaults and defeat the Underground
          Matriarch.
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 py-4 border-y border-slate-800 text-xs font-mono-num">
          <div>
            <div className="text-slate-400 font-sans">Bosses</div>
            <div className="text-lg font-bold text-amber-300 mt-0.5">
              {hud.defeatedBosses.length}/4
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Secrets</div>
            <div className="text-lg font-bold text-cyan-300 mt-0.5">
              {hud.secretsFound.length}/{hud.totalSecrets}
            </div>
          </div>
          <div>
            <div className="text-slate-400 font-sans">Defeated</div>
            <div className="text-lg font-bold text-white mt-0.5">
              {hud.enemiesDefeated}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onKeepExploring}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-base hover:bg-cyan-300 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>Keep Exploring World</span>
          </button>
          <button
            type="button"
            onClick={onTitleMenu}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 font-medium text-sm hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Title Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
