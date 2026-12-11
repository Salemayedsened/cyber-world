import { useState } from 'react';
import {
  BatteryCharging,
  Check,
  Compass,
  Cpu,
  Lock,
  Shield,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  CHASSIS_SPECS,
  HudSnapshot,
  Resources,
  RobotChassisId,
  UpgradeLevels,
  WEAPON_SPECS,
  WeaponId,
  ZONE_INFOS,
  ZoneId,
} from '../game/types';

interface UpgradeModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onCraftWeapon: (id: WeaponId) => void;
  onSwitchChassis: (id: RobotChassisId) => void;
  onBuyUpgrade: (key: keyof UpgradeLevels) => void;
  onFastTravel: (zone: ZoneId) => void;
}

type TabKey = 'weapons' | 'upgrades' | 'robots' | 'travel';

function CostLine({
  cost,
  have,
}: {
  cost: Resources;
  have: Resources;
}) {
  return (
    <div className="flex items-center gap-3 text-xs font-mono-num">
      {cost.scrap > 0 && (
        <span
          className={
            have.scrap >= cost.scrap ? 'text-amber-300' : 'text-rose-400'
          }
        >
          {cost.scrap} Scrap
        </span>
      )}
      {cost.battery > 0 && (
        <span
          className={
            have.battery >= cost.battery ? 'text-emerald-300' : 'text-rose-400'
          }
        >
          {cost.battery} Batt
        </span>
      )}
      {cost.tech > 0 && (
        <span
          className={
            have.tech >= cost.tech ? 'text-sky-300' : 'text-rose-400'
          }
        >
          {cost.tech} Tech
        </span>
      )}
    </div>
  );
}

export function UpgradeModal({
  hud,
  onClose,
  onCraftWeapon,
  onSwitchChassis,
  onBuyUpgrade,
  onFastTravel,
}: UpgradeModalProps) {
  const [tab, setTab] = useState<TabKey>('weapons');

  const upgradeDefs: {
    key: keyof UpgradeLevels;
    name: string;
    effect: string;
    max: number;
  }[] = [
    {
      key: 'chassis',
      name: 'Reinforced Chassis',
      effect: '+25 Max HP per tier',
      max: 4,
    },
    {
      key: 'thrusters',
      name: 'Overclocked Thrusters',
      effect: '+10% Move Speed & Jetpack Lift',
      max: 4,
    },
    {
      key: 'amplifier',
      name: 'Plasma Amplifier',
      effect: '+20% All Weapon Damage',
      max: 4,
    },
    {
      key: 'magnet',
      name: 'Magnet & Battery Core',
      effect: 'Wider Pickup Pull & +4 Battery Heal',
      max: 4,
    },
    {
      key: 'empNova',
      name: 'EMP Shockwave Nova',
      effect: 'Larger EMP Blast Radius & Faster Cooldown',
      max: 3,
    },
  ];

  const canAfford = (c: Resources) =>
    hud.resources.scrap >= c.scrap &&
    hud.resources.battery >= c.battery &&
    hud.resources.tech >= c.tech;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060a14]/80 p-5">
      <div className="w-full max-w-3xl bg-[#0c1324] border border-slate-700 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              Cyber Workshop
            </h2>
            <p className="text-xs text-slate-400">
              Craft weapons, upgrade robot systems, or travel to discovered
              zones.
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-3 text-xs font-mono-num bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5">
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Wrench className="w-3.5 h-3.5" /> {hud.resources.scrap}
              </span>
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <BatteryCharging className="w-3.5 h-3.5" />{' '}
                {hud.resources.battery}
              </span>
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Cpu className="w-3.5 h-3.5" /> {hud.resources.tech}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700 cursor-pointer"
              aria-label="Close workshop"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-slate-800 bg-slate-900/50">
          {(
            [
              ['weapons', 'Weapons', Zap],
              ['upgrades', 'Upgrades', Wrench],
              ['robots', 'Robots', Shield],
              ['travel', 'World Map', Compass],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === key
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {tab === 'weapons' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(Object.keys(WEAPON_SPECS) as WeaponId[]).map((id) => {
                const w = WEAPON_SPECS[id];
                const unlocked = hud.unlockedWeapons.includes(id);
                const equipped = hud.activeWeapon === id;
                const affordable = canAfford(w.cost);
                return (
                  <div
                    key={id}
                    className={`rounded-lg border p-4 flex flex-col justify-between ${
                      equipped
                        ? 'bg-slate-900 border-cyan-400/70'
                        : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div>
                      <h3 className="font-display font-bold text-lg text-white">
                        {w.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                        {w.description}
                      </p>
                      <div className="mt-3 text-xs text-slate-300 font-mono-num">
                        Damage: {w.damage}
                        {w.pellets > 1 ? ` × ${w.pellets}` : ''} · Rate:{' '}
                        {(1 / w.fireRate).toFixed(1)}/s
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col gap-2">
                      {!unlocked && (
                        <CostLine cost={w.cost} have={hud.resources} />
                      )}
                      <button
                        type="button"
                        disabled={!unlocked && !affordable}
                        onClick={() => onCraftWeapon(id)}
                        className={`w-full py-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                          equipped
                            ? 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/40'
                            : unlocked
                            ? 'bg-slate-800 text-white hover:bg-slate-700'
                            : affordable
                            ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                            : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped ? 'Equipped' : unlocked ? 'Equip' : 'Craft'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'upgrades' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {upgradeDefs.map((u) => {
                const lvl = hud.upgrades[u.key];
                const maxed = lvl >= u.max;
                const cost: Resources = {
                  scrap: 6 + lvl * 6,
                  battery: 2 + lvl * 2,
                  tech: lvl >= 2 ? lvl - 1 : 0,
                };
                const affordable = canAfford(cost);

                return (
                  <div
                    key={u.key}
                    className="rounded-lg bg-slate-900/70 border border-slate-800 p-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-bold text-base text-white">
                          {u.name}
                        </h3>
                        <span className="font-mono-num text-xs text-cyan-300">
                          Lv. {lvl} / {u.max}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">{u.effect}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                      {maxed ? (
                        <span className="text-xs font-medium text-emerald-400 inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Maxed
                        </span>
                      ) : (
                        <CostLine cost={cost} have={hud.resources} />
                      )}

                      {!maxed && (
                        <button
                          type="button"
                          disabled={!affordable}
                          onClick={() => onBuyUpgrade(u.key)}
                          className={`px-4 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                            affordable
                              ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          Upgrade
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'robots' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(Object.keys(CHASSIS_SPECS) as RobotChassisId[]).map((id) => {
                const c = CHASSIS_SPECS[id];
                const unlocked = hud.unlockedChassis.includes(id);
                const active = hud.activeChassis === id;
                const affordable = canAfford(c.cost);

                return (
                  <div
                    key={id}
                    className={`rounded-lg border p-4 flex flex-col justify-between ${
                      active
                        ? 'bg-slate-900 border-cyan-400/70'
                        : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-xs text-slate-400">{c.role}</div>
                      <h3 className="font-display font-bold text-lg text-white">
                        {c.name}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                        {c.description}
                      </p>
                      <div className="mt-3 text-xs font-mono-num text-slate-300">
                        Base HP: {c.baseHp} · Speed: {c.baseSpeed}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800 flex flex-col gap-2">
                      {!unlocked && (
                        <CostLine cost={c.cost} have={hud.resources} />
                      )}
                      <button
                        type="button"
                        disabled={!unlocked && !affordable}
                        onClick={() => onSwitchChassis(id)}
                        className={`w-full py-2 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-cyan-400/20 text-cyan-300 border border-cyan-400/40'
                            : unlocked
                            ? 'bg-slate-800 text-white hover:bg-slate-700'
                            : affordable
                            ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                            : 'bg-slate-800/60 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {active ? 'Active' : unlocked ? 'Deploy' : 'Unlock'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'travel' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {(Object.keys(ZONE_INFOS) as ZoneId[]).map((zId) => {
                const info = ZONE_INFOS[zId];
                const unlocked = hud.unlockedZones.includes(zId);
                const here = hud.zone === zId;

                return (
                  <div
                    key={zId}
                    className={`rounded-lg border p-4 flex flex-col justify-between ${
                      here
                        ? 'bg-slate-900 border-cyan-400/70'
                        : 'bg-slate-900/60 border-slate-800'
                    }`}
                  >
                    <div>
                      <h3 className="font-display font-bold text-base text-white">
                        {info.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-400">
                        {info.subtitle}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        {here
                          ? 'Current Location'
                          : unlocked
                          ? 'Discovered'
                          : 'Locked'}
                      </span>

                      {unlocked ? (
                        <button
                          type="button"
                          disabled={here}
                          onClick={() => onFastTravel(zId)}
                          className={`px-4 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                            here
                              ? 'bg-slate-800 text-slate-500 cursor-default'
                              : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                          }`}
                        >
                          {here ? 'Here' : 'Deploy Here'}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Lock className="w-3.5 h-3.5" /> Explore to unlock
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-800 bg-slate-900/60 flex items-center justify-between text-xs text-slate-400">
          <span>
            Secrets Discovered: {hud.secretsFound.length} / {hud.totalSecrets}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-md bg-slate-800 text-slate-200 hover:bg-slate-700 font-medium cursor-pointer"
          >
            Back to World [Tab]
          </button>
        </div>
      </div>
    </div>
  );
}
