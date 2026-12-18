import { useEffect, useRef } from 'react';

interface OverheadDeskStageProps {
  coverOpen: boolean;
  fired: boolean;
  localImpacts: number;
  impactSeq: number;
  onOpenCover: () => void;
  onCloseCover: () => void;
  onPressQuit: () => void;
}

export function OverheadDeskStage({
  coverOpen,
  fired,
  localImpacts,
  impactSeq,
  onOpenCover,
  onCloseCover,
  onPressQuit,
}: OverheadDeskStageProps) {
  const shakeRef = useRef<HTMLDivElement>(null);
  const deskSvgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (impactSeq === 0) return;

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

  const armStatusText = coverOpen
    ? fired
      ? 'ARMED · SIGNAL SENT'
      : 'ARMED · READY TO EJECT'
    : 'SAFE · LIFT GUARD';

  return (
    <div id="block-hardware" className="hero-block-hardware relative min-w-0 w-full">
      <div
        id="button-desk-stage"
        className="relative w-full overflow-hidden rounded-2xl border"
        style={{
          aspectRatio: '460 / 420',
          borderColor: 'var(--rule)',
          boxShadow: 'var(--shadow)',
          backgroundColor: 'var(--desk-wood)',
        }}
      >
        {/* Locked Scene 1: Next to Keyboard (Overhead Office Desk) */}
        <svg
          ref={deskSvgRef}
          aria-hidden="true"
          className="desk-jostle-target pointer-events-none absolute inset-0 w-full h-full"
          viewBox="0 0 460 420"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          {/* Wood Desk Surface & Grain */}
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

          {/* Monitor Base Foot & Screen Glow */}
          <g>
            <ellipse cx="220" cy="14" rx="140" ry="26" fill="var(--screen-glow)" />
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
            <g transform="translate(296, 4) rotate(5)">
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

          {/* Braided USB Cord into Button C */}
          <g>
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

          {/* Full Mechanical Office Keyboard */}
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
          </g>

          {/* Ergonomic Wireless Mouse */}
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

          {/* Steaming Ceramic Coffee Mug on Cork Coaster */}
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
            <path
              d="M74 35 C90 35, 90 55, 74 55"
              stroke="var(--mug-shade)"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M74 35 C86 35, 86 55, 74 55"
              stroke="var(--coaster)"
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
            <circle cx="45" cy="45" r="24" fill="var(--coffee)" />
            <path
              d="M31 35 A16 16 0 0 1 55 30"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="2"
              strokeLinecap="round"
            />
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

          {/* Yellow Sticky Note + Ballpoint Pen */}
          <g transform="translate(24, 286)">
            <g transform="rotate(-6)">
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
            </g>
            <g transform="translate(86, 2) rotate(12)">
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

          {/* Spiral Office Notepad */}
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

          {/* Mini Potted Desk Succulent */}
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
          </g>

          {/* Front Beveled Wood Edge */}
          <rect x="0" y="400" width="460" height="4" fill="var(--desk-front-hi)" />
          <rect x="0" y="404" width="460" height="16" fill="var(--desk-front)" />
        </svg>

        {/* Armed Red LED Spill onto Desk */}
        <div
          id="desk-armed-glow"
          aria-hidden="true"
          className={`desk-armed-glow pointer-events-none absolute inset-0 z-10 ${
            coverOpen ? 'is-armed' : ''
          }`}
        />

        {/* Button C Physical Desk Unit */}
        <div
          className="absolute z-20 left-1/2 -translate-x-1/2 flex flex-col items-center"
          style={{ top: '39.2%' }}
        >
          <div ref={shakeRef} id="hw-shake-box" className="flex flex-col items-center">
            <div
              id="desk-button-housing"
              className={`desk-button-housing cover-perspective relative p-3 sm:p-3.5 rounded-[26px] ${
                coverOpen ? 'is-armed' : ''
              }`}
            >
              <div
                id="button-socket"
                className="button-socket-c relative flex items-center justify-center rounded-full"
                style={{
                  backgroundColor: 'var(--hw-socket)',
                  boxShadow:
                    'inset 0 6px 18px rgba(0,0,0,0.92), 0 1px 0 rgba(255,255,255,0.08)',
                }}
              >
                <button
                  id="quit-btn"
                  type="button"
                  onClick={coverOpen ? onPressQuit : onOpenCover}
                  className={`abort-button-c abort-button-c-size flex flex-col items-center justify-center text-white cursor-pointer border-2 border-red-950/75 ${
                    coverOpen ? 'is-armed' : ''
                  }`}
                  aria-label={
                    coverOpen
                      ? 'Slam the quit button to send an anonymous signal and draft a resignation letter'
                      : 'Safety guard is closed — activate to lift guard'
                  }
                >
                  <span className="font-ed-mono text-xl sm:text-2xl font-black tracking-[0.14em] drop-shadow">
                    QUIT
                  </span>
                  <span className="font-ed-mono text-xs tracking-wider opacity-85 mt-0.5">
                    EJECT
                  </span>
                </button>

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
                  aria-label="Lift acrylic safety cover to arm the quit button"
                >
                  <span className="font-ed-mono text-xs tracking-[0.12em] uppercase px-1.5 py-0.5 rounded bg-black/50 text-white/90 border border-white/20">
                    GUARD
                  </span>
                  <span className="font-ed-mono text-xs font-bold tracking-[0.10em] uppercase px-2 py-0.5 rounded bg-black/65 text-white border border-white/25 shadow">
                    ▲ LIFT
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Floating Desk Status Pill */}
        <div className="absolute z-20 inset-x-3 bottom-5 flex items-center justify-center pointer-events-none">
          <div
            className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1 rounded-full border font-ed-mono text-xs shadow-md backdrop-blur-sm"
            style={{
              backgroundColor: 'var(--desk-pill-bg)',
              borderColor: 'var(--rule)',
            }}
          >
            <span
              id="arm-led"
              className="w-2 h-2 rounded-full shrink-0 transition-all"
              style={{
                backgroundColor: coverOpen ? 'var(--accent)' : 'var(--ink3)',
                boxShadow: coverOpen ? '0 0 8px var(--accent)' : 'none',
              }}
            />
            <span
              id="arm-label"
              className="font-medium"
              style={{ color: coverOpen ? 'var(--accent)' : 'var(--ink2)' }}
            >
              {armStatusText}
            </span>

            {localImpacts > 0 && (
              <span
                id="local-impacts"
                className="px-1.5 py-0.5 rounded text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                {String(localImpacts).padStart(2, '0')}×
              </span>
            )}

            {coverOpen && (
              <button
                id="close-cover-btn"
                type="button"
                onClick={onCloseCover}
                className="underline cursor-pointer opacity-80 hover:opacity-100 pl-1.5 border-l"
                style={{ color: 'var(--ink3)', borderColor: 'var(--rule)' }}
              >
                Re-latch
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
