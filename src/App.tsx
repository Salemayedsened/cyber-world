/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import {
  GameOverModal,
  PauseModal,
  VictoryModal,
} from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { UpgradeModal } from './components/UpgradeModal';
import { cyberAudio } from './game/audio';
import { CyberWorldEngine } from './game/engine';
import {
  GameScreenState,
  HudSnapshot,
  RobotChassisId,
  UpgradeLevels,
  WeaponId,
  ZoneId,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CyberWorldEngine | null>(null);

  const [screenState, setScreenState] = useState<GameScreenState>('TITLE');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [hasSave, setHasSave] = useState(false);
  const [muted, setMuted] = useState(() => cyberAudio.isMuted());

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CyberWorldEngine(
      container,
      (snapshot) => setHud(snapshot),
      (nextState) => setScreenState(nextState)
    );
    engineRef.current = engine;
    setHasSave(engine.hasSavedProgress());

    const onResize = () => engine.handleResize();
    window.addEventListener('resize', onResize);

    const onPointerLockChange = () => {
      const locked =
        document.pointerLockElement === engine.getDomElement();
      engine.setPointerLocked(locked);
    };
    document.addEventListener('pointerlockchange', onPointerLockChange);

    const clearHeld = () => {
      const inp = engine.input;
      inp.forward = false;
      inp.backward = false;
      inp.left = false;
      inp.right = false;
      inp.shootHeld = false;
      inp.camLeft = false;
      inp.camRight = false;
      inp.camUp = false;
      inp.camDown = false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (
        code === 'Space' ||
        code === 'Tab' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (engine.screenState === 'TITLE') {
        if (!e.repeat && (code === 'Enter' || code === 'Space')) {
          engine.startGame(false);
        }
        return;
      }

      if (!e.repeat && (code === 'Tab' || code === 'KeyU')) {
        if (engine.screenState === 'PLAYING') {
          clearHeld();
          engine.setScreenState('WORKSHOP');
        } else if (engine.screenState === 'WORKSHOP') {
          engine.setScreenState('PLAYING');
        }
        return;
      }

      if (!e.repeat && (code === 'Escape' || code === 'KeyP')) {
        if (engine.screenState === 'PLAYING') {
          clearHeld();
          engine.setScreenState('PAUSED');
        } else if (
          engine.screenState === 'PAUSED' ||
          engine.screenState === 'WORKSHOP'
        ) {
          engine.setScreenState('PLAYING');
        }
        return;
      }

      if (engine.screenState !== 'PLAYING') return;

      cyberAudio.unlock();
      const inp = engine.input;

      if (code === 'KeyW') inp.forward = true;
      if (code === 'KeyS') inp.backward = true;
      if (code === 'KeyA') inp.left = true;
      if (code === 'KeyD') inp.right = true;
      if (code === 'ArrowLeft') inp.camLeft = true;
      if (code === 'ArrowRight') inp.camRight = true;
      if (code === 'ArrowUp') inp.camUp = true;
      if (code === 'ArrowDown') inp.camDown = true;

      if (!e.repeat && code === 'Space') inp.jumpPressed = true;
      if (!e.repeat && (code === 'ShiftLeft' || code === 'ShiftRight')) {
        inp.dashPressed = true;
      }
      if (!e.repeat && code === 'KeyQ') inp.empPressed = true;
      if (!e.repeat && code === 'KeyE') inp.interactPressed = true;

      if (code === 'KeyF') {
        if (!e.repeat) inp.shootPressed = true;
        inp.shootHeld = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const inp = engine.input;
      if (code === 'KeyW') inp.forward = false;
      if (code === 'KeyS') inp.backward = false;
      if (code === 'KeyA') inp.left = false;
      if (code === 'KeyD') inp.right = false;
      if (code === 'ArrowLeft') inp.camLeft = false;
      if (code === 'ArrowRight') inp.camRight = false;
      if (code === 'ArrowUp') inp.camUp = false;
      if (code === 'ArrowDown') inp.camDown = false;
      if (code === 'KeyF') inp.shootHeld = false;
    };

    const canvasEl = engine.getDomElement();
    const onMouseDown = (e: MouseEvent) => {
      if (engine.screenState !== 'PLAYING') return;
      cyberAudio.unlock();
      if (
        document.pointerLockElement !== canvasEl &&
        typeof canvasEl.requestPointerLock === 'function'
      ) {
        try {
          const maybePromise = canvasEl.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {});
          }
        } catch {
          // Ignore pointer lock rejection in restricted iframes
        }
      }
      if (e.button === 0) {
        engine.input.shootPressed = true;
        engine.input.shootHeld = true;
      } else if (e.button === 2) {
        engine.input.empPressed = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        engine.input.shootHeld = false;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (engine.screenState !== 'PLAYING') return;
      if (document.pointerLockElement === canvasEl || e.buttons !== 0) {
        engine.rotateCameraByMouse(e.movementX, e.movementY);
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', clearHeld);
    canvasEl.addEventListener('mousedown', onMouseDown);
    canvasEl.addEventListener('mousemove', onMouseMove);
    canvasEl.addEventListener('contextmenu', onContextMenu);

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', clearHeld);
      canvasEl.removeEventListener('mousedown', onMouseDown);
      canvasEl.removeEventListener('mousemove', onMouseMove);
      canvasEl.removeEventListener('contextmenu', onContextMenu);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleContinue = useCallback(() => {
    engineRef.current?.startGame(false);
  }, []);

  const handleNewGame = useCallback(() => {
    engineRef.current?.startGame(true);
    setHasSave(false);
  }, []);

  const handleToggleMute = useCallback(() => {
    cyberAudio.unlock();
    setMuted(cyberAudio.toggleMute());
  }, []);

  const handleOpenWorkshop = useCallback(() => {
    engineRef.current?.setScreenState('WORKSHOP');
  }, []);

  const handleCloseWorkshop = useCallback(() => {
    engineRef.current?.setScreenState('PLAYING');
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.setScreenState('PAUSED');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setScreenState('PLAYING');
  }, []);

  const handleTitleMenu = useCallback(() => {
    if (engineRef.current) {
      setHasSave(engineRef.current.hasSavedProgress());
      engineRef.current.setScreenState('TITLE');
    }
  }, []);

  const handleResetProgress = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.resetAllProgress();
      setHasSave(false);
      engineRef.current.setScreenState('PLAYING');
    }
  }, []);

  const handleRespawn = useCallback(() => {
    if (engineRef.current && hud) {
      engineRef.current.respawnPlayerAtZone(hud.zone);
      engineRef.current.setScreenState('PLAYING');
    }
  }, [hud]);

  const handleCraftWeapon = useCallback((id: WeaponId) => {
    engineRef.current?.craftOrEquipWeapon(id);
  }, []);

  const handleSwitchChassis = useCallback((id: RobotChassisId) => {
    engineRef.current?.unlockOrSwitchChassis(id);
  }, []);

  const handleBuyUpgrade = useCallback((key: keyof UpgradeLevels) => {
    engineRef.current?.buyUpgrade(key);
  }, []);

  const handleFastTravel = useCallback((zone: ZoneId) => {
    engineRef.current?.fastTravel(zone);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#080d18]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full" />

      {screenState === 'TITLE' && (
        <TitleScreen
          hasSave={hasSave}
          muted={muted}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
          onToggleMute={handleToggleMute}
        />
      )}

      {screenState !== 'TITLE' && hud && (
        <HudOverlay
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenWorkshop={handleOpenWorkshop}
          onPause={handlePause}
        />
      )}

      {screenState === 'WORKSHOP' && hud && (
        <UpgradeModal
          hud={hud}
          onClose={handleCloseWorkshop}
          onCraftWeapon={handleCraftWeapon}
          onSwitchChassis={handleSwitchChassis}
          onBuyUpgrade={handleBuyUpgrade}
          onFastTravel={handleFastTravel}
        />
      )}

      {screenState === 'PAUSED' && (
        <PauseModal
          onResume={handleResume}
          onResetProgress={handleResetProgress}
          onTitleMenu={handleTitleMenu}
        />
      )}

      {screenState === 'GAME_OVER' && hud && (
        <GameOverModal
          hud={hud}
          onRespawn={handleRespawn}
          onTitleMenu={handleTitleMenu}
        />
      )}

      {screenState === 'VICTORY' && hud && (
        <VictoryModal
          hud={hud}
          onKeepExploring={handleResume}
          onTitleMenu={handleTitleMenu}
        />
      )}
    </main>
  );
}
