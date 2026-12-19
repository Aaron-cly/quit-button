import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import {
  BUTTON_CRACKS,
  BUTTON_LABEL_CHIPS,
  BUTTON_RIM_CHIPS,
  BUTTON_SCUFFS,
  COFFEE_DROPS,
  DESK_SLABS,
  FAULT_RAYS,
  HOUSING_SCARS,
  IMPACT_CENTER,
  LOOSE_LEAVES,
  POPPED_KEYCAPS,
  SHATTER_HITS,
  SOIL_CRUMBS,
  type ItemTransform,
  buildImpactParticles,
  computeButtonWearState,
  computeDeskVisualState,
  getCrackRayPath,
  getLooseLeafTransform,
  getPoppedKeycapTransform,
  getSlabTransform,
  getSoilCrumbOffset,
} from '../lib/deskPhysics';

import { useI18n } from '../i18n/context';
import { BUTTON_CAP_SHARDS } from '../lib/envelopeSequence';
import {
  OVERHEAT_SMOKE_HITS,
  SMASH_CHECK_IN_MODAL_HITS,
  formatSmashElapsed,
} from '../lib/officeIntervention';
import type { RepeatCalloutInfo } from '../lib/storage';
import { RepeatCallout } from './RepeatCallout';

interface SmashStatsInlineProps {
  localImpacts: number;
  targetHits: number;
  startAtMs: number | null;
  finishedElapsedMs: number | null;
}

function SmashStatsInline({
  localImpacts,
  targetHits,
  startAtMs,
  finishedElapsedMs,
}: SmashStatsInlineProps) {
  const { t } = useI18n();
  const [liveNowMs, setLiveNowMs] = useState<number>(() => Date.now());

  const isRunning =
    finishedElapsedMs === null &&
    startAtMs !== null &&
    localImpacts > 0 &&
    localImpacts < targetHits;

  useEffect(() => {
    if (!isRunning) return;
    setLiveNowMs(Date.now());
    const timerId = window.setInterval(() => {
      setLiveNowMs(Date.now());
    }, 100);
    return () => window.clearInterval(timerId);
  }, [isRunning]);

  const isFinished = finishedElapsedMs !== null;
  const rawElapsedMs = isFinished
    ? finishedElapsedMs
    : startAtMs !== null && localImpacts > 0
      ? Math.max(0, liveNowMs - startAtMs)
      : 0;
  const elapsedLabel = formatSmashElapsed(rawElapsedMs);

  return (
    <span id="smash-stats" className="inline-flex items-center gap-1.5 shrink-0">
      <span
        id="local-impacts"
        className="px-1.5 py-0.5 rounded text-xs font-bold tabular-nums shrink-0"
        style={{
          backgroundColor: 'var(--accent-soft)',
          color: 'var(--accent)',
        }}
      >
        {`${String(localImpacts).padStart(2, '0')}/${targetHits}`}
      </span>
      <span
        id="smash-timer"
        aria-label={t.desk.smashTimerAria(elapsedLabel)}
        title={t.desk.smashTimerAria(elapsedLabel)}
        className="px-1.5 py-0.5 rounded border text-xs font-semibold tabular-nums shrink-0 whitespace-nowrap"
        style={{
          backgroundColor: 'var(--card2)',
          borderColor: 'var(--rule)',
          color: 'var(--ink2)',
        }}
      >
        {elapsedLabel}
      </span>
    </span>
  );
}

interface OverheadDeskStageProps {
  coverOpen: boolean;
  fired: boolean;
  localImpacts: number;
  deskHits: number;
  impactSeq: number;
  smashMode?: boolean;
  smashTargetHits?: number;
  smashStartAtMs?: number | null;
  smashFinishedElapsedMs?: number | null;
  buttonBroken?: boolean;
  buttonBurstSeq?: number;
  buttonOoo?: boolean;
  buttonOooReturnYear?: number | null;
  buttonResigned?: boolean;
  repeatCallout?: RepeatCalloutInfo | null;
  onOpenCover: () => void;
  onCloseCover: () => void;
  onPressQuit: () => void;
  onResetDesk: () => void;
}

function driftStyle(t: ItemTransform, origin: string): CSSProperties {
  const scale = t.scale !== undefined ? ` scale(${t.scale})` : '';
  return {
    transform: `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) rotate(${t.rotate.toFixed(1)}deg)${scale}`,
    transformOrigin: origin,
  };
}

function hopStyle(dx: number, dy: number, ampRatio: number): CSSProperties {
  return {
    '--hop-x': `${(dx * ampRatio).toFixed(1)}px`,
    '--hop-y': `${(dy * ampRatio).toFixed(1)}px`,
  } as CSSProperties;
}

export function OverheadDeskStage({
  coverOpen,
  fired,
  localImpacts,
  deskHits,
  impactSeq,
  smashMode = false,
  smashTargetHits = SMASH_CHECK_IN_MODAL_HITS,
  smashStartAtMs = null,
  smashFinishedElapsedMs = null,
  buttonBroken = false,
  buttonBurstSeq = 0,
  buttonOoo = false,
  buttonOooReturnYear = null,
  buttonResigned = false,
  repeatCallout = null,
  onOpenCover,
  onCloseCover,
  onPressQuit,
  onResetDesk,
}: OverheadDeskStageProps) {
  const { t } = useI18n();
  const stageRef = useRef<HTMLDivElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  const deskSvgRef = useRef<SVGSVGElement>(null);

  const desk = useMemo(() => computeDeskVisualState(deskHits), [deskHits]);
  const buttonWear = useMemo(
    () => computeButtonWearState(deskHits, impactSeq),
    [deskHits, impactSeq],
  );
  const particles = useMemo(
    () => buildImpactParticles(deskHits, impactSeq),
    [deskHits, impactSeq],
  );

  // Trigger whole-table quake + button shake + SVG jostle on every slam
  useEffect(() => {
    if (impactSeq === 0) return;

    const stageEl = stageRef.current;
    if (stageEl) {
      stageEl.classList.remove('table-quake-hit');
      void stageEl.offsetWidth;
      stageEl.classList.add('table-quake-hit');
    }

    const shakeEl = shakeRef.current;
    if (shakeEl) {
      shakeEl.classList.remove('shake-hit');
      void shakeEl.offsetWidth;
      shakeEl.classList.add('shake-hit');
    }

    const svgEl = deskSvgRef.current;
    if (svgEl) {
      svgEl.classList.remove('desk-jostle-hit');
      void svgEl.getBoundingClientRect();
      svgEl.classList.add('desk-jostle-hit');
    }
  }, [impactSeq]);

  const smashActive = smashMode && localImpacts < smashTargetHits;
  const smashCompleted =
    smashMode && smashFinishedElapsedMs !== null && localImpacts === smashTargetHits;
  const showSmashStats = smashActive || smashCompleted;
  const smashProgressPct = Math.min(
    100,
    Math.round((localImpacts / Math.max(1, smashTargetHits)) * 100),
  );

  const oooYear = buttonOooReturnYear ?? new Date().getFullYear() + 1;
  const isOverheated = deskHits >= OVERHEAT_SMOKE_HITS && !buttonOoo && !buttonResigned;
  const smokeIntensity = isOverheated
    ? Math.min(1, 0.38 + ((deskHits - OVERHEAT_SMOKE_HITS) / 45) * 0.62)
    : 0;

  const localizedDamageStatus = desk.statusKey ? t.desk.damageStatus[desk.statusKey] : null;
  const armStatusText = smashActive
    ? coverOpen
      ? desk.isShattered
        ? t.desk.statusSmashShattered(smashTargetHits)
        : t.desk.statusSmashGo(smashTargetHits)
      : t.desk.statusSmashLift
    : coverOpen
      ? buttonResigned
        ? t.desk.statusButtonResigned
        : buttonOoo
          ? t.desk.statusButtonOoo(oooYear)
          : buttonBroken
            ? t.desk.statusSwitchExposed
            : (localizedDamageStatus ?? (fired ? t.desk.statusArmedSent : t.desk.statusArmedReady))
      : desk.isShattered
        ? t.desk.statusDeskShatteredLift
        : t.desk.statusSafeLift;

  const stageShakeVars: CSSProperties = {
    aspectRatio: '460 / 420',
    borderColor: desk.isShattered ? 'rgba(255, 59, 31, 0.45)' : 'var(--rule)',
    boxShadow: 'var(--shadow)',
    backgroundColor: 'var(--desk-under)',
    '--shake-amp': `${desk.shakeAmpPx.toFixed(1)}px`,
    '--shake-rot': `${desk.shakeRotDeg.toFixed(2)}deg`,
    '--shake-dur': `${desk.shakeDurationMs}ms`,
  } as CSSProperties;

  const hopAmp = 0.55 + desk.progress * 1.15;
  const poppedKeycaps = POPPED_KEYCAPS.filter((k) => deskHits >= k.minHits);
  const coffeeDrops = COFFEE_DROPS.filter((d) => deskHits >= d.minHits);
  const soilCrumbs = SOIL_CRUMBS.filter((s) => deskHits >= s.minHits);
  const looseLeaves = LOOSE_LEAVES.filter((l) => deskHits >= l.minHits);
  const buttonScuffs = BUTTON_SCUFFS.filter((s) => deskHits >= s.minHits);
  const buttonCracks = BUTTON_CRACKS.filter((c) => deskHits >= c.minHits);
  const buttonRimChips = BUTTON_RIM_CHIPS.filter((c) => deskHits >= c.minHits);
  const buttonLabelChips = BUTTON_LABEL_CHIPS.filter((c) => deskHits >= c.minHits);
  const housingScars = HOUSING_SCARS.filter((s) => deskHits >= s.minHits);

  const buttonWearVars = {
    '--wear-sag': `${Math.round(buttonWear.depressPx)}px`,
    '--wear-lip-loss': `${buttonWear.lipLossPx}px`,
    '--cap-tilt': `${buttonWear.capTiltDeg}deg`,
    '--cap-brightness': `${buttonWear.capBrightness}`,
    '--cap-saturate': `${buttonWear.capSaturate}`,
  } as CSSProperties;

  // Switch to individual clipped slabs starting at hit 8 so pre-split -> shatter animates seamlessly
  const useFracturedSlabs = deskHits >= SHATTER_HITS - 2;
  const crackStrokeWidth = deskHits >= 4 ? Math.min(4.2, 1.1 + (deskHits - 4) * 0.62) : 0;
  const steamOpacity = Math.max(0.08, 1 - desk.coffeeSpillLevel * 1.1);
  const coffeeInnerRadius = Math.max(13, 24 - desk.coffeeSpillLevel * 10);

  return (
    <div id="block-hardware" className="hero-block-hardware relative min-w-0 w-full">
      <div
        ref={stageRef}
        id="button-desk-stage"
        data-desk-stage={desk.stage}
        data-desk-hits={deskHits}
        className="desk-stage-container relative w-full overflow-hidden rounded-2xl border"
        style={stageShakeVars}
      >
        {/* Locked Scene 1: Next to Keyboard (Overhead Office Desk — Destructible) */}
        <svg
          ref={deskSvgRef}
          aria-hidden="true"
          className="desk-jostle-target pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 460 420"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <defs>
            {/* Reusable intact wood tabletop + stitched desk mat + beveled front edge */}
            <g id="desk-surface-art">
              <rect x="0" y="0" width="460" height="404" fill="var(--desk-wood)" />
              <g stroke="var(--desk-wood-grain)" strokeWidth="1.2" opacity="0.55">
                <line x1="0" y1="36" x2="460" y2="36" />
                <line x1="0" y1="98" x2="460" y2="98" />
                <line x1="0" y1="184" x2="460" y2="184" />
                <line x1="0" y1="276" x2="460" y2="276" />
                <line x1="0" y1="358" x2="460" y2="358" />
              </g>

              {/* Stitched Desk Mat */}
              <rect
                x="14"
                y="14"
                width="432"
                height="378"
                rx="14"
                fill="var(--desk-mat)"
                stroke="var(--desk-mat-border)"
                strokeWidth="1.8"
              />
              <rect
                x="21"
                y="21"
                width="418"
                height="364"
                rx="10"
                stroke="var(--desk-mat-stitch)"
                strokeWidth="1"
                strokeDasharray="4 4"
                opacity="0.72"
              />

              {/* Front Beveled Wood Edge */}
              <rect x="0" y="400" width="460" height="4" fill="var(--desk-front-hi)" />
              <rect x="0" y="404" width="460" height="16" fill="var(--desk-front)" />
            </g>

            {/* Exact fault-line clip paths for the 8 shatter slabs */}
            {DESK_SLABS.map((slab) => (
              <clipPath key={slab.id} id={`clip-${slab.id}`}>
                <path d={slab.clipPathD} />
              </clipPath>
            ))}

            <filter id="slab-shadow" x="-15%" y="-15%" width="130%" height="130%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#000000" floodOpacity="0.62" />
            </filter>

            <radialGradient id="abyss-vignette" cx="50%" cy="60%" r="58%">
              <stop offset="0%" stopColor="#030507" stopOpacity="0.96" />
              <stop offset="100%" stopColor="var(--desk-under)" stopOpacity="0.85" />
            </radialGradient>
          </defs>

          {/* LAYER 0: Under-Desk Void & Steel Support Frame (revealed when cracked/shattered) */}
          <g>
            <rect x="0" y="0" width="460" height="420" fill="url(#abyss-vignette)" />
            {/* Exposed steel desk rails & cross-braces */}
            <rect x="0" y="88" width="460" height="14" fill="var(--under-beam)" opacity="0.65" />
            <rect x="0" y="308" width="460" height="14" fill="var(--under-beam)" opacity="0.65" />
            <rect x="112" y="88" width="12" height="234" fill="var(--under-beam)" opacity="0.52" />
            <rect x="336" y="88" width="12" height="234" fill="var(--under-beam)" opacity="0.52" />
            {/* Subtle bolt heads on steel frame */}
            <g fill="rgba(255,255,255,0.14)">
              <circle cx="118" cy="95" r="2.2" />
              <circle cx="342" cy="95" r="2.2" />
              <circle cx="118" cy="315" r="2.2" />
              <circle cx="342" cy="315" r="2.2" />
            </g>
            {/* Shattered wood splinters fallen onto the floor below */}
            {desk.isShattered && (
              <g fill="var(--desk-wood-grain)" stroke="var(--wood-splinter)" strokeWidth="0.9" opacity="0.72">
                <polygon points="196,216 222,208 214,226 192,222" />
                <polygon points="248,274 276,282 262,294 240,284" />
                <polygon points="212,286 234,296 220,308 202,294" />
                <polygon points="244,218 268,224 256,238 238,228" />
                <polygon points="172,248 194,254 186,268 164,258" />
              </g>
            )}
          </g>

          {/* LAYER 1: Tabletop Surface (intact single sheet OR 8 pre-split / shattered slabs) */}
          {!useFracturedSlabs ? (
            <use href="#desk-surface-art" />
          ) : (
            <g>
              {DESK_SLABS.map((slab, idx) => {
                const t = getSlabTransform(slab, idx, deskHits);
                return (
                  <g
                    key={slab.id}
                    className="desk-slab"
                    style={{
                      transform: `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) rotate(${t.rotate.toFixed(1)}deg) scale(${t.scale})`,
                      transformOrigin: `${slab.originX}px ${slab.originY}px`,
                      filter: desk.isShattered ? 'url(#slab-shadow)' : undefined,
                    }}
                  >
                    <g clipPath={`url(#clip-${slab.id})`}>
                      <use href="#desk-surface-art" />
                      {/* Raw splintered wood bevel along broken edges */}
                      <path
                        d={slab.clipPathD}
                        fill="none"
                        stroke="var(--wood-splinter)"
                        strokeWidth={desk.isShattered ? 4.4 : 2.2}
                        strokeLinejoin="miter"
                      />
                      <path
                        d={slab.clipPathD}
                        fill="none"
                        stroke="var(--crack-void)"
                        strokeWidth={desk.isShattered ? 1.8 : 1.1}
                        opacity="0.78"
                      />
                    </g>
                  </g>
                );
              })}
            </g>
          )}

          {/* LAYER 2: Progressive Fault Cracks (hits 4..9, before full slab collapse) */}
          {deskHits >= 4 && !desk.isShattered && (
            <g strokeLinecap="round" strokeLinejoin="round">
              {/* Splintered wood rim around impact center */}
              <circle
                cx={IMPACT_CENTER[0]}
                cy={IMPACT_CENTER[1]}
                r={58 + (deskHits - 4) * 5}
                stroke="var(--crack-void)"
                strokeWidth={1 + (deskHits - 4) * 0.25}
                strokeDasharray="12 9 5 11"
                opacity={0.35 + (deskHits - 4) * 0.08}
              />

              {FAULT_RAYS.map((ray) => {
                const d = getCrackRayPath(ray, deskHits);
                if (!d) return null;
                return (
                  <g key={ray.id}>
                    {/* Lighter raw-wood splinter edge */}
                    <path
                      d={d}
                      stroke="var(--wood-splinter)"
                      strokeWidth={crackStrokeWidth + 2.2}
                      opacity={0.7}
                    />
                    {/* Deep dark crack void */}
                    <path
                      d={d}
                      stroke="var(--crack-void)"
                      strokeWidth={crackStrokeWidth}
                    />
                    {/* Secondary spiderweb splinter branches */}
                    {ray.branches
                      .filter((b) => deskHits >= b.minHits)
                      .map((b, idx) => (
                        <g key={`${ray.id}-b-${idx}`}>
                          <path
                            d={b.d}
                            stroke="var(--wood-splinter)"
                            strokeWidth={Math.max(1.6, crackStrokeWidth * 0.8)}
                            opacity="0.6"
                          />
                          <path
                            d={b.d}
                            stroke="var(--crack-void)"
                            strokeWidth={Math.max(0.9, crackStrokeWidth * 0.55)}
                          />
                        </g>
                      ))}
                  </g>
                );
              })}
            </g>
          )}

          {/* LAYER 3: Expanding Coffee Spill Puddle & Persistent Spatter Drops */}
          {deskHits >= 1 && (
            <g
              className="desk-item-drift"
              style={
                desk.isShattered
                  ? { transform: 'translate(-18px, 6px) rotate(-5deg)', transformOrigin: '78px 236px' }
                  : undefined
              }
            >
              {/* Primary spreading coffee lake (starts visibly pooling at hit 2+) */}
              {deskHits >= 2 && (
                <g
                  className="coffee-puddle-grow"
                  style={{
                    transform: `scale(${(0.45 + desk.coffeeSpillLevel * 0.72).toFixed(2)})`,
                    opacity: Math.min(0.94, 0.62 + desk.coffeeSpillLevel * 0.32),
                  }}
                >
                  <path
                    d="M52 206 C78 190, 118 202, 126 226 C136 254, 120 278, 96 286 C72 294, 42 282, 34 256 C28 234, 34 218, 52 206 Z"
                    fill="var(--coffee-spill)"
                  />
                  {/* Glossy liquid highlight */}
                  <path
                    d="M56 218 C74 210, 96 214, 108 228"
                    stroke="var(--coffee-gloss)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Large overflow puddle reaching sticky note & button edge (hit 4+) */}
              {deskHits >= 4 && (
                <g
                  className="coffee-puddle-grow"
                  style={{
                    transform: `scale(${(0.55 + Math.min(1, (deskHits - 3) / 4) * 0.55).toFixed(2)})`,
                    opacity: 0.88,
                  }}
                >
                  <path
                    d="M84 236 C116 226, 152 240, 156 266 C160 288, 134 308, 104 316 C76 322, 46 312, 36 290 C28 272, 54 244, 84 236 Z"
                    fill="var(--coffee-spill)"
                  />
                  <path
                    d="M98 250 C118 248, 134 256, 140 270"
                    stroke="var(--coffee-gloss)"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Deep runaway coffee tendrils creeping toward cracks (hit 6+) */}
              {deskHits >= 6 && (
                <path
                  d="M118 286 C138 294, 154 310, 144 328 C134 342, 106 336, 94 318 C86 306, 102 280, 118 286 Z"
                  fill="var(--coffee-spill)"
                  opacity="0.82"
                />
              )}

              {/* Persistent spatter droplets */}
              {coffeeDrops.map((drop, i) => (
                <ellipse
                  key={`drop-${i}`}
                  cx={drop.cx}
                  cy={drop.cy}
                  rx={drop.rx}
                  ry={drop.ry}
                  fill="var(--coffee-spill)"
                  opacity="0.88"
                  transform={`rotate(${drop.rotate} ${drop.cx} ${drop.cy})`}
                />
              ))}
            </g>
          )}

          {/* LAYER 4: Monitor Base Foot & Screen Glow */}
          <g className="desk-item-drift" style={driftStyle(desk.items.monitor, '220px 8px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(0, -2.5, hopAmp)}>
              <ellipse
                cx="220"
                cy="14"
                rx="140"
                ry="26"
                fill="var(--screen-glow)"
                opacity={desk.isShattered ? 0.45 : 1}
              />
              <rect
                x="150"
                y="-8"
                width="140"
                height="30"
                rx="6"
                fill="var(--obj-body-dark)"
                stroke="var(--obj-stroke)"
                strokeWidth="1.5"
              />
              <rect
                x="196"
                y="-2"
                width="48"
                height="14"
                rx="3"
                fill="var(--obj-body-hi)"
                stroke="var(--obj-stroke)"
                strokeWidth="1.2"
              />
            </g>
          </g>

          {/* Braided USB Cord into Button C (snaps with sparks on shatter!) */}
          <g>
            {!desk.isShattered ? (
              <g
                className="desk-item-drift"
                style={
                  deskHits >= 6
                    ? { transform: 'translate(-2px, 2px) rotate(-2deg)', transformOrigin: '230px 160px' }
                    : undefined
                }
              >
                <path
                  d="M230 166 C230 144, 248 148, 248 134"
                  stroke="var(--obj-stroke)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <path
                  d="M230 166 C230 144, 248 148, 248 134"
                  stroke="var(--obj-body-hi)"
                  strokeWidth="1.4"
                  strokeDasharray="2.5 3.5"
                  strokeLinecap="round"
                />
                <rect
                  x="223"
                  y="158"
                  width="14"
                  height="10"
                  rx="2"
                  fill="var(--obj-body-hi)"
                  stroke="var(--obj-stroke)"
                  strokeWidth="1.2"
                />
              </g>
            ) : (
              /* Snapped USB cable with exposed wires & flickering spark */
              <g>
                <path
                  d="M248 130 C248 142, 240 144, 236 151"
                  stroke="var(--obj-stroke)"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                <path
                  d="M227 170 C225 164, 224 161, 222 158"
                  stroke="var(--obj-stroke)"
                  strokeWidth="4.2"
                  strokeLinecap="round"
                />
                {/* Frayed copper wires */}
                <path d="M236 151 L232 156 M236 151 L239 156" stroke="#f59e0b" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M222 158 L218 153 M222 158 L226 154" stroke="#ef4444" strokeWidth="1.3" strokeLinecap="round" />
                {/* Flickering electric spark */}
                <g className="usb-spark">
                  <path
                    d="M230 150 L232 154 L237 153 L233 157 L235 161 L230 158 L225 161 L227 156 L223 153 L228 154 Z"
                    fill="#fde047"
                  />
                </g>
              </g>
            )}
          </g>

          {/* Full Mechanical Office Keyboard */}
          <g className="desk-item-drift" style={driftStyle(desk.items.keyboard, '177px 88px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(-3, -4.5, hopAmp)}>
              <g transform="translate(28, 38)">
                <rect x="4" y="6" width="298" height="100" rx="9" fill="rgba(0,0,0,0.34)" />
                <rect
                  x="0"
                  y="0"
                  width="298"
                  height="100"
                  rx="9"
                  fill="var(--obj-body-dark)"
                  stroke="var(--obj-stroke)"
                  strokeWidth="1.8"
                />
                <rect x="5" y="5" width="288" height="90" rx="6" fill="var(--obj-body)" />
                {/* Row 1: Red ESC + keys + Backspace */}
                <rect x="10" y="10" width="17" height="15" rx="2.5" fill="var(--accent)" />
                <g fill="var(--keycap)" stroke="var(--obj-stroke-soft)" strokeWidth="0.8">
                  <rect x="31" y="10" width="16" height="15" rx="2.5" />
                  <rect x="50" y="10" width="16" height="15" rx="2.5" />
                  <rect x="69" y="10" width="16" height="15" rx="2.5" />
                  <rect x="88" y="10" width="16" height="15" rx="2.5" />
                  <rect x="107" y="10" width="16" height="15" rx="2.5" />
                  <rect x="126" y="10" width="16" height="15" rx="2.5" />
                  <rect x="145" y="10" width="16" height="15" rx="2.5" />
                  <rect x="164" y="10" width="16" height="15" rx="2.5" />
                  <rect x="183" y="10" width="16" height="15" rx="2.5" />
                  <rect x="202" y="10" width="16" height="15" rx="2.5" />
                  <rect x="221" y="10" width="16" height="15" rx="2.5" />
                  <rect x="240" y="10" width="16" height="15" rx="2.5" />
                </g>
                <rect
                  x="259"
                  y="10"
                  width="29"
                  height="15"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                {/* Row 2 */}
                <rect
                  x="10"
                  y="29"
                  width="24"
                  height="15"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                <g fill="var(--keycap)" stroke="var(--obj-stroke-soft)" strokeWidth="0.8">
                  <rect x="37" y="29" width="16" height="15" rx="2.5" />
                  <rect x="56" y="29" width="16" height="15" rx="2.5" />
                  <rect x="75" y="29" width="16" height="15" rx="2.5" />
                  <rect x="94" y="29" width="16" height="15" rx="2.5" />
                  <rect x="113" y="29" width="16" height="15" rx="2.5" />
                  <rect x="132" y="29" width="16" height="15" rx="2.5" />
                  <rect x="151" y="29" width="16" height="15" rx="2.5" />
                  <rect x="170" y="29" width="16" height="15" rx="2.5" />
                  <rect x="189" y="29" width="16" height="15" rx="2.5" />
                  <rect x="208" y="29" width="16" height="15" rx="2.5" />
                  <rect x="227" y="29" width="16" height="15" rx="2.5" />
                  <rect x="246" y="29" width="16" height="15" rx="2.5" />
                </g>
                <rect
                  x="265"
                  y="29"
                  width="23"
                  height="15"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                {/* Row 3 + Teal Enter */}
                <rect
                  x="10"
                  y="48"
                  width="29"
                  height="15"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                <g fill="var(--keycap)" stroke="var(--obj-stroke-soft)" strokeWidth="0.8">
                  <rect x="42" y="48" width="16" height="15" rx="2.5" />
                  <rect x="61" y="48" width="16" height="15" rx="2.5" />
                  <rect x="80" y="48" width="16" height="15" rx="2.5" />
                  <rect x="99" y="48" width="16" height="15" rx="2.5" />
                  <rect x="118" y="48" width="16" height="15" rx="2.5" />
                  <rect x="137" y="48" width="16" height="15" rx="2.5" />
                  <rect x="156" y="48" width="16" height="15" rx="2.5" />
                  <rect x="175" y="48" width="16" height="15" rx="2.5" />
                  <rect x="194" y="48" width="16" height="15" rx="2.5" />
                  <rect x="213" y="48" width="16" height="15" rx="2.5" />
                  <rect x="232" y="48" width="16" height="15" rx="2.5" />
                </g>
                <rect
                  x="251"
                  y="48"
                  width="37"
                  height="15"
                  rx="2.5"
                  fill="var(--stamp)"
                  opacity="0.82"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                {/* Row 4 + Sculpted Spacebar */}
                <rect
                  x="10"
                  y="67"
                  width="24"
                  height="16"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                <rect
                  x="37"
                  y="67"
                  width="22"
                  height="16"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                <rect
                  x="62"
                  y="67"
                  width="132"
                  height="16"
                  rx="2.5"
                  fill="var(--keycap-hi)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                <rect
                  x="197"
                  y="67"
                  width="22"
                  height="16"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                <rect
                  x="222"
                  y="67"
                  width="20"
                  height="16"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />
                <rect
                  x="245"
                  y="67"
                  width="43"
                  height="16"
                  rx="2.5"
                  fill="var(--keycap-mod)"
                  stroke="var(--obj-stroke-soft)"
                  strokeWidth="0.8"
                />

                {/* Exposed dark mechanical switch sockets where keycaps popped off */}
                {poppedKeycaps.map((k) => (
                  <g key={`sock-${k.id}`}>
                    <rect
                      x={k.socketX}
                      y={k.socketY}
                      width={k.socketW}
                      height={k.socketH}
                      rx="2"
                      fill="var(--crack-void)"
                      stroke="var(--obj-stroke-soft)"
                      strokeWidth="0.8"
                    />
                    {/* Tiny MX cross stem */}
                    <path
                      d={`M${k.socketX + k.socketW / 2 - 2.5} ${k.socketY + k.socketH / 2} h5 M${k.socketX + k.socketW / 2} ${k.socketY + k.socketH / 2 - 2.5} v5`}
                      stroke="var(--accent)"
                      strokeWidth="1.2"
                      opacity="0.7"
                    />
                  </g>
                ))}
              </g>
            </g>
          </g>

          {/* Loose popped keycaps scattered on the desk */}
          {poppedKeycaps.map((k, idx) => {
            const t = getPoppedKeycapTransform(k, idx, deskHits);
            return (
              <g
                key={k.id}
                className="desk-item-drift"
                style={{
                  transform: `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) rotate(${t.rotate.toFixed(1)}deg)`,
                  transformOrigin: `${k.socketW / 2}px ${k.socketH / 2}px`,
                }}
              >
                <rect x="2" y="2.5" width={k.socketW} height={k.socketH} rx="2.5" fill="rgba(0,0,0,0.34)" />
                <rect
                  x="0"
                  y="0"
                  width={k.socketW}
                  height={k.socketH}
                  rx="2.5"
                  fill={k.color}
                  stroke="var(--obj-stroke)"
                  strokeWidth="0.9"
                />
              </g>
            );
          })}

          {/* Monitor Sticky Note (tilts on hits 1-2, detaches & lands on desk hit 3+) */}
          <g className="desk-item-drift" style={driftStyle(desk.items.monitorSticky, '315px 16px')}>
            <g
              key={impactSeq}
              className={impactSeq > 0 && deskHits >= 3 ? 'item-hop-hit' : ''}
              style={hopStyle(2.5, -3.5, hopAmp)}
            >
              <g transform="translate(296, 4) rotate(5)">
                <rect x="2" y="2" width="38" height="24" rx="2" fill="rgba(0,0,0,0.22)" />
                <rect
                  x="0"
                  y="0"
                  width="38"
                  height="24"
                  rx="2"
                  fill="var(--sticky-bg)"
                  stroke="rgba(0,0,0,0.16)"
                  strokeWidth="0.9"
                />
                <line
                  x1="6"
                  y1="10"
                  x2="28"
                  y2="10"
                  stroke="var(--sticky-ink)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
                <line
                  x1="6"
                  y1="16"
                  x2="20"
                  y2="16"
                  stroke="var(--sticky-ink)"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  opacity="0.65"
                />
              </g>
            </g>
          </g>

          {/* Ergonomic Wireless Mouse */}
          <g className="desk-item-drift" style={driftStyle(desk.items.mouse, '378px 89px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(5, -4, hopAmp)}>
              <g transform="translate(352, 48)">
                <rect x="4" y="6" width="52" height="82" rx="26" fill="rgba(0,0,0,0.3)" />
                <rect
                  x="0"
                  y="0"
                  width="52"
                  height="82"
                  rx="26"
                  fill="var(--obj-body-hi)"
                  stroke="var(--obj-stroke)"
                  strokeWidth="1.8"
                />
                <line x1="26" y1="0" x2="26" y2="32" stroke="var(--obj-stroke)" strokeWidth="1.2" />
                <path d="M2 32 Q26 36 50 32" stroke="var(--obj-stroke-soft)" strokeWidth="1.1" />
                <rect x="23" y="11" width="6" height="14" rx="3" fill="var(--obj-stroke)" />
              </g>
            </g>
          </g>

          {/* Cork Coaster (moves independently from mug so mug slides off!) */}
          <g className="desk-item-drift" style={driftStyle(desk.items.coaster, '67px 219px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(-3.5, -1.5, hopAmp)}>
              <g transform="translate(22, 174)">
                <circle cx="48" cy="48" r="39" fill="rgba(0,0,0,0.24)" />
                <circle
                  cx="45"
                  cy="45"
                  r="39"
                  fill="var(--coaster)"
                  stroke="var(--obj-stroke)"
                  strokeWidth="1.4"
                />
                <circle
                  cx="45"
                  cy="45"
                  r="34"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {/* Coffee ring left behind on coaster once mug slides away */}
                {deskHits >= 2 && (
                  <circle
                    cx="45"
                    cy="45"
                    r="27"
                    stroke="var(--coffee-spill)"
                    strokeWidth="2.2"
                    opacity="0.58"
                  />
                )}
              </g>
            </g>
          </g>

          {/* Steaming Ceramic Coffee Mug (slides off coaster, sloshes, cracks, shatters!) */}
          <g className="desk-item-drift" style={driftStyle(desk.items.mug, '67px 219px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(-5.5, -2.5, hopAmp)}>
              <g transform="translate(22, 174)">
                <circle cx="48" cy="49" r="31" fill="rgba(0,0,0,0.26)" />
                <path
                  d="M74 35 C90 35, 90 55, 74 55"
                  stroke="var(--mug-shade)"
                  strokeWidth="7.5"
                  strokeLinecap="round"
                />
                <path
                  d="M74 35 C86 35, 86 55, 74 55"
                  stroke={deskHits >= 2 ? 'var(--desk-mat)' : 'var(--coaster)'}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle
                  cx="45"
                  cy="45"
                  r="30"
                  fill="var(--mug-body)"
                  stroke="var(--obj-stroke)"
                  strokeWidth="1.6"
                />
                {/* Draining coffee interior */}
                <circle
                  cx={45 + desk.coffeeSpillLevel * 3.5}
                  cy={45 + desk.coffeeSpillLevel * 2.5}
                  r={coffeeInnerRadius}
                  fill="var(--coffee)"
                />
                {/* Animated coffee slosh ripple on impact */}
                {impactSeq > 0 && deskHits <= 7 && (
                  <circle
                    key={`rip-${impactSeq}`}
                    cx="45"
                    cy="45"
                    r="18"
                    stroke="var(--coffee-gloss)"
                    strokeWidth="2"
                    className="coffee-ripple-anim"
                  />
                )}
                <path
                  d="M31 35 A16 16 0 0 1 55 30"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />

                {/* Ceramic hairline cracks on mug (hit 6+) */}
                {desk.mugCracked && (
                  <g stroke="var(--crack-void)" strokeWidth="1.4" strokeLinecap="round">
                    <path d="M22 28 L33 36 L29 44" />
                    <path d="M62 21 L54 31 L58 37" />
                    {desk.isShattered && <path d="M38 74 L43 58 L54 64" strokeWidth="1.8" />}
                  </g>
                )}

                {/* Broken white ceramic mug shards on shatter */}
                {desk.isShattered && (
                  <g fill="var(--mug-body)" stroke="var(--obj-stroke)" strokeWidth="1.1">
                    <polygon points="82,66 96,62 92,76 80,74" />
                    <polygon points="10,72 22,68 18,82 8,79" />
                    <polygon points="62,84 74,80 70,92" />
                  </g>
                )}

                {/* Steam fades out as coffee spills */}
                <g opacity={steamOpacity}>
                  <path
                    className="steam-1"
                    d="M37 22 C32 12, 41 4, 36 -5"
                    stroke="var(--obj-stroke)"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    opacity="0.65"
                  />
                  <path
                    className="steam-2"
                    d="M51 20 C56 10, 47 2, 52 -7"
                    stroke="var(--obj-stroke)"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    opacity="0.55"
                  />
                </g>
              </g>
            </g>
          </g>

          {/* Yellow Sticky Note */}
          <g className="desk-item-drift" style={driftStyle(desk.items.stickyNote, '62px 322px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(-4.5, 4, hopAmp)}>
              <g transform="translate(24, 286) rotate(-6)">
                <rect x="3" y="4" width="76" height="72" rx="2" fill="rgba(0,0,0,0.24)" />
                <rect
                  x="0"
                  y="0"
                  width="76"
                  height="72"
                  rx="2"
                  fill="var(--sticky-bg)"
                  stroke="rgba(0,0,0,0.18)"
                  strokeWidth="1"
                />
                <rect x="0" y="0" width="76" height="12" fill="rgba(0,0,0,0.08)" />
                <rect x="10" y="23" width="48" height="4" rx="2" fill="var(--sticky-ink)" opacity="0.78" />
                <rect x="10" y="34" width="56" height="4" rx="2" fill="var(--sticky-ink)" opacity="0.58" />
                <rect x="10" y="45" width="38" height="4" rx="2" fill="var(--sticky-ink)" opacity="0.58" />
                <line
                  x1="10"
                  y1="56"
                  x2="54"
                  y2="56"
                  stroke="var(--accent)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {/* Coffee stain soaking into corner of sticky note at hit 4+ */}
                {deskHits >= 4 && (
                  <path
                    d="M36 0 L76 0 L76 32 C64 34, 52 26, 46 16 C42 10, 40 4, 36 0 Z"
                    fill="var(--coffee-spill)"
                    opacity={deskHits >= 6 ? 0.56 : 0.36}
                  />
                )}
              </g>
            </g>
          </g>

          {/* Ballpoint Pen (rolls further every click!) */}
          <g className="desk-item-drift" style={driftStyle(desk.items.pen, '114px 330px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(-4, 5.5, hopAmp)}>
              <g transform="translate(110, 288) rotate(12)">
                <rect x="2" y="2" width="9" height="78" rx="4" fill="rgba(0,0,0,0.22)" />
                <rect
                  x="0"
                  y="0"
                  width="9"
                  height="78"
                  rx="4"
                  fill="var(--obj-body-hi)"
                  stroke="var(--obj-stroke)"
                  strokeWidth="1.3"
                />
                <polygon points="1,78 8,78 4.5,89" fill="var(--obj-stroke)" />
                <rect x="8" y="12" width="2.5" height="20" rx="1.2" fill="var(--accent)" />
              </g>
            </g>
          </g>

          {/* Torn loose notepad page drifting out at hit 6+ */}
          {desk.items.loosePage.visible && (
            <g className="desk-item-drift" style={driftStyle(desk.items.loosePage, '380px 230px')}>
              <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(4, 2.5, hopAmp)}>
                <g transform="translate(342, 174)">
                  <rect x="3" y="4" width="84" height="104" rx="3" fill="rgba(0,0,0,0.22)" />
                  <rect
                    x="0"
                    y="0"
                    width="84"
                    height="104"
                    rx="3"
                    fill="var(--paper-sheet)"
                    stroke="var(--obj-stroke)"
                    strokeWidth="1.2"
                    opacity="0.94"
                  />
                  <g stroke="var(--paper-line)" strokeWidth="1">
                    <line x1="8" y1="22" x2="74" y2="22" />
                    <line x1="8" y1="38" x2="74" y2="38" />
                    <line x1="8" y1="54" x2="74" y2="54" />
                    <line x1="8" y1="70" x2="74" y2="70" />
                  </g>
                  <rect x="10" y="16" width="38" height="3.5" rx="1.5" fill="var(--obj-stroke)" opacity="0.36" />
                  <rect x="10" y="32" width="52" height="3.5" rx="1.5" fill="var(--obj-stroke)" opacity="0.28" />
                </g>
              </g>
            </g>
          )}

          {/* Spiral Office Notepad */}
          <g className="desk-item-drift" style={driftStyle(desk.items.notepad, '388px 228px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(5.5, 1.5, hopAmp)}>
              <g transform="translate(342, 168) rotate(3)">
                <rect x="4" y="10" width="92" height="114" rx="4" fill="rgba(0,0,0,0.26)" />
                <rect
                  x="0"
                  y="6"
                  width="92"
                  height="114"
                  rx="4"
                  fill="var(--paper-sheet)"
                  stroke="var(--obj-stroke)"
                  strokeWidth="1.5"
                />
                <g stroke="var(--obj-stroke)" strokeWidth="2" strokeLinecap="round">
                  <line x1="14" y1="2" x2="14" y2="11" />
                  <line x1="28" y1="2" x2="28" y2="11" />
                  <line x1="42" y1="2" x2="42" y2="11" />
                  <line x1="56" y1="2" x2="56" y2="11" />
                  <line x1="70" y1="2" x2="70" y2="11" />
                  <line x1="82" y1="2" x2="82" y2="11" />
                </g>
                <g stroke="var(--paper-line)" strokeWidth="1">
                  <line x1="10" y1="26" x2="82" y2="26" />
                  <line x1="10" y1="42" x2="82" y2="42" />
                  <line x1="10" y1="58" x2="82" y2="58" />
                  <line x1="10" y1="74" x2="82" y2="74" />
                  <line x1="10" y1="90" x2="82" y2="90" />
                  <line x1="10" y1="106" x2="82" y2="106" />
                </g>
                <rect x="13" y="20" width="44" height="4" rx="2" fill="var(--obj-stroke)" opacity="0.48" />
                <rect x="13" y="36" width="58" height="4" rx="2" fill="var(--obj-stroke)" opacity="0.38" />
                <line x1="11" y1="38" x2="74" y2="38" stroke="var(--accent)" strokeWidth="2" />
                <rect x="13" y="52" width="48" height="4" rx="2" fill="var(--obj-stroke)" opacity="0.38" />
                <rect x="13" y="68" width="36" height="4" rx="2" fill="var(--obj-stroke)" opacity="0.32" />
              </g>
            </g>
          </g>

          {/* Spilled Potting Soil Crumbs & Loose Succulent Leaves */}
          {soilCrumbs.length > 0 && (
            <g>
              {soilCrumbs.map((crumb, i) => {
                const offset = getSoilCrumbOffset(i, deskHits);
                return (
                  <g
                    key={`soil-${i}`}
                    className="desk-item-drift"
                    style={{
                      transform: `translate(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px)`,
                    }}
                  >
                    <circle
                      cx={crumb.cx}
                      cy={crumb.cy}
                      r={crumb.r}
                      fill="var(--soil-crumb)"
                      opacity="0.92"
                    />
                  </g>
                );
              })}
              {looseLeaves.map((leaf, i) => {
                const t = getLooseLeafTransform(leaf, i, deskHits);
                return (
                  <g
                    key={`leaf-${i}`}
                    className="desk-item-drift"
                    style={{
                      transform: `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) rotate(${t.rotate.toFixed(1)}deg) scale(${t.scale ?? leaf.scale})`,
                      transformOrigin: '0px 0px',
                    }}
                  >
                    <ellipse
                      cx="0"
                      cy="0"
                      rx="6"
                      ry="10"
                      fill="var(--plant-leaf-1)"
                      stroke="var(--obj-stroke)"
                      strokeWidth="1"
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Mini Potted Desk Succulent */}
          <g className="desk-item-drift" style={driftStyle(desk.items.succulent, '399px 341px')}>
            <g key={impactSeq} className={impactSeq > 0 ? 'item-hop-hit' : ''} style={hopStyle(5, 4.5, hopAmp)}>
              <g transform="translate(362, 304)">
                <circle cx="40" cy="40" r="32" fill="rgba(0,0,0,0.24)" />
                <circle
                  cx="37"
                  cy="37"
                  r="31"
                  fill="var(--plant-pot)"
                  stroke="var(--obj-stroke)"
                  strokeWidth="1.6"
                />
                <circle cx="37" cy="37" r="24" fill="var(--desk-wood-grain)" />
                <g fill="var(--plant-leaf-2)" stroke="var(--obj-stroke)" strokeWidth="1">
                  <ellipse cx="37" cy="18" rx="7" ry="12" />
                  <ellipse cx="37" cy="56" rx="7" ry="12" />
                  <ellipse cx="18" cy="37" rx="12" ry="7" />
                  <ellipse cx="56" cy="37" rx="12" ry="7" />
                </g>
                <g fill="var(--plant-leaf-1)" stroke="var(--obj-stroke)" strokeWidth="1">
                  <ellipse cx="24" cy="24" rx="7" ry="11" transform="rotate(-45 24 24)" />
                  <ellipse cx="50" cy="24" rx="7" ry="11" transform="rotate(45 50 24)" />
                  <ellipse cx="24" cy="50" rx="7" ry="11" transform="rotate(45 24 50)" />
                  <ellipse cx="50" cy="50" rx="7" ry="11" transform="rotate(-45 50 50)" />
                  <circle cx="37" cy="37" r="6" />
                </g>
                {/* Cracked terracotta rim (hit 7+) & broken pot chip on shatter */}
                {desk.potCracked && (
                  <g stroke="var(--crack-void)" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M12 20 L19 25 L16 32" />
                    <path d="M62 50 L54 46 L56 39" />
                  </g>
                )}
                {desk.isShattered && (
                  <polygon
                    points="-6,52 6,46 10,60 -2,64"
                    fill="var(--plant-pot)"
                    stroke="var(--obj-stroke)"
                    strokeWidth="1.1"
                  />
                )}
              </g>
            </g>
          </g>

          {/* LAYER 5: Transient Per-Click Shockwave Ring & Flying Debris Particles */}
          {impactSeq > 0 && (
            <g key={`fx-${impactSeq}`}>
              {/* Radial shockwave ring expanding from the button */}
              <circle
                cx={IMPACT_CENTER[0]}
                cy={IMPACT_CENTER[1]}
                r="66"
                stroke={deskHits >= SHATTER_HITS ? 'var(--accent)' : 'rgba(255, 255, 255, 0.55)'}
                className="shockwave-pulse"
              />
              {deskHits === SHATTER_HITS && (
                <circle
                  cx={IMPACT_CENTER[0]}
                  cy={IMPACT_CENTER[1]}
                  r="82"
                  stroke="var(--wood-splinter)"
                  className="shockwave-pulse"
                />
              )}

              {/* Burst particles: coffee droplets, wood splinters, dust puffs, ceramic shards, sparks */}
              {particles.map((p) => {
                const pStyle = {
                  '--px': `${p.dx}px`,
                  '--py': `${p.dy}px`,
                  '--prot': `${p.rot}deg`,
                  '--pdelay': `${p.delayMs}ms`,
                } as CSSProperties;

                if (p.kind === 'coffee') {
                  return (
                    <circle
                      key={p.id}
                      cx={p.x}
                      cy={p.y}
                      r={p.size}
                      fill="var(--coffee-spill)"
                      className="impact-particle"
                      style={pStyle}
                    />
                  );
                }

                if (p.kind === 'splinter') {
                  return (
                    <polygon
                      key={p.id}
                      points={`${p.x},${p.y} ${p.x + p.size * 1.9},${p.y - p.size * 0.45} ${p.x + p.size * 1.4},${p.y + p.size * 0.55}`}
                      fill="var(--wood-splinter)"
                      stroke="var(--crack-void)"
                      strokeWidth="0.7"
                      className="impact-particle"
                      style={pStyle}
                    />
                  );
                }

                if (p.kind === 'ceramic') {
                  return (
                    <polygon
                      key={p.id}
                      points={`${p.x},${p.y} ${p.x + p.size},${p.y - p.size * 0.6} ${p.x + p.size * 0.8},${p.y + p.size * 0.7}`}
                      fill="var(--mug-body)"
                      stroke="var(--obj-stroke)"
                      strokeWidth="0.8"
                      className="impact-particle"
                      style={pStyle}
                    />
                  );
                }

                if (p.kind === 'spark') {
                  return (
                    <rect
                      key={p.id}
                      x={p.x}
                      y={p.y}
                      width={p.size * 1.5}
                      height={Math.max(1.8, p.size * 0.45)}
                      rx="1"
                      fill="#fde047"
                      className="impact-particle"
                      style={pStyle}
                    />
                  );
                }

                return (
                  <circle
                    key={p.id}
                    cx={p.x}
                    cy={p.y}
                    r={p.size * 0.85}
                    fill="var(--wood-splinter)"
                    opacity="0.65"
                    className="impact-particle"
                    style={pStyle}
                  />
                );
              })}
            </g>
          )}
        </svg>

        {/* Armed Red LED Spill onto Desk */}
        <div
          id="desk-armed-glow"
          aria-hidden="true"
          className={`desk-armed-glow pointer-events-none absolute inset-0 z-10 ${
            coverOpen ? 'is-armed' : ''
          }`}
        />

        {/* Brief Impact Flash on the Exact Shatter Hit */}
        {deskHits === SHATTER_HITS && impactSeq > 0 && (
          <div
            key={`flash-${impactSeq}`}
            aria-hidden="true"
            className="shatter-flash-anim pointer-events-none absolute inset-0 z-30"
            style={{
              background:
                'radial-gradient(circle at 50% 60%, rgba(255, 255, 255, 0.8) 0%, rgba(255, 59, 31, 0.38) 48%, transparent 78%)',
            }}
          />
        )}

        {/* Button C Physical Desk Unit */}
        <div
          className="absolute z-20 left-1/2 -translate-x-1/2 flex flex-col items-center"
          style={{ top: '39.2%' }}
        >
          <div
            className="desk-item-drift flex flex-col items-center"
            style={{
              transform: `translate(${Math.round(desk.items.buttonHousing.x)}px, ${Math.round(desk.items.buttonHousing.y)}px) rotate(${desk.items.buttonHousing.rotate.toFixed(1)}deg)`,
            }}
          >
            <div ref={shakeRef} id="hw-shake-box" className="flex flex-col items-center">
            <div
              id="desk-button-housing"
              data-wear-hits={deskHits}
              className={`desk-button-housing desk-button-housing-pad cover-perspective relative rounded-[26px] ${
                coverOpen ? 'is-armed' : ''
              }`}
            >
              {/* Progressive outer graphite housing grime, coffee flecks, metallic dings & cracks (> 10x) */}
              {buttonWear.wearLevel > 0 && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[26px] overflow-hidden"
                >
                  <svg
                    viewBox="0 0 160 160"
                    preserveAspectRatio="none"
                    className="w-full h-full"
                    fill="none"
                  >
                    <defs>
                      <radialGradient id="housing-scorch" cx="50%" cy="50%" r="55%">
                        <stop offset="56%" stopColor="rgba(0,0,0,0)" />
                        <stop
                          offset="82%"
                          stopColor={`rgba(14, 6, 4, ${buttonWear.housingDirtOpacity.toFixed(2)})`}
                        />
                        <stop offset="100%" stopColor="rgba(0,0,0,0)" />
                      </radialGradient>
                    </defs>
                    <rect x="0" y="0" width="160" height="160" fill="url(#housing-scorch)" />
                    {housingScars.map((scar) => {
                      if (scar.kind === 'coffee') {
                        return (
                          <circle
                            key={scar.id}
                            cx={scar.cx}
                            cy={scar.cy}
                            r={scar.r}
                            fill="var(--coffee-spill)"
                            opacity="0.68"
                          />
                        );
                      }
                      if (scar.kind === 'ding') {
                        return (
                          <path
                            key={scar.id}
                            d={scar.d}
                            stroke="rgba(220, 228, 232, 0.24)"
                            strokeWidth={scar.width ?? 1.0}
                            strokeLinecap="round"
                          />
                        );
                      }
                      return (
                        <g key={scar.id} strokeLinecap="round" strokeLinejoin="round">
                          <path
                            d={scar.d}
                            stroke="rgba(210, 220, 224, 0.16)"
                            strokeWidth={(scar.width ?? 1.25) + 0.7}
                          />
                          <path
                            d={scar.d}
                            stroke="rgba(6, 8, 10, 0.78)"
                            strokeWidth={scar.width ?? 1.25}
                          />
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}

              <div
                id="button-socket"
                className="button-socket-c relative flex items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--hw-socket)',
                  boxShadow:
                    'inset 0 6px 18px rgba(0,0,0,0.92), 0 1px 0 rgba(255,255,255,0.08)',
                }}
              >
                {/* Ambient overheating smoke wisps (65x+ until button goes OOO or desk resets) */}
                {isOverheated && (
                  <svg
                    id="button-overheat-smoke"
                    aria-hidden="true"
                    viewBox="0 0 120 120"
                    className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 w-[115%] h-[115%] z-30 overflow-visible"
                    style={{ opacity: smokeIntensity }}
                    fill="none"
                  >
                    <path
                      d="M44 76 C36 60 52 46 42 28 C37 19 44 10 49 4"
                      stroke="rgba(216, 224, 228, 0.42)"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      className="smoke-wisp-1"
                    />
                    <path
                      d="M62 72 C70 54 55 40 66 22 C71 14 64 5 59 -2"
                      stroke="rgba(232, 238, 240, 0.36)"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      className="smoke-wisp-2"
                    />
                    <path
                      d="M78 78 C84 62 70 50 79 34 C83 25 77 16 74 10"
                      stroke="rgba(202, 212, 218, 0.32)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      className="smoke-wisp-3"
                    />
                  </svg>
                )}

                <button
                  id="quit-btn"
                  type="button"
                  data-button-ooo={buttonOoo && !buttonResigned ? 'true' : 'false'}
                  data-button-resigned={buttonResigned ? 'true' : 'false'}
                  onClick={coverOpen ? onPressQuit : onOpenCover}
                  style={buttonBroken || buttonOoo || buttonResigned ? undefined : buttonWearVars}
                  className={`${
                    buttonResigned
                      ? 'abort-button-resigned'
                      : buttonOoo
                        ? 'abort-button-ooo'
                        : buttonBroken
                          ? `abort-button-broken ${isOverheated ? 'is-overheated' : ''}`
                          : `abort-button-c border-2 border-red-950/75 ${coverOpen ? 'is-armed' : ''}`
                  } abort-button-c-size relative flex flex-col items-center justify-center text-white cursor-pointer`}
                  aria-label={
                    coverOpen
                      ? buttonResigned
                        ? t.desk.buttonResignedAria
                        : buttonOoo
                          ? t.desk.buttonOooAria(oooYear)
                          : buttonBroken
                            ? t.desk.buttonBrokenAria
                            : t.desk.buttonArmedAria
                      : t.desk.buttonClosedAria
                  }
                >
                  {buttonResigned ? (
                    <>
                      {/* Empty hollow socket after the button resigned at 300x */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 120 120"
                        className="pointer-events-none absolute inset-0 w-full h-full"
                        fill="none"
                      >
                        <circle
                          cx="60"
                          cy="60"
                          r="48"
                          stroke="rgba(163, 178, 175, 0.16)"
                          strokeWidth="1.5"
                          strokeDasharray="4 5"
                        />
                        <circle
                          cx="60"
                          cy="60"
                          r="26"
                          fill="#050708"
                          stroke="rgba(255, 255, 255, 0.08)"
                          strokeWidth="1.2"
                        />
                        {/* Two tiny empty mounting screw holes */}
                        <circle cx="30" cy="60" r="3" fill="#040607" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                        <circle cx="90" cy="60" r="3" fill="#040607" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                      </svg>
                      {/* Crooked yellow sticky note left inside the empty socket */}
                      <span
                        key={impactSeq}
                        className={`${impactSeq > 0 ? 'button-cap-slam' : ''} relative z-10 inline-flex items-center justify-center`}
                      >
                        <span
                          className="button-resigned-note inline-flex items-center justify-center px-2.5 py-2 rounded-[3px] shadow-lg"
                          style={{
                            backgroundColor: 'var(--sticky-bg)',
                            color: 'var(--sticky-ink)',
                            transform: 'rotate(-7deg)',
                            boxShadow:
                              '0 6px 12px rgba(0, 0, 0, 0.55), inset 0 -3px 0 rgba(0, 0, 0, 0.1)',
                          }}
                        >
                          <span className="font-ed-mono text-[11px] sm:text-xs font-black tracking-[0.08em] leading-none whitespace-nowrap">
                            {t.desk.resignedNoteLabel}
                          </span>
                        </span>
                      </span>
                    </>
                  ) : buttonOoo ? (
                    <span
                      key={impactSeq}
                      className={`button-ooo-face ${impactSeq > 0 ? 'button-cap-slam' : ''} relative z-10 flex flex-col items-center justify-center w-full h-full rounded-full overflow-hidden px-2`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-2 h-2 rounded-full mb-1"
                        style={{
                          backgroundColor: 'var(--stamp)',
                          boxShadow: '0 0 8px var(--stamp)',
                        }}
                      />
                      <span className="font-ed-mono text-lg sm:text-xl font-black tracking-[0.16em] leading-none text-[#e7f3f0]">
                        OOO
                      </span>
                      <span
                        className="font-ed-mono text-[9px] sm:text-[10px] font-bold tracking-[0.08em] uppercase mt-1 px-1.5 py-0.5 rounded border"
                        style={{
                          color: 'var(--stamp)',
                          borderColor: 'rgba(76, 192, 175, 0.38)',
                          backgroundColor: 'rgba(76, 192, 175, 0.12)',
                        }}
                      >
                        {t.desk.oooBackLabel(oooYear)}
                      </span>
                    </span>
                  ) : buttonBroken ? (
                    <>
                      {/* Broken cavity: jagged snapped red cap remnants + coiled ejector spring */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 120 120"
                        className="pointer-events-none absolute inset-0 w-full h-full"
                        fill="none"
                      >
                        <circle
                          cx="60"
                          cy="60"
                          r="54"
                          stroke="rgba(255, 59, 31, 0.32)"
                          strokeWidth="1.5"
                          strokeDasharray="6 4"
                        />
                        {/* Snapped jagged acrylic rim shards still clinging to bezel */}
                        <path
                          d="M12 36 L22 44 L17 55 L8 50 A54 54 0 0 1 12 36 Z"
                          fill="#b91c0c"
                          opacity="0.88"
                        />
                        <path
                          d="M84 12 L79 23 L93 29 L102 22 A54 54 0 0 0 84 12 Z"
                          fill="#d92b14"
                          opacity="0.85"
                        />
                        <path
                          d="M107 78 L94 74 L89 88 L98 96 A54 54 0 0 0 107 78 Z"
                          fill="#9f1609"
                          opacity="0.9"
                        />
                        <path
                          d="M28 104 L36 92 L48 97 L46 109 A54 54 0 0 1 28 104 Z"
                          fill="#c8230c"
                          opacity="0.82"
                        />
                        {/* Exposed metallic ejector spring coils */}
                        <ellipse
                          cx="60"
                          cy="64"
                          rx="34"
                          ry="30"
                          stroke="#8a7248"
                          strokeWidth="2.4"
                          opacity="0.58"
                        />
                        <ellipse
                          cx="60"
                          cy="60"
                          rx="29"
                          ry="25"
                          stroke="#c8a768"
                          strokeWidth="2.2"
                          opacity="0.72"
                        />
                        <ellipse
                          cx="60"
                          cy="57"
                          rx="23"
                          ry="20"
                          stroke="#e6ca8a"
                          strokeWidth="1.8"
                          opacity="0.78"
                        />
                      </svg>
                      {/* Exposed inner emergency plunger switch */}
                      <span
                        key={impactSeq}
                        className={`button-inner-plunger ${impactSeq > 0 ? 'button-cap-slam' : ''} ${
                          buttonWear.ledFlickering ? 'button-led-flicker' : ''
                        } relative z-10 flex flex-col items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden`}
                      >
                        <span className="font-ed-mono text-xs sm:text-sm font-black tracking-[0.12em] drop-shadow">
                          QUIT
                        </span>
                        <span className="font-ed-mono text-[9px] tracking-widest opacity-85">
                          RAW
                        </span>
                        {impactSeq > 0 && (
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 120 120"
                            className="pointer-events-none absolute inset-0 w-full h-full"
                            fill="none"
                          >
                            <circle
                              cx={buttonWear.strikeX}
                              cy={buttonWear.strikeY}
                              r="20"
                              stroke="rgba(255, 240, 210, 0.85)"
                              className="button-strike-ring"
                            />
                          </svg>
                        )}
                      </span>
                    </>
                  ) : (
                    <>
                      {/* Clipped dome wear: filtered red gradient + dulling gloss, thumb scorch, scuffs, crazing, glowing cracks & rim chips */}
                      <div
                        aria-hidden="true"
                        className="abort-button-dome-bg pointer-events-none absolute inset-0 rounded-full overflow-hidden"
                      >
                        {/* Factory specular gloss (progressively scratched & dulled away) */}
                        <div
                          className="absolute inset-0 rounded-full transition-opacity duration-200"
                          style={{
                            opacity: buttonWear.glossOpacity,
                            background:
                              'radial-gradient(ellipse 68% 42% at 38% 24%, rgba(255,255,255,0.42) 0%, rgba(255,255,255,0.08) 58%, transparent 82%)',
                          }}
                        />

                        {/* Subtle matte thumb patina building after 10x (keeps red bright) */}
                        {buttonWear.scorchOpacity > 0 && (
                          <div
                            className="absolute inset-0 rounded-full transition-opacity duration-200"
                            style={{
                              opacity: buttonWear.scorchOpacity,
                              background:
                                'radial-gradient(circle at 50% 52%, rgba(92, 12, 4, 0.42) 0%, rgba(120, 18, 6, 0.16) 46%, transparent 72%)',
                            }}
                          />
                        )}

                        {(buttonWear.wearLevel > 0 || impactSeq > 0) && (
                          <svg
                            id="button-wear-svg"
                            viewBox="0 0 120 120"
                            className="absolute inset-0 w-full h-full"
                            fill="none"
                          >
                            {/* Fine thumb scuffs & micro-scratches */}
                            {buttonScuffs.map((scuff) =>
                              scuff.kind === 'smudge' ? (
                                <circle
                                  key={scuff.id}
                                  cx={scuff.x1}
                                  cy={scuff.y1}
                                  r={scuff.width}
                                  fill="rgba(255, 224, 210, 0.05)"
                                  stroke="rgba(110, 14, 6, 0.12)"
                                  strokeWidth="0.9"
                                />
                              ) : (
                                <line
                                  key={scuff.id}
                                  x1={scuff.x1}
                                  y1={scuff.y1}
                                  x2={scuff.x2}
                                  y2={scuff.y2}
                                  stroke="rgba(255, 224, 212, 0.34)"
                                  strokeWidth={scuff.width}
                                  strokeLinecap="round"
                                />
                              ),
                            )}

                            {/* Subtle internal warm glow leaking through deep fissures */}
                            {buttonWear.crackGlowOpacity > 0 && (
                              <g style={{ opacity: buttonWear.crackGlowOpacity }}>
                                <g
                                  className={buttonWear.ledFlickering ? 'button-led-flicker' : undefined}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  {buttonCracks
                                    .filter((c) => c.glows)
                                    .map((crack) => (
                                      <path
                                        key={`glow-${crack.id}`}
                                        d={crack.d}
                                        stroke="#ff9640"
                                        strokeWidth={crack.width + 1.5}
                                        opacity="0.45"
                                      />
                                    ))}
                                </g>
                              </g>
                            )}

                            {/* Fine plastic crazing highlight + hairline fracture core */}
                            {buttonCracks.map((crack) => (
                              <g key={crack.id} strokeLinecap="round" strokeLinejoin="round">
                                <path
                                  d={crack.d}
                                  stroke="rgba(255, 210, 198, 0.38)"
                                  strokeWidth={crack.width + 0.55}
                                />
                                <path
                                  d={crack.d}
                                  stroke="rgba(58, 8, 4, 0.85)"
                                  strokeWidth={crack.width}
                                />
                              </g>
                            ))}

                            {/* Slim chipped bites flush against the outer dome rim */}
                            {buttonRimChips.map((chip) => (
                              <polygon
                                key={chip.id}
                                points={chip.points}
                                fill="#5c0b04"
                                stroke="rgba(255, 160, 140, 0.36)"
                                strokeWidth="0.65"
                                strokeLinejoin="round"
                              />
                            ))}

                            {/* Per-click slap imprint & expanding ring right at strike point */}
                            {impactSeq > 0 && (
                              <g key={`strike-${impactSeq}`}>
                                <circle
                                  cx={buttonWear.strikeX}
                                  cy={buttonWear.strikeY}
                                  r="17"
                                  fill="rgba(255, 238, 214, 0.34)"
                                  className="button-strike-flash"
                                />
                                <circle
                                  cx={buttonWear.strikeX}
                                  cy={buttonWear.strikeY}
                                  r="20"
                                  stroke="rgba(255, 245, 224, 0.85)"
                                  className="button-strike-ring"
                                />
                              </g>
                            )}
                          </svg>
                        )}
                      </div>

                      {/* Distressed QUIT / EJECT silkscreen with punch recoil & paint chips moving together */}
                      <span
                        key={impactSeq}
                        className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-full overflow-hidden ${
                          impactSeq > 0 ? 'button-cap-slam' : ''
                        }`}
                      >
                        <span
                          className="relative w-full h-full flex flex-col items-center justify-center transition-transform duration-150"
                          style={{
                            transform: `translate(${Math.round(buttonWear.labelShiftX)}px, ${Math.round(buttonWear.labelShiftY)}px) rotate(${buttonWear.labelTiltDeg}deg)`,
                          }}
                        >
                          <span
                            className="flex flex-col items-center justify-center"
                            style={{ opacity: buttonWear.labelOpacity }}
                          >
                            <span className="font-ed-mono text-xl sm:text-2xl font-black tracking-[0.14em] [text-shadow:0_1px_2px_rgba(0,0,0,0.28)]">
                              QUIT
                            </span>
                            <span className="font-ed-mono text-xs tracking-wider opacity-85 mt-0.5">
                              EJECT
                            </span>
                          </span>

                          {buttonLabelChips.length > 0 && (
                            <svg
                              aria-hidden="true"
                              viewBox="0 0 120 120"
                              className="pointer-events-none absolute inset-0 w-full h-full"
                              fill="none"
                            >
                              {buttonLabelChips.map((chip) => (
                                <rect
                                  key={chip.id}
                                  x={chip.x}
                                  y={chip.y}
                                  width={chip.w}
                                  height={chip.h}
                                  rx="0.8"
                                  fill="rgba(218, 38, 18, 0.85)"
                                  transform={`rotate(${chip.rotate} ${chip.x + chip.w / 2} ${chip.y + chip.h / 2})`}
                                />
                              ))}
                            </svg>
                          )}
                        </span>
                      </span>
                    </>
                  )}
                </button>

                {/* 40x Cap Break-Apart Flying Shards + Ejection Flash */}
                {buttonBurstSeq > 0 && (
                  <div
                    key={`btn-burst-${buttonBurstSeq}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center overflow-visible"
                  >
                    <div className="socket-eject-flash absolute w-28 h-28 sm:w-36 sm:h-36 rounded-full" />
                    {BUTTON_CAP_SHARDS.map((shard) => {
                      const shardStyle = {
                        clipPath: shard.clipPath,
                        '--shard-dx': `${shard.dx}px`,
                        '--shard-dy': `${shard.dy}px`,
                        '--shard-rot': `${shard.rotate}deg`,
                        '--shard-delay': `${shard.delayMs}ms`,
                      } as CSSProperties;

                      return (
                        <div
                          key={shard.id}
                          className="button-shard-fly abort-button-c abort-button-c-size absolute flex flex-col items-center justify-center text-white border-2 border-red-950/80"
                          style={shardStyle}
                        >
                          <span className="font-ed-mono text-xl sm:text-2xl font-black tracking-[0.14em] drop-shadow">
                            QUIT
                          </span>
                          <span className="font-ed-mono text-xs tracking-wider opacity-85 mt-0.5">
                            EJECT
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Metallic Hinge Bar */}
                <div
                  aria-hidden="true"
                  className="absolute -top-2 left-1/2 -translate-x-1/2 w-16 sm:w-20 h-2.5 rounded-sm z-30 border"
                  style={{
                    background: 'linear-gradient(180deg, #5a6170, #23272f)',
                    borderColor: '#111',
                  }}
                />

                {/* Frosted Crystal 3D Flip-Up Acrylic Safety Guard */}
                <button
                  id="acrylic-cover"
                  type="button"
                  onClick={onOpenCover}
                  tabIndex={coverOpen ? -1 : 0}
                  aria-hidden={coverOpen}
                  className={`acrylic-cover-c absolute -inset-1.5 z-20 flex flex-col items-center justify-between p-2.5 sm:p-3 cursor-pointer ${
                    coverOpen ? 'is-open' : ''
                  }`}
                  aria-label={t.desk.guardLiftAria}
                >
                  {/* Progressive scuffs & hairline cracks on acrylic cover (starts > 10x) */}
                  {deskHits > 10 && (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 120 120"
                      className="pointer-events-none absolute inset-0 w-full h-full opacity-70"
                      fill="none"
                    >
                      <path
                        d="M28 32 L44 46"
                        stroke="rgba(255,255,255,0.34)"
                        strokeWidth="1"
                        strokeLinecap="round"
                      />
                      {deskHits >= 18 && (
                        <path
                          d="M88 26 L72 42 M82 78 L96 90"
                          stroke="rgba(255,255,255,0.38)"
                          strokeWidth="1.1"
                          strokeLinecap="round"
                        />
                      )}
                      {deskHits >= 30 && (
                        <path
                          d="M18 102 L46 78 L58 60 L82 44 M58 60 L74 72"
                          stroke="rgba(255,255,255,0.65)"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                        />
                      )}
                    </svg>
                  )}
                  <span className="font-ed-mono text-xs tracking-[0.12em] uppercase px-1.5 py-0.5 rounded bg-black/50 text-white/90 border border-white/20">
                    {t.desk.guardTop}
                  </span>
                  <span className="font-ed-mono text-xs font-bold tracking-[0.10em] uppercase px-2 py-0.5 rounded bg-black/65 text-white border border-white/25 shadow">
                    {t.desk.guardLift}
                  </span>
                </button>
              </div>
            </div>
          </div>
          </div>
        </div>

      </div>

      {/* Unified Docked Desk Status & Impact Callout Card (below stage: zero button overlap, zero thumb shift) */}
      <div
        id="desk-status-bar"
        data-smash-mode={smashMode ? 'true' : 'false'}
        className="relative overflow-hidden mt-2.5 px-3 py-2 rounded-xl border font-ed-mono text-xs shadow-sm transition-colors"
        style={{
          backgroundColor: 'var(--desk-pill-bg)',
          borderColor: desk.isShattered || smashActive ? 'var(--accent)' : 'var(--rule)',
        }}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
          <div className="inline-flex items-center gap-2 min-w-0">
            <span
              id="arm-led"
              className={`w-2 h-2 rounded-full shrink-0 transition-all ${desk.isShattered || smashActive ? 'dot-pulse' : ''}`}
              style={{
                backgroundColor:
                  coverOpen || desk.isShattered || smashActive ? 'var(--accent)' : 'var(--ink3)',
                boxShadow:
                  coverOpen || desk.isShattered || smashActive ? '0 0 8px var(--accent)' : 'none',
              }}
            />
            <span
              id="arm-label"
              className="font-medium leading-snug"
              style={{
                color:
                  coverOpen || desk.isShattered || smashActive ? 'var(--accent)' : 'var(--ink2)',
              }}
            >
              {armStatusText}
            </span>
          </div>

          {showSmashStats ? (
            <SmashStatsInline
              localImpacts={localImpacts}
              targetHits={smashTargetHits}
              startAtMs={smashStartAtMs}
              finishedElapsedMs={smashCompleted ? smashFinishedElapsedMs : null}
            />
          ) : (
            localImpacts > 0 && (
              <span
                id="local-impacts"
                className="px-1.5 py-0.5 rounded text-xs font-bold tabular-nums shrink-0"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                {`${String(localImpacts).padStart(2, '0')}×`}
              </span>
            )
          )}

          {(desk.isShattered || coverOpen) && (
            <div className="flex items-center gap-1.5 ml-auto shrink-0">
              {desk.isShattered && (
                <button
                  id="reset-desk-btn"
                  type="button"
                  onClick={onResetDesk}
                  className="px-2.5 py-1 rounded-md border cursor-pointer font-semibold transition hover:opacity-100 active:scale-95"
                  style={{
                    color: 'var(--stamp)',
                    backgroundColor: 'var(--stamp-soft)',
                    borderColor: 'var(--rule)',
                  }}
                >
                  {t.desk.newDeskBtn}
                </button>
              )}

              {coverOpen && (
                <button
                  id="close-cover-btn"
                  type="button"
                  onClick={onCloseCover}
                  className="px-2.5 py-1 rounded-md border cursor-pointer transition opacity-90 hover:opacity-100 active:scale-95"
                  style={{
                    color: 'var(--ink2)',
                    backgroundColor: 'var(--card2)',
                    borderColor: 'var(--rule)',
                  }}
                >
                  {t.desk.reLatchBtn}
                </button>
              )}
            </div>
          )}
        </div>

        <RepeatCallout callout={repeatCallout} />

        {smashActive && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px]"
            style={{ backgroundColor: 'var(--accent-soft)' }}
          >
            <div
              id="smash-progress-fill"
              className="h-full transition-[width] duration-100 ease-out"
              style={{
                width: `${smashProgressPct}%`,
                backgroundColor: 'var(--accent)',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
