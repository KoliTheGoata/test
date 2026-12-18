import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { FEMALE_HAIRSTYLES, MALE_HAIRSTYLES } from '../game/hairstyles';
import { HAIR_COLORS, OUTFIT_LABELS, SKIN_TONES } from '../game/palette';
import type { CharacterConfig, GenderStyle, OutfitStyle } from '../game/types';

interface CustomizeDrawerProps {
  config: CharacterConfig;
  onChange: (next: CharacterConfig) => void;
  onClose: () => void;
}

const OUTFITS: OutfitStyle[] = ['zipped', 'unzipped', 'tied'];

export function CustomizeDrawer({ config, onChange, onClose }: CustomizeDrawerProps) {
  const hairList = config.gender === 'male' ? MALE_HAIRSTYLES : FEMALE_HAIRSTYLES;
  const activeHair = hairList[config.hairIndex];

  const stepHair = (delta: number) => {
    const nextIdx = (config.hairIndex + delta + hairList.length) % hairList.length;
    onChange({ ...config, hairIndex: nextIdx });
  };

  const setGender = (gender: GenderStyle) => {
    onChange({ ...config, gender, hairIndex: 0 });
  };

  return (
    <div
      className="pixel-shadow-panel w-full max-w-2xl border border-[#1a1626] bg-[#f4f0f7]/96 px-4 py-3 text-[#1a1626] backdrop-blur-xs"
      role="region"
      aria-label="Character customizer"
    >
      <div className="mb-2.5 flex items-center justify-between border-b border-[#1a1626]/15 pb-2">
        <span className="font-pixel text-[11px] tracking-wide text-[#1a1626]">
          Character Lab
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex h-6 w-6 cursor-pointer items-center justify-center border border-[#1a1626]/30 text-[#1a1626] transition-colors hover:bg-[#1a1626] hover:text-[#f4f0f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f8a82]"
          aria-label="Close character customizer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Hair category & stepper */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#544c66]">Hair Style</span>
            <div className="flex border border-[#1a1626]/40">
              {(['male', 'female'] as GenderStyle[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGender(g)}
                  className={`cursor-pointer px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    config.gender === g
                      ? 'bg-[#1a1626] text-[#f7f4ee]'
                      : 'bg-transparent text-[#4b435c] hover:bg-[#e5deec]'
                  }`}
                >
                  {g === 'male' ? 'Male (12)' : 'Female (12)'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stepHair(-1)}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border border-[#1a1626] bg-[#f7f4ee] hover:bg-[#e4dceb] focus-visible:outline-2 focus-visible:outline-[#1f8a82]"
              aria-label="Previous hairstyle"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <div className="flex h-7 min-w-0 flex-1 items-center justify-center border border-[#1a1626]/40 bg-[#f7f4ee] px-2 font-mono text-[11px] font-medium tabular-nums">
              <span className="truncate">
                #{activeHair.id} {activeHair.name}
              </span>
            </div>
            <button
              type="button"
              onClick={() => stepHair(1)}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border border-[#1a1626] bg-[#f7f4ee] hover:bg-[#e4dceb] focus-visible:outline-2 focus-visible:outline-[#1f8a82]"
              aria-label="Next hairstyle"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Tracksuit variations */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] font-medium text-[#544c66]">Tracksuit</span>
            <div className="flex border border-[#1a1626]/40">
              {OUTFITS.map((outfit) => (
                <button
                  key={outfit}
                  type="button"
                  onClick={() => onChange({ ...config, outfit })}
                  className={`cursor-pointer px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    config.outfit === outfit
                      ? 'bg-[#1f8a82] text-[#f7f4ee]'
                      : 'bg-transparent text-[#4b435c] hover:bg-[#e5deec]'
                  }`}
                >
                  {OUTFIT_LABELS[outfit]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Skin tone & Hair color swatches */}
        <div className="space-y-2">
          <div>
            <span className="mb-1 block text-[11px] font-medium text-[#544c66]">
              Skin Tone · {SKIN_TONES[config.skinIndex].name}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SKIN_TONES.map((tone, i) => (
                <button
                  key={tone.name}
                  type="button"
                  onClick={() => onChange({ ...config, skinIndex: i })}
                  title={tone.name}
                  aria-label={`Skin tone ${tone.name}`}
                  className={`h-5 w-5 cursor-pointer border transition-transform hover:scale-110 ${
                    config.skinIndex === i
                      ? 'scale-110 border-2 border-[#1a1626] ring-1 ring-[#1f8a82]'
                      : 'border-[#1a1626]/45'
                  }`}
                  style={{ backgroundColor: tone.base }}
                />
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1 block text-[11px] font-medium text-[#544c66]">
              Hair Color · {HAIR_COLORS[config.hairColorIndex].name}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {HAIR_COLORS.map((hc, i) => (
                <button
                  key={hc.name}
                  type="button"
                  onClick={() => onChange({ ...config, hairColorIndex: i })}
                  title={hc.name}
                  aria-label={`Hair color ${hc.name}`}
                  className={`h-5 w-5 cursor-pointer border transition-transform hover:scale-110 ${
                    config.hairColorIndex === i
                      ? 'scale-110 border-2 border-[#1a1626] ring-1 ring-[#1f8a82]'
                      : 'border-[#1a1626]/45'
                  }`}
                  style={{ backgroundColor: hc.base }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
