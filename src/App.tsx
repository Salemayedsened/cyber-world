/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import {
  GameOverModal,
  PauseModal,
  WaveClearModal,
} from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { soundEngine } from './game/audio';
import { GameEngine } from './game/engine';
import { computeViewportTransform, renderGame } from './game/renderer';
import { GameState, HudSnapshot, InputState } from './game/types';

function createInitialInput(): InputState {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jumpPressed: false,
    jumpHeld: false,
    dashPressed: false,
    shootHeld: false,
    shootPressed: false,
    shockwavePressed: false,
    mouseActive: false,
    mouseWorldX: 640,
    mouseWorldY: 360,
  };
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const inputRef = useRef<InputState>(createInitialInput());
  const runStartBestRef = useRef<number>(0);

  if (!engineRef.current) {
    engineRef.current = new GameEngine();
  }

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [hud, setHud] = useState<HudSnapshot>(() =>
    engineRef.current!.getHudSnapshot()
  );

  const syncHudNow = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    setHud(eng.getHudSnapshot());
    setGameState(eng.gameState);
  }, []);

  const clearHeldInputs = useCallback(() => {
    const inp = inputRef.current;
    inp.left = false;
    inp.right = false;
    inp.up = false;
    inp.down = false;
    inp.jumpPressed = false;
    inp.jumpHeld = false;
    inp.dashPressed = false;
    inp.shootHeld = false;
    inp.shootPressed = false;
    inp.shockwavePressed = false;
  }, []);

  const handleStartPlay = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    runStartBestRef.current = eng.highScore;
    clearHeldInputs();
    eng.startNewGame();
    syncHudNow();
  }, [clearHeldInputs, syncHudNow]);

  const handleNextWave = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    clearHeldInputs();
    eng.startNextWave();
    syncHudNow();
  }, [clearHeldInputs, syncHudNow]);

  const handleTogglePause = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (eng.gameState === 'PLAYING') {
      clearHeldInputs();
      eng.setState('PAUSED');
      syncHudNow();
    } else if (eng.gameState === 'PAUSED') {
      clearHeldInputs();
      eng.setState('PLAYING');
      syncHudNow();
    }
  }, [clearHeldInputs, syncHudNow]);

  const handleReturnTitle = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    clearHeldInputs();
    eng.setState('TITLE_MENU');
    syncHudNow();
  }, [clearHeldInputs, syncHudNow]);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  }, []);

  // Main animation & simulation loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const eng = engineRef.current;
    if (!canvas || !eng) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const handleStateSync = (nextState: GameState) => {
      setGameState(nextState);
      setHud(eng.getHudSnapshot());
    };
    (eng as unknown as { onStateChange?: (s: GameState) => void }).onStateChange =
      handleStateSync;

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.floor(viewW * dpr);
      canvas.height = Math.floor(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    handleResize();
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    let hudAccumulator = 0;

    const frame = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;

      const inp = inputRef.current;
      eng.update(dt, inp);

      // Clear edge-triggered inputs after consumption
      inp.jumpPressed = false;
      inp.dashPressed = false;
      inp.shootPressed = false;
      inp.shockwavePressed = false;

      renderGame(ctx, eng, inp, viewW, viewH);

      hudAccumulator += dt;
      if (hudAccumulator >= 0.05) {
        hudAccumulator = 0;
        if (eng.gameState === 'PLAYING') {
          setHud(eng.getHudSnapshot());
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Keyboard & Mouse bindings
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    const updateMouseWorld = (clientX: number, clientY: number) => {
      const vt = computeViewportTransform(window.innerWidth, window.innerHeight);
      inputRef.current.mouseWorldX = (clientX - vt.offsetX) / vt.scale;
      inputRef.current.mouseWorldY = (clientY - vt.offsetY) / vt.scale;
      inputRef.current.mouseActive = true;
      eng.lastMouseMoveTime = eng.worldTime;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      // Overlay state shortcuts
      if (eng.gameState === 'TITLE_MENU') {
        if (!e.repeat && (code === 'Enter' || code === 'Space')) {
          handleStartPlay();
        }
        return;
      }

      if (eng.gameState === 'WAVE_CLEAR') {
        if (!e.repeat && (code === 'Enter' || code === 'Space')) {
          handleNextWave();
        }
        return;
      }

      if (eng.gameState === 'GAME_OVER') {
        if (!e.repeat && (code === 'KeyR' || code === 'Enter' || code === 'Space')) {
          handleStartPlay();
        }
        return;
      }

      if (!e.repeat && (code === 'Escape' || code === 'KeyP')) {
        handleTogglePause();
        return;
      }

      if (eng.gameState !== 'PLAYING') return;

      soundEngine.unlock();
      const inp = inputRef.current;

      if (code === 'KeyA' || code === 'ArrowLeft') inp.left = true;
      if (code === 'KeyD' || code === 'ArrowRight') inp.right = true;
      if (code === 'KeyW' || code === 'ArrowUp') {
        inp.up = true;
        if (!e.repeat) inp.jumpPressed = true;
        inp.jumpHeld = true;
      }
      if (code === 'KeyS' || code === 'ArrowDown') inp.down = true;

      if (code === 'Space') {
        if (!e.repeat) inp.jumpPressed = true;
        inp.jumpHeld = true;
      }

      if (
        !e.repeat &&
        (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyL')
      ) {
        inp.dashPressed = true;
      }

      if (code === 'KeyJ') {
        inp.mouseActive = false;
        if (!e.repeat) inp.shootPressed = true;
        inp.shootHeld = true;
      }

      if (!e.repeat && (code === 'KeyK' || code === 'KeyE')) {
        inp.shockwavePressed = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const inp = inputRef.current;

      if (code === 'KeyA' || code === 'ArrowLeft') inp.left = false;
      if (code === 'KeyD' || code === 'ArrowRight') inp.right = false;
      if (code === 'KeyW' || code === 'ArrowUp') {
        inp.up = false;
        inp.jumpHeld = false;
      }
      if (code === 'KeyS' || code === 'ArrowDown') inp.down = false;
      if (code === 'Space') inp.jumpHeld = false;
      if (code === 'KeyJ') inp.shootHeld = false;
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        inputRef.current.shootHeld = false;
      }
    };

    const onBlur = () => {
      clearHeldInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);

    const canvas = canvasRef.current;
    const onCanvasMouseMove = (e: MouseEvent) => {
      if (eng.gameState === 'PLAYING') {
        updateMouseWorld(e.clientX, e.clientY);
      }
    };
    const onCanvasMouseDown = (e: MouseEvent) => {
      if (eng.gameState !== 'PLAYING') return;
      soundEngine.unlock();
      updateMouseWorld(e.clientX, e.clientY);
      if (e.button === 0) {
        inputRef.current.shootPressed = true;
        inputRef.current.shootHeld = true;
      } else if (e.button === 2) {
        inputRef.current.dashPressed = true;
      }
    };
    const onCanvasContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    canvas?.addEventListener('mousemove', onCanvasMouseMove);
    canvas?.addEventListener('mousedown', onCanvasMouseDown);
    canvas?.addEventListener('contextmenu', onCanvasContextMenu);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      canvas?.removeEventListener('mousemove', onCanvasMouseMove);
      canvas?.removeEventListener('mousedown', onCanvasMouseDown);
      canvas?.removeEventListener('contextmenu', onCanvasContextMenu);
    };
  }, [clearHeldInputs, handleNextWave, handleStartPlay, handleTogglePause]);

  const isNewHighScore =
    hud.score > 0 && hud.score > runStartBestRef.current && hud.score === hud.highScore;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#060913]">
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${
          gameState === 'PLAYING' ? 'cursor-crosshair' : 'cursor-default'
        }`}
      />

      {gameState === 'TITLE_MENU' && (
        <TitleScreen
          highScore={hud.highScore}
          muted={muted}
          onPlay={handleStartPlay}
          onToggleMute={handleToggleMute}
        />
      )}

      {gameState !== 'TITLE_MENU' && (
        <HudOverlay
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onPause={handleTogglePause}
        />
      )}

      {gameState === 'PAUSED' && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleStartPlay}
          onTitleMenu={handleReturnTitle}
        />
      )}

      {gameState === 'WAVE_CLEAR' && (
        <WaveClearModal hud={hud} onNextWave={handleNextWave} />
      )}

      {gameState === 'GAME_OVER' && (
        <GameOverModal
          hud={hud}
          isNewHighScore={isNewHighScore}
          onRetry={handleStartPlay}
          onTitleMenu={handleReturnTitle}
        />
      )}
    </main>
  );
}
