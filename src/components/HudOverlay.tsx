import { Pause, Shield, Volume2, VolumeX, Zap } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
}

export function HudOverlay({
  hud,
  muted,
  onToggleMute,
  onPause,
}: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const shieldPct = Math.max(
    0,
    Math.min(100, (hud.shield / hud.maxShield) * 100)
  );
  const dashReady = hud.dashCooldown <= 0.01;
  const dashProgress =
    1 - Math.min(1, hud.dashCooldown / hud.dashMaxCooldown);

  const shockReady = hud.shockwaveCooldown <= 0.01;
  const shockProgress =
    1 - Math.min(1, hud.shockwaveCooldown / hud.shockwaveMaxCooldown);

  const comboPct =
    hud.combo > 0
      ? Math.max(0, Math.min(100, (hud.comboTimer / hud.comboMaxTimer) * 100))
      : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-5">
      {/* Top HUD Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-4">
          {/* Left: Vitality & Ability Cooldowns */}
          <div className="flex flex-col gap-2.5 bg-[#0A101F]/85 backdrop-blur-sm border border-slate-700/70 rounded-lg px-4 py-3 min-w-[260px] sm:min-w-[300px]">
            {/* Health Row */}
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-slate-200">Health</span>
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

            {/* Shield Row */}
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <div className="h-1.5 flex-1 rounded-sm bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{ width: `${shieldPct}%` }}
                />
              </div>
              <span className="font-mono-num text-[11px] text-sky-300 w-10 text-right">
                {hud.shield}
              </span>
            </div>

            {/* Dash & Shockwave Cooldowns */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-slate-800/90">
              {/* Dash */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium">
                    Dash <span className="text-slate-500 font-mono">Shift</span>
                  </span>
                  <span
                    className={`font-mono-num font-semibold ${
                      dashReady ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                  >
                    {dashReady ? 'Ready' : `${hud.dashCooldown.toFixed(1)}s`}
                  </span>
                </div>
                <div className="h-1.5 rounded-sm bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${
                      dashReady ? 'bg-cyan-400' : 'bg-cyan-700'
                    }`}
                    style={{ width: `${dashProgress * 100}%` }}
                  />
                </div>
              </div>

              {/* Shockwave */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-300 font-medium inline-flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-300" />
                    Wave <span className="text-slate-500 font-mono">K/E</span>
                  </span>
                  <span
                    className={`font-mono-num font-semibold ${
                      shockReady ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {shockReady
                      ? 'Ready'
                      : `${hud.shockwaveCooldown.toFixed(1)}s`}
                  </span>
                </div>
                <div className="h-1.5 rounded-sm bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${
                      shockReady ? 'bg-amber-400' : 'bg-amber-700/80'
                    }`}
                    style={{ width: `${shockProgress * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Center: Wave & Remaining Hostiles */}
          <div className="hidden md:flex flex-col items-center bg-[#0A101F]/85 backdrop-blur-sm border border-slate-700/70 rounded-lg px-5 py-2.5">
            <div className="flex items-center gap-2.5 text-sm">
              <span className="font-display font-bold text-white">
                Wave {hud.wave}
              </span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-300">{hud.sectorName}</span>
            </div>
            <div className="mt-0.5 text-xs text-slate-400 font-mono-num">
              Hostiles Remaining: {hud.enemiesRemaining}
            </div>
          </div>

          {/* Right: Score, Combo & Utility Actions */}
          <div className="flex items-start gap-2.5">
            <div className="flex flex-col items-end bg-[#0A101F]/85 backdrop-blur-sm border border-slate-700/70 rounded-lg px-4 py-2.5 min-w-[180px]">
              <div className="flex items-baseline gap-3">
                <span className="text-xs text-slate-400">Score</span>
                <span className="font-mono-num text-xl font-bold text-white">
                  {hud.score.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                <span className="md:hidden font-semibold text-slate-200">
                  W{hud.wave}
                </span>
                <span className="md:hidden text-slate-600">·</span>
                <span>Best</span>
                <span className="font-mono-num text-cyan-300">
                  {hud.highScore.toLocaleString()}
                </span>
              </div>

              {/* Combo Multiplier */}
              {hud.combo > 0 && (
                <div className="w-full mt-2 pt-1.5 border-t border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-amber-300 font-semibold">
                      {hud.combo} Hit Combo
                    </span>
                    <span className="font-mono-num font-bold text-amber-300">
                      x{hud.multiplier}
                    </span>
                  </div>
                  <div className="mt-1 h-1 w-full rounded-sm bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400"
                      style={{ width: `${comboPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="pointer-events-auto flex flex-col gap-2">
              <button
                type="button"
                onClick={onPause}
                className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#0A101F]/90 border border-slate-700/70 text-slate-200 hover:bg-slate-800 hover:border-slate-500 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
                aria-label="Pause game"
                title="Pause (Esc / P)"
              >
                <Pause className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="flex items-center justify-center w-10 h-10 rounded-lg bg-[#0A101F]/90 border border-slate-700/70 text-slate-200 hover:bg-slate-800 hover:border-slate-500 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                title={muted ? 'Unmute audio' : 'Mute audio'}
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-cyan-400" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mini-Boss Health Bar */}
        {hud.bossName && (
          <div className="mx-auto w-full max-w-lg bg-[#0A101F]/90 border border-amber-500/50 rounded-lg px-4 py-2">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-display font-bold text-amber-300">
                {hud.bossName}
              </span>
              <span className="font-mono-num text-amber-200">
                {hud.bossHp} / {hud.bossMaxHp}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-sm bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-100"
                style={{
                  width: `${
                    hud.bossMaxHp > 0 ? (hud.bossHp / hud.bossMaxHp) * 100 : 0
                  }%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls Reference Bar */}
      <div className="mx-auto bg-[#0A101F]/75 backdrop-blur-sm border border-slate-800/80 rounded-md px-4 py-1.5 text-[11px] text-slate-300 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
        <span>
          <strong className="font-mono text-slate-100">A / D / Arrows</strong> Move
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-slate-100">W / Space</strong> Jump &amp; Double-Jump
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-slate-100">S</strong> Drop
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-cyan-300">Shift / R-Click</strong> Dash
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-cyan-300">L-Click / J</strong> Shoot
        </span>
        <span aria-hidden="true" className="text-slate-600">
          ·
        </span>
        <span>
          <strong className="font-mono text-amber-300">K / E</strong> Shockwave
        </span>
      </div>
    </div>
  );
}
