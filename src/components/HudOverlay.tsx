import {
  BatteryCharging,
  Cpu,
  Pause,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { CHASSIS_SPECS, HudSnapshot, WEAPON_SPECS } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onOpenWorkshop: () => void;
  onPause: () => void;
}

export function HudOverlay({
  hud,
  muted,
  onToggleMute,
  onOpenWorkshop,
  onPause,
}: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const dashReady = hud.dashCooldown <= 0.05;
  const empReady = hud.empCooldown <= 0.05;
  const chassis = CHASSIS_SPECS[hud.activeChassis];
  const weapon = WEAPON_SPECS[hud.activeWeapon];

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4">
      {/* Top Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Robot Vitals & Active Mission */}
        <div className="flex flex-col gap-2.5 max-w-[310px]">
          <div className="bg-[#0b1222]/90 border border-slate-700/80 rounded-lg px-4 py-3">
            <div className="flex items-center justify-between gap-4 text-xs mb-1.5">
              <span className="font-display font-bold text-white">
                {chassis.name} · {weapon.name}
              </span>
              <span className="font-mono-num font-bold text-slate-100">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>

            <div className="h-2.5 w-full rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  hpPct <= 30
                    ? 'bg-rose-500'
                    : hpPct <= 60
                    ? 'bg-amber-400'
                    : 'bg-emerald-400'
                }`}
                style={{ width: `${hpPct}%` }}
              />
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
              <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 rounded px-2 py-1">
                <span className="text-slate-300">Dash [Shift]</span>
                <span
                  className={`font-mono-num font-semibold ${
                    dashReady ? 'text-cyan-300' : 'text-slate-400'
                  }`}
                >
                  {dashReady ? 'Ready' : `${hud.dashCooldown.toFixed(1)}s`}
                </span>
              </div>
              <div className="flex items-center justify-between bg-slate-900/90 border border-slate-800 rounded px-2 py-1">
                <span className="text-slate-300">EMP [Q]</span>
                <span
                  className={`font-mono-num font-semibold ${
                    empReady ? 'text-amber-300' : 'text-slate-400'
                  }`}
                >
                  {empReady ? 'Ready' : `${hud.empCooldown.toFixed(1)}s`}
                </span>
              </div>
            </div>
          </div>

          {/* Active Mission */}
          <div className="bg-[#0b1222]/90 border border-slate-700/80 rounded-lg px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-cyan-300">
                {hud.missionTitle}
              </span>
              <span className="font-mono-num text-slate-200">
                {hud.missionProgressText}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400 leading-snug">
              {hud.missionDescription}
            </p>
          </div>
        </div>

        {/* Top-Center: Zone & Boss Bar */}
        <div className="hidden md:flex flex-col items-center gap-2.5">
          <div className="bg-[#0b1222]/90 border border-slate-700/80 rounded-lg px-5 py-2 text-center">
            <div className="font-display font-bold text-sm text-white">
              {hud.zoneName}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Secrets {hud.secretsFound.length}/{hud.totalSecrets} · Bosses{' '}
              {hud.defeatedBosses.length}/4
            </div>
          </div>

          {hud.bossBar && (
            <div className="w-80 bg-[#0b1222]/95 border border-amber-500/60 rounded-lg px-4 py-2.5">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-display font-bold text-amber-300">
                  {hud.bossBar.name}
                </span>
                <span className="font-mono-num text-amber-200">
                  {hud.bossBar.hp} / {hud.bossBar.maxHp}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-sm bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-100"
                  style={{
                    width: `${
                      hud.bossBar.maxHp > 0
                        ? (hud.bossBar.hp / hud.bossBar.maxHp) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.bannerMessage && (
            <div className="bg-cyan-950/95 border border-cyan-400/60 rounded-lg px-4 py-2 text-xs font-medium text-cyan-100">
              {hud.bannerMessage}
            </div>
          )}
        </div>

        {/* Top-Right: Resources & Quick Controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="bg-[#0b1222]/90 border border-slate-700/80 rounded-lg px-4 py-2.5 flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5" title="Scrap Metal">
              <Wrench className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-slate-400">Scrap</span>
              <span className="font-mono-num font-bold text-white">
                {hud.resources.scrap}
              </span>
            </div>
            <div className="flex items-center gap-1.5" title="Batteries">
              <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-slate-400">Batt</span>
              <span className="font-mono-num font-bold text-white">
                {hud.resources.battery}
              </span>
            </div>
            <div className="flex items-center gap-1.5" title="Tech Cores">
              <Cpu className="w-3.5 h-3.5 text-sky-400" />
              <span className="text-slate-400">Tech</span>
              <span className="font-mono-num font-bold text-white">
                {hud.resources.tech}
              </span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenWorkshop}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-400 text-slate-950 font-display font-bold text-xs hover:bg-cyan-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Upgrade / Craft [Tab]</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#0b1222]/90 border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onPause}
              className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#0b1222]/90 border border-slate-700 text-slate-200 hover:bg-slate-800 cursor-pointer"
              aria-label="Pause"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Center Reticle & Contextual Interact Prompt */}
      <div className="flex flex-col items-center justify-center gap-3">
        <div className="w-2.5 h-2.5 rounded-full border border-cyan-300/80 bg-white/40" />
        {hud.interactPrompt && (
          <div className="bg-[#0b1222]/95 border border-cyan-400/70 rounded-lg px-4 py-2 text-xs font-medium text-white">
            Press <strong className="font-mono text-cyan-300">E</strong> ·{' '}
            {hud.interactPrompt}
          </div>
        )}
      </div>

      {/* Bottom Controls Reference Strip */}
      <div className="mx-auto bg-[#0b1222]/85 border border-slate-800 rounded-md px-4 py-1.5 text-[11px] text-slate-300 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span>
          <strong className="font-mono text-slate-100">WASD</strong> Move
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-slate-100">Space</strong> Jump /
          Jetpack
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-cyan-300">Shift</strong> Dash
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-cyan-300">L-Click / F</strong> Fire
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-amber-300">Q / R-Click</strong> EMP
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-slate-100">
            Click Screen / Arrows
          </strong>{' '}
          Aim Camera
        </span>
      </div>
    </div>
  );
}
