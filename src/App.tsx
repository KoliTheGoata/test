import { useCallback, useRef, useState } from 'react';
import { RotateCcw, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { CharacterCanvas } from './components/CharacterCanvas';
import { CustomizeDrawer } from './components/CustomizeDrawer';
import { PixelDiceIcon } from './components/PixelDiceIcon';
import { getTraitSummary, rollEliminationEvent, rollRandomCharacter } from './game/randomizer';
import { sound } from './game/sound';
import type { CharacterConfig, EliminationEvent, GenderStyle, LifeState } from './game/types';

export default function App() {
  const [selectedGender, setSelectedGender] = useState<GenderStyle>(() =>
    Math.random() < 0.5 ? 'male' : 'female',
  );
  const [config, setConfig] = useState<CharacterConfig>(() =>
    rollRandomCharacter(undefined, selectedGender),
  );
  const [diceFace, setDiceFace] = useState<number>(5);
  const [rolling, setRolling] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  const [lifeState, setLifeState] = useState<LifeState>('alive');
  const [eliminationEvent, setEliminationEvent] = useState<EliminationEvent | null>(null);
  const [eliminateTrigger, setEliminateTrigger] = useState<number>(0);
  const [reviveTrigger, setReviveTrigger] = useState<number>(0);

  const virtualInputRef = useRef({ left: false, right: false, sprint: false });
  const rollTimeoutRef = useRef<number | null>(null);

  const handleRoll = useCallback(() => {
    setConfig((prev) => rollRandomCharacter(prev, selectedGender));
    setDiceFace((prev) => ((prev + Math.floor(Math.random() * 5)) % 6) + 1);
    setRolling(false);
    requestAnimationFrame(() => setRolling(true));
    sound.playDiceRoll();
    if (rollTimeoutRef.current) {
      window.clearTimeout(rollTimeoutRef.current);
    }
    rollTimeoutRef.current = window.setTimeout(() => setRolling(false), 280);
  }, [selectedGender]);

  const handleSelectGender = useCallback((gender: GenderStyle) => {
    setSelectedGender(gender);
    setConfig((prev) => ({
      ...prev,
      gender,
      hairIndex: Math.floor(Math.random() * 12),
    }));
  }, []);

  const handleConfigChange = useCallback((next: CharacterConfig) => {
    setSelectedGender(next.gender);
    setConfig(next);
  }, []);

  const handleEliminate = useCallback(() => {
    const ev = rollEliminationEvent();
    setEliminationEvent(ev);
    setEliminateTrigger((n) => n + 1);
  }, []);

  const handleRevive = useCallback(() => {
    setEliminationEvent(null);
    setReviveTrigger((n) => n + 1);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundOn((prev) => {
      const next = !prev;
      sound.enabled = next;
      return next;
    });
  }, []);

  const traitSummary = getTraitSummary(config);
  const isDownOrCrawling = lifeState !== 'alive';

  const bindTouch = (field: 'left' | 'right' | 'sprint') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      virtualInputRef.current[field] = true;
    },
    onPointerUp: () => {
      virtualInputRef.current[field] = false;
    },
    onPointerLeave: () => {
      virtualInputRef.current[field] = false;
    },
    onPointerCancel: () => {
      virtualInputRef.current[field] = false;
    },
  });

  return (
    <main className="flex h-full w-full flex-col items-center justify-center bg-[#1e1a28] p-3 sm:p-5">
      {/* Crisp 16:9 viewport framing the 640x360 pixel canvas */}
      <div className="relative flex aspect-video w-full max-w-[1280px] max-h-full items-center justify-center overflow-hidden border-2 border-[#1a1626] bg-[#efeaf3] shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
        <CharacterCanvas
          config={config}
          onRollShortcut={handleRoll}
          eliminateEvent={eliminationEvent}
          eliminateTrigger={eliminateTrigger}
          reviveTrigger={reviveTrigger}
          onLifeStateChange={setLifeState}
          virtualInputRef={virtualInputRef}
        />

        {/* Top-left Eliminate / Revive test button right next to the pixel lungs stamina UI */}
        <div className="pointer-events-none absolute top-4 left-[16%] flex flex-col items-start gap-1.5 sm:top-5">
          {!isDownOrCrawling ? (
            <button
              type="button"
              onClick={handleEliminate}
              className="pointer-events-auto pixel-shadow-btn cursor-pointer border-2 border-[#1a1626] bg-[#9c2238] px-3 py-1 font-pixel text-[10px] tracking-wide text-[#fff7f7] hover:bg-[#b52a43] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a1626] sm:text-[11px]"
            >
              Eliminate
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRevive}
              className="pointer-events-auto pixel-shadow-btn flex cursor-pointer items-center gap-1.5 border-2 border-[#1a1626] bg-[#1f8a82] px-3 py-1 font-pixel text-[10px] tracking-wide text-[#f7f4ee] hover:bg-[#27a097] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1a1626] sm:text-[11px]"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Revive</span>
            </button>
          )}
          {eliminationEvent && (
            <div className="font-mono text-[10px] font-medium text-[#1a1626]/85 sm:text-[11px]">
              {lifeState === 'crawling'
                ? `${eliminationEvent.label.split('·')[0].trim()} · Crawling (A/D)`
                : eliminationEvent.label}
            </div>
          )}
        </div>

        {/* Top-right trait readout, Gender Toggle, Sound toggle & clickable pixel-art Dice button */}
        <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-end gap-1.5 sm:top-4 sm:right-4">
          <div className="flex items-center gap-2">
            {/* Compact Male / Female pixel toggle */}
            <div
              className="pointer-events-auto flex border-2 border-[#1a1626] bg-[#f7f4ee] shadow-[2px_2px_0_0_#1a1626]"
              role="group"
              aria-label="Gender hairstyle filter"
            >
              {(['male', 'female'] as GenderStyle[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleSelectGender(g)}
                  className={`cursor-pointer px-2 py-1 font-pixel text-[9px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1f8a82] sm:px-2.5 sm:text-[10px] ${
                    selectedGender === g
                      ? 'bg-[#1a1626] text-[#f7f4ee]'
                      : 'text-[#4b435c] hover:bg-[#e5deec]'
                  }`}
                >
                  {g === 'male' ? 'Male' : 'Female'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleSound}
              title={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
              aria-label={soundOn ? 'Mute sound effects' : 'Enable sound effects'}
              className="pointer-events-auto flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-[#1a1626]/45 bg-[#f7f4ee]/90 text-[#1a1626] transition-colors hover:bg-[#e5deec] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f8a82]"
            >
              {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 opacity-70" />}
            </button>

            <button
              type="button"
              onClick={handleRoll}
              title="Randomize character (R)"
              aria-label="Randomize character"
              className="pointer-events-auto pixel-shadow-btn flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center border-2 border-[#1a1626] bg-[#f7f4ee] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f8a82]"
            >
              <span className={rolling ? 'animate-dice-roll inline-flex' : 'inline-flex'}>
                <PixelDiceIcon face={diceFace} className="h-7 w-7" />
              </span>
            </button>
          </div>

          <div
            className="text-right font-mono text-[10px] font-medium tracking-tight text-[#1a1626]/85 tabular-nums sm:text-[11px]"
            aria-live="polite"
          >
            {traitSummary}
          </div>
        </div>

        {/* Collapsible Character Lab drawer (closed by default for ultra-clean canvas) */}
        {drawerOpen && (
          <div className="absolute right-3 bottom-12 left-3 z-20 flex justify-center sm:right-4 sm:bottom-11 sm:left-4">
            <CustomizeDrawer
              config={config}
              onChange={handleConfigChange}
              onClose={() => setDrawerOpen(false)}
            />
          </div>
        )}

        {/* Quiet bottom hint bar + mobile touch buttons + Customize toggle */}
        <div className="pointer-events-none absolute right-3 bottom-2.5 left-3 flex items-center justify-between gap-3 sm:right-4 sm:bottom-3 sm:left-4">
          <div className="pointer-events-auto flex items-center gap-1.5 sm:hidden">
            <button
              type="button"
              {...bindTouch('left')}
              className="flex h-9 w-9 touch-none items-center justify-center border border-[#1a1626] bg-[#f7f4ee]/90 font-pixel text-xs text-[#1a1626] active:bg-[#dfd8e8]"
              aria-label="Walk left"
            >
              &lt;
            </button>
            <button
              type="button"
              {...bindTouch('right')}
              className="flex h-9 w-9 touch-none items-center justify-center border border-[#1a1626] bg-[#f7f4ee]/90 font-pixel text-xs text-[#1a1626] active:bg-[#dfd8e8]"
              aria-label="Walk right"
            >
              &gt;
            </button>
            <button
              type="button"
              {...bindTouch('sprint')}
              className="flex h-9 touch-none items-center justify-center border border-[#1a1626] bg-[#f7f4ee]/90 px-2.5 font-mono text-[10px] font-semibold text-[#1a1626] active:bg-[#1f8a82] active:text-[#f7f4ee]"
              aria-label="Hold to sprint"
            >
              Shift
            </button>
          </div>

          <div className="hidden items-center gap-2 font-mono text-[11px] text-[#1a1626]/70 sm:flex">
            <span>{lifeState === 'crawling' ? 'A / D Crawl' : 'A / D or ← / → Walk'}</span>
            <span aria-hidden="true">·</span>
            <span>Shift Sprint</span>
            <span aria-hidden="true">·</span>
            <span>R Randomize</span>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className={`pointer-events-auto flex cursor-pointer items-center gap-1.5 border px-2.5 py-1 font-mono text-[11px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f8a82] ${
              drawerOpen
                ? 'border-[#1a1626] bg-[#1a1626] text-[#f7f4ee]'
                : 'border-[#1a1626]/40 bg-[#f7f4ee]/85 text-[#1a1626] hover:bg-[#e5deec]'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>Customize</span>
          </button>
        </div>
      </div>
    </main>
  );
}
