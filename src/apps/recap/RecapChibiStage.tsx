import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'motion/react';
import { recapBgm } from '@/apps/recap/recapAudio';
import {
  CHIBI_PROFILES,
  EDITORIAL_LIGHT_TOKENS,
  type ChibiId,
  type ChibiProfile,
} from '@/apps/recap/recapData';
import {
  useRecapBurst,
  useRecapPointerMotion,
} from '@/apps/recap/RecapCursorLayer';

export interface RecapChibiStageProps {
  mode: 'solo' | 'encore';
  activeChibiId: ChibiId;
  reducedMotion: boolean;
  onChibiInteract?: (chibiId: ChibiId, kind: 'click' | 'pet', combo: number) => void;
}

const ENCORE_ORDER: ReadonlyArray<ChibiId> = ['yui', 'mio', 'ritsu', 'mugi', 'azusa'];
const PET_TRAVEL_THRESHOLD_PX = 110;
const PET_COMBO_RESET_MS = 2200;
const PET_PILL_HIDE_MS = 1350;

interface ChibiActorProps {
  profile: ChibiProfile;
  size: number;
  index: number;
  isEncore: boolean;
  isFocused: boolean;
  reducedMotion: boolean;
  onActivate: (chibiId: ChibiId, kind: 'click' | 'pet', combo: number) => void;
}

const ChibiActor: React.FC<ChibiActorProps> = ({
  profile,
  size,
  index,
  isEncore,
  isFocused,
  reducedMotion,
  onActivate,
}) => {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const spawnBurst = useRecapBurst();
  const { pointerXNorm, pointerYNorm, isInside } = useRecapPointerMotion();

  // Direct MotionValues for zero-re-render pointer follow & spring bounce
  const rawFollowRotate = useTransform(
    [pointerXNorm, isInside],
    (values: number[]) => {
      if (reducedMotion) return 0;
      const [nx = 0.5, inside = 0] = values;
      return (nx - 0.5) * 8 * inside;
    },
  );
  const rawFollowX = useTransform(
    [pointerXNorm, isInside],
    (values: number[]) => {
      if (reducedMotion) return 0;
      const [nx = 0.5, inside = 0] = values;
      return (nx - 0.5) * 6 * inside;
    },
  );
  const rawFollowY = useTransform(
    [pointerYNorm, isInside],
    (values: number[]) => {
      if (reducedMotion) return 0;
      const [ny = 0.5, inside = 0] = values;
      return (ny - 0.5) * 4 * inside;
    },
  );

  const followRotate = useSpring(rawFollowRotate, {
    stiffness: 185,
    damping: 22,
    mass: 0.7,
  });
  const followX = useSpring(rawFollowX, { stiffness: 185, damping: 22, mass: 0.7 });
  const followY = useSpring(rawFollowY, { stiffness: 185, damping: 22, mass: 0.7 });

  const bounceY = useMotionValue(0);
  const squashX = useMotionValue(1);
  const squashY = useMotionValue(1);
  const petTilt = useMotionValue(0);

  // Floor contact shadow scales inversely with bounce height
  const shadowScaleX = useTransform(bounceY, [-18, 0, 4], [0.74, 1, 1.09]);
  const shadowOpacity = useTransform(bounceY, [-18, 0, 4], [0.06, 0.14, 0.17]);

  // Refs for petting gesture accumulation (0 React re-renders per pointermove)
  const lastPointerXRef = useRef<number | null>(null);
  const travelAccumRef = useRef<number>(0);
  const clickComboRef = useRef<number>(0);
  const petComboRef = useRef<number>(0);
  const petResetTimerRef = useRef<number | null>(null);
  const petPillTimerRef = useRef<number | null>(null);

  const [petBadge, setPetBadge] = useState<{ combo: number; visible: boolean }>({
    combo: 0,
    visible: false,
  });

  useEffect(() => {
    return () => {
      if (petResetTimerRef.current !== null) {
        window.clearTimeout(petResetTimerRef.current);
      }
      if (petPillTimerRef.current !== null) {
        window.clearTimeout(petPillTimerRef.current);
      }
    };
  }, []);

  const triggerBounce = useCallback(() => {
    if (reducedMotion) return;
    animate(squashX, [1, 1.18, 0.9, 1.05, 1], {
      duration: 0.46,
      ease: [0.22, 1, 0.36, 1],
    });
    animate(squashY, [1, 0.82, 1.14, 0.96, 1], {
      duration: 0.46,
      ease: [0.22, 1, 0.36, 1],
    });
    animate(bounceY, [0, 3, -15, 1, 0], {
      duration: 0.46,
      ease: [0.22, 1, 0.36, 1],
    });
  }, [reducedMotion, squashX, squashY, bounceY]);

  const triggerPetWiggle = useCallback(() => {
    if (reducedMotion) return;
    animate(petTilt, [0, -7, 7, -4, 0], {
      duration: 0.34,
      ease: 'easeInOut',
    });
    animate(bounceY, [0, -6, 0], {
      duration: 0.28,
      ease: [0.22, 1, 0.36, 1],
    });
    animate(squashX, [1, 1.09, 0.96, 1], {
      duration: 0.28,
      ease: 'easeOut',
    });
    animate(squashY, [1, 0.92, 1.05, 1], {
      duration: 0.28,
      ease: 'easeOut',
    });
  }, [reducedMotion, petTilt, bounceY, squashX, squashY]);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      clickComboRef.current += 1;
      const nextCombo = clickComboRef.current;

      triggerBounce();
      recapBgm.playChibiBoop();

      const rect = e.currentTarget.getBoundingClientRect();
      const burstX = e.clientX || rect.left + rect.width / 2;
      const burstY = rect.top + rect.height * 0.22;
      spawnBurst(burstX, burstY, 'chibi');

      onActivate(profile.id, 'click', nextCombo);
    },
    [triggerBounce, spawnBurst, onActivate, profile.id],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'touch') return;
      if (lastPointerXRef.current === null) {
        lastPointerXRef.current = e.clientX;
        return;
      }

      const delta = Math.abs(e.clientX - lastPointerXRef.current);
      lastPointerXRef.current = e.clientX;
      if (delta <= 0 || delta > 140) return;

      travelAccumRef.current += delta;
      if (travelAccumRef.current < PET_TRAVEL_THRESHOLD_PX) return;

      travelAccumRef.current = 0;
      petComboRef.current += 1;
      const combo = petComboRef.current;

      triggerPetWiggle();
      recapBgm.playChibiPet?.(combo);

      const rect = e.currentTarget.getBoundingClientRect();
      spawnBurst(e.clientX, rect.top + rect.height * 0.2, 'pet');
      setPetBadge({ combo, visible: true });

      if (petPillTimerRef.current !== null) {
        window.clearTimeout(petPillTimerRef.current);
      }
      petPillTimerRef.current = window.setTimeout(() => {
        setPetBadge((prev) => ({ ...prev, visible: false }));
      }, PET_PILL_HIDE_MS);

      if (petResetTimerRef.current !== null) {
        window.clearTimeout(petResetTimerRef.current);
      }
      petResetTimerRef.current = window.setTimeout(() => {
        petComboRef.current = 0;
      }, PET_COMBO_RESET_MS);

      onActivate(profile.id, 'pet', combo);
    },
    [triggerPetWiggle, spawnBurst, onActivate, profile.id],
  );

  const handlePointerLeave = useCallback(() => {
    lastPointerXRef.current = null;
    travelAccumRef.current = 0;
  }, []);

  const handleImageError = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      if (img.dataset.fallbackApplied === 'true') return;
      img.dataset.fallbackApplied = 'true';
      img.src = profile.fallbackSprite;
    },
    [profile.fallbackSprite],
  );

  const shadowWidth = Math.round(size * 0.64);
  const shadowHeight = Math.max(8, Math.round(size * 0.11));

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.92 }}
      transition={
        reducedMotion
          ? { duration: 0.01 }
          : {
              type: 'spring',
              stiffness: 290,
              damping: 26,
              mass: 0.85,
              delay: isEncore ? index * 0.05 : 0,
            }
      }
      className="relative flex flex-col items-center select-none"
    >
      {/* Floating mono PET combo pill */}
      <AnimatePresence>
        {petBadge.visible && (
          <motion.span
            key={`pet-${petBadge.combo}`}
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.88 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.92 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.2, ease: 'easeOut' }}
            style={{
              fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
              backgroundColor: EDITORIAL_LIGHT_TOKENS.white,
              borderColor: EDITORIAL_LIGHT_TOKENS.accent,
              color: EDITORIAL_LIGHT_TOKENS.accent,
            }}
            className="pointer-events-none absolute -top-6 z-20 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] leading-none tracking-wider uppercase"
          >
            {petBadge.combo <= 1 ? 'PET x1' : `PET x${petBadge.combo}`}
          </motion.span>
        )}
      </AnimatePresence>

      <button
        ref={buttonRef}
        type="button"
        data-chibi-hit="true"
        aria-label={`Interact with ${profile.name}: click to bounce or move pointer across to pet`}
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="group relative flex flex-col items-center bg-transparent border-0 p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#003FAF] rounded-md"
      >
        {/* Outer pointer-follow micro-tilt + subtle parallax wrapper */}
        <motion.div
          style={{
            rotate: followRotate,
            x: followX,
            y: followY,
          }}
          className="relative flex flex-col items-center"
        >
          {/* Organic idle breathing loop */}
          <motion.div
            animate={
              reducedMotion
                ? undefined
                : {
                    y: [0, -3.5, 0],
                    scale: [1, 1.016, 1],
                  }
            }
            transition={
              reducedMotion
                ? undefined
                : {
                    duration: 2.7 + index * 0.18,
                    repeat: Infinity,
                    ease: 'easeInOut',
                    delay: index * 0.22,
                  }
            }
          >
            {/* Click squash-and-stretch + pet wiggle wrapper */}
            <motion.div
              style={{
                y: bounceY,
                scaleX: squashX,
                scaleY: squashY,
                rotate: petTilt,
                transformOrigin: '50% 88%',
              }}
            >
              <img
                src={profile.recapSprite}
                alt={profile.name}
                width={size}
                height={size}
                draggable={false}
                onError={handleImageError}
                style={{
                  width: `${size}px`,
                  height: `${size}px`,
                  imageRendering: 'pixelated',
                }}
                className="block select-none object-contain"
              />
            </motion.div>
          </motion.div>
        </motion.div>

        {/* Grounded neutral oval floor contact shadow scaling inversely with bounce */}
        <motion.div
          aria-hidden="true"
          style={{
            width: `${shadowWidth}px`,
            height: `${shadowHeight}px`,
            scaleX: shadowScaleX,
            opacity: shadowOpacity,
            backgroundColor: EDITORIAL_LIGHT_TOKENS.ink,
          }}
          className="-mt-1.5 rounded-full"
        />

        {/* Quiet short name label in Encore mode */}
        {isEncore && (
          <span
            style={{
              fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
              color: isFocused
                ? EDITORIAL_LIGHT_TOKENS.accent
                : EDITORIAL_LIGHT_TOKENS.muted,
            }}
            className="mt-1.5 text-[10px] tracking-wider uppercase transition-colors"
          >
            {profile.shortName}
          </span>
        )}
      </button>
    </motion.div>
  );
};

export const RecapChibiStage: React.FC<RecapChibiStageProps> = ({
  mode,
  activeChibiId,
  reducedMotion,
  onChibiInteract,
}) => {
  const [focusedChibiId, setFocusedChibiId] = useState<ChibiId>(activeChibiId);
  const [quoteIndices, setQuoteIndices] = useState<Record<ChibiId, number>>({
    yui: 0,
    mio: 0,
    ritsu: 0,
    mugi: 0,
    azusa: 0,
  });

  useEffect(() => {
    setFocusedChibiId(activeChibiId);
  }, [activeChibiId, mode]);

  const handleActorActivate = useCallback(
    (chibiId: ChibiId, kind: 'click' | 'pet', combo: number) => {
      setFocusedChibiId(chibiId);
      if (kind === 'click') {
        setQuoteIndices((prev) => ({
          ...prev,
          [chibiId]: (prev[chibiId] + 1) % 3,
        }));
      }
      onChibiInteract?.(chibiId, kind, combo);
    },
    [onChibiInteract],
  );

  const displayedChibiId = mode === 'solo' ? activeChibiId : focusedChibiId;
  const displayedProfile = CHIBI_PROFILES[displayedChibiId] ?? CHIBI_PROFILES.yui;
  const currentQuoteIndex = quoteIndices[displayedChibiId] ?? 0;
  const currentQuote =
    displayedProfile.quotes[currentQuoteIndex] ?? displayedProfile.quotes[0];

  return (
    <section
      aria-label="Interactive Chibi Stage"
      style={{
        backgroundColor: EDITORIAL_LIGHT_TOKENS.surface,
        borderColor: EDITORIAL_LIGHT_TOKENS.hairline,
      }}
      className="relative flex h-full w-full min-w-0 flex-col justify-between rounded-lg border px-3.5 py-3 @[320px]/stage:px-5 @[320px]/stage:py-4"
    >
      {/* Top quiet mono header */}
      <div className="flex items-center justify-between gap-1.5">
        <span
          style={{
            fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
            color: EDITORIAL_LIGHT_TOKENS.muted,
          }}
          className="truncate text-[10px] tracking-[0.06em] uppercase @[320px]/stage:text-[11px] @[320px]/stage:tracking-wider"
        >
          {mode === 'encore'
            ? 'Encore Cast / 5 Hosts'
            : `Host / ${displayedProfile.name}`}
        </span>
        <span
          style={{
            fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
            color: EDITORIAL_LIGHT_TOKENS.accent,
          }}
          className="shrink-0 text-[10px] tracking-[0.06em] uppercase @[320px]/stage:text-[11px] @[320px]/stage:tracking-wider"
        >
          Click or pet
        </span>
      </div>

      {/* Uncluttered central chibi spot */}
      <div className="relative my-auto flex min-h-[144px] w-full flex-col items-center justify-center py-3">
        {/* Subtle editorial stage pedestal ring */}
        <div
          aria-hidden="true"
          style={{
            borderColor: EDITORIAL_LIGHT_TOKENS.hairline,
            backgroundColor: EDITORIAL_LIGHT_TOKENS.canvas,
          }}
          className={`pointer-events-none absolute bottom-3 rounded-full border ${
            mode === 'encore' ? 'h-8 w-[88%] max-w-[360px]' : 'h-7 w-40'
          }`}
        />

        {mode === 'solo' ? (
          <div className="relative z-10 flex items-center justify-center">
            <AnimatePresence mode="popLayout">
              <ChibiActor
                key={displayedProfile.id}
                profile={displayedProfile}
                size={128}
                index={0}
                isEncore={false}
                isFocused
                reducedMotion={reducedMotion}
                onActivate={handleActorActivate}
              />
            </AnimatePresence>
          </div>
        ) : (
          <div className="relative z-10 flex w-full flex-wrap items-end justify-center gap-x-2.5 gap-y-3 @[320px]/stage:gap-x-3.5">
            {ENCORE_ORDER.map((id, idx) => (
              <ChibiActor
                key={id}
                profile={CHIBI_PROFILES[id]}
                size={64}
                index={idx}
                isEncore
                isFocused={focusedChibiId === id}
                reducedMotion={reducedMotion}
                onActivate={handleActorActivate}
              />
            ))}
          </div>
        )}
      </div>

      {/* Floating Editorial Light caption pill */}
      <div className="w-full min-w-0 pt-1">
        <div
          style={{
            backgroundColor: EDITORIAL_LIGHT_TOKENS.white,
            borderColor: EDITORIAL_LIGHT_TOKENS.hairline,
            color: EDITORIAL_LIGHT_TOKENS.ink,
          }}
          className="min-h-[54px] w-full min-w-0 rounded-md border px-3.5 py-2.5 flex items-center"
        >
          <AnimatePresence mode="wait">
            <motion.p
              key={`${displayedProfile.id}-${currentQuoteIndex}`}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{ duration: reducedMotion ? 0.01 : 0.16, ease: 'easeOut' }}
              className="m-0 min-w-0 break-words [overflow-wrap:anywhere] text-[12px] leading-[17px]"
              style={{ color: EDITORIAL_LIGHT_TOKENS.ink }}
            >
              <span
                style={{
                  fontFamily: "var(--font-mono, 'Fragment Mono', monospace)",
                  color: EDITORIAL_LIGHT_TOKENS.accent,
                }}
                className="mr-1.5 text-[11px] uppercase tracking-wide"
              >
                {displayedProfile.shortName}:
              </span>
              {currentQuote}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
};
