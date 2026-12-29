/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useEffect, useRef, useState } from 'react';
import { DialogueOverlay } from './components/DialogueOverlay';
import { HudOverlay } from './components/HudOverlay';
import { ChaptersModal, GameOverModal, PauseModal } from './components/Modals';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import type { HudSnapshot } from './game/types';
import { FloppaGameEngine } from './three/engine';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FloppaGameEngine | null>(null);
  const [snap, setSnap] = useState<HudSnapshot | null>(null);
  const [showChapters, setShowChapters] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const engine = new FloppaGameEngine(mount, (nextSnap) => {
      setSnap(nextSnap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b1019]">
      {/* Isolated WebGL Canvas Container — never re-renders with React state */}
      <div ref={mountRef} data-testid="game-canvas-mount" className="absolute inset-0 h-full w-full" />

      {snap?.phase === 'title' && (
        <TitleScreen
          hasSave={snap.hasSave}
          onNewGame={() => engineRef.current?.startGame(false)}
          onContinue={() => engineRef.current?.startGame(true)}
          onOpenChapters={() => setShowChapters(true)}
        />
      )}

      {snap && (snap.phase === 'playing' || snap.phase === 'paused') && (
        <HudOverlay
          snap={snap}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.setPhase(snap.phase === 'paused' ? 'playing' : 'paused')}
          onOpenQuests={() => setShowChapters(true)}
        />
      )}

      {snap?.phase === 'playing' && snap.dialogue && (
        <DialogueOverlay
          dialogue={snap.dialogue}
          onAdvance={() => engineRef.current?.advanceDialogue()}
          onChoose={(ch) => engineRef.current?.selectDialogueChoice(ch)}
          onClose={() => engineRef.current?.closeDialogue()}
        />
      )}

      {snap?.phase === 'playing' && !snap.dialogue && snap.mobileControls && (
        <TouchControls
          inVehicle={snap.inVehicle}
          onMove={(x, y) => engineRef.current?.setTouchMove(x, y)}
          onInteract={() => engineRef.current?.touchInteract()}
          onStrike={() => engineRef.current?.touchStrike()}
          onJump={() => engineRef.current?.touchJump()}
          onSprintChange={(a) => engineRef.current?.setTouchSprint(a)}
          onBrakeChange={(a) => engineRef.current?.setTouchBrake(a)}
        />
      )}

      {snap?.phase === 'paused' && (
        <PauseModal
          snap={snap}
          onResume={() => engineRef.current?.setPhase('playing')}
          onSave={() => engineRef.current?.saveGameNow()}
          onOpenQuests={() => setShowChapters(true)}
          onCycleTime={() => engineRef.current?.cycleTimeOfDay()}
          onCycleWeather={() => engineRef.current?.cycleWeather()}
          onToggleMobileControls={() => engineRef.current?.setMobileControlsEnabled(!snap.mobileControls)}
          onRestart={() => engineRef.current?.startGame(false)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {snap?.phase === 'gameover' && (
        <GameOverModal
          snap={snap}
          onRetry={() => engineRef.current?.startGame(false)}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}

      {showChapters && snap && (
        <ChaptersModal
          currentIndex={snap.missionIndex}
          onSelect={(idx) => {
            setShowChapters(false);
            engineRef.current?.jumpToMission(idx);
          }}
          onClose={() => setShowChapters(false)}
        />
      )}
    </div>
  );
}
