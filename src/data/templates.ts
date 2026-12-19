import { type Locale, getMessages, isChineseLocale } from '../i18n';
import { ZH_HK_TEMPLATES } from '../i18n/templates/zh-HK';
import { ZH_TW_TEMPLATES } from '../i18n/templates/zh-TW';
import type { CulpritId, SpiceLevel } from '../types/protocol';

export interface SpiceMeta {
  level: SpiceLevel;
  shortLabel: string;
  name: string;
  color: string;
}

const SPICE_COLORS: Record<SpiceLevel, string> = {
  1: '#38bdf8',
  2: '#67e8f9',
  3: '#f59e0b',
  4: '#ff3b30',
};

export function getSpiceMeta(locale: Locale = 'en'): Record<SpiceLevel, SpiceMeta> {
  const copy = getMessages(locale).spice;
  return {
    1: { level: 1, shortLabel: copy[1].shortLabel, name: copy[1].name, color: SPICE_COLORS[1] },
    2: { level: 2, shortLabel: copy[2].shortLabel, name: copy[2].name, color: SPICE_COLORS[2] },
    3: { level: 3, shortLabel: copy[3].shortLabel, name: copy[3].name, color: SPICE_COLORS[3] },
    4: { level: 4, shortLabel: copy[4].shortLabel, name: copy[4].name, color: SPICE_COLORS[4] },
  };
}

export const SPICE_META: Record<SpiceLevel, SpiceMeta> = getSpiceMeta('en');

export interface LetterTemplate {
  spice: SpiceLevel;
  culprit: CulpritId;
  subject: string;
  body: string;
  defaultReason: string;
}

export const TEMPLATES: readonly LetterTemplate[] = [
  // =========================================================================
  // 1. GENERAL (no tag selected)
  // =========================================================================
  {
    spice: 1,
    culprit: 'general',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'After careful consideration, I have decided it is time to take the next step in my career.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation from my position. {reasonClause}

I appreciate the opportunities I have had with the team and am committed to documenting my current work to ensure a smooth handoff over the next two weeks. My final day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'general',
    subject: 'Notice of Resignation',
    defaultReason: 'I am moving on to another role.',
    body: `{bossName},

I am resigning from my position. {reasonClause}

Please send offboarding instructions and equipment return details via email so I can wrap up cleanly. My final day will be {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'general',
    subject: 'Aligning on my personal bandwidth moving forward',
    defaultReason:
      'I am pivoting toward opportunities with a clearer return on investment for my sanity.',
    body: `Hi {bossName},

To ensure full visibility and stakeholder alignment, I am proactively sunsetting my tenure here. {reasonClause}

I will leave detailed notes in our shared drive so nothing slips through the cracks. Wishing the team continued synergy and endless momentum! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'general',
    subject: 'Per my last shred of sanity, I quit',
    defaultReason:
      'My soul left my body sometime around Q3 and I am finally going to look for it.',
    body: `{bossName},

Every notification on my laptop now triggers my fight-or-flight response, and I am officially choosing flight. {reasonClause}

I will be mentally checked out for the rest of my notice, which honestly shouldn't look much different from this past month. My last day is {lastDay}.

— {yourName}`,
  },

  // =========================================================================
  // 2. POINTLESS MEETING
  // =========================================================================
  {
    spice: 1,
    culprit: 'pointless-meeting',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I am moving toward a role that gives me more uninterrupted focus time for deep work.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

I will document my open projects and handoff notes asynchronously over the next two weeks so the transition stays smooth for everyone on the team. My final day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'pointless-meeting',
    subject: 'Notice of Resignation',
    defaultReason: 'This notice could have been an email, so I made it one.',
    body: `{bossName},

I am resigning from my role. {reasonClause}

Please send offboarding instructions asynchronously—this does not require a quick sync, a debrief, or a follow-up huddle. My last day is {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'pointless-meeting',
    subject: 'Aligning on my personal bandwidth moving forward',
    defaultReason:
      'I want to give the calendar back to folks who truly enjoy circling back on action items.',
    body: `Hi {bossName},

Following our latest alignment pre-meeting for next week's brainstorm sync, I have decided to sunset my tenure here. {reasonClause}

I have dropped my transition notes in a doc so we do not need a 45-minute walkthrough. Wishing the team continued synergy! My last day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'pointless-meeting',
    subject: 'Declined: Employment (Recurring)',
    defaultReason:
      'My calendar looks like a game of Tetris played by someone who hates productivity.',
    body: `{bossName},

If I sit through one more 45-minute Zoom where someone shares their screen just to read a bullet list out loud, I will ascend to another plane of existence. {reasonClause}

Please remove me from the pre-meeting for the alignment sync. My last day is {lastDay}.

— {yourName}`,
  },

  // =========================================================================
  // 3. MICROMANAGER
  // =========================================================================
  {
    spice: 1,
    culprit: 'micromanager',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I am stepping into a role with broader day-to-day autonomy and direct ownership.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

I have already organized my active deliverables, status trackers, and documentation so you have complete visibility during the transition. My final day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'micromanager',
    subject: 'Notice of Resignation',
    defaultReason: 'I prefer working somewhere my green Slack dot is not a performance metric.',
    body: `{bossName},

I am resigning from my role. {reasonClause}

You do not need to schedule a five-minute check-in to review my progress on leaving. Everything will be documented in the tracker by end of day Friday. My last day is {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'micromanager',
    subject: 'Quick status update: my employment',
    defaultReason:
      'I have realized I thrive best when I am trusted to draft an email without three rounds of font feedback.',
    body: `Hi {bossName},

Just popping in with a proactive hourly update before you have to ping "got a sec?"—I am officially resigning. {reasonClause}

I have color-coded my offboarding spreadsheet by minute so you can follow along in real time. Best of luck! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'micromanager',
    subject: 'Per my last breath at this company',
    defaultReason:
      'I am leaving because stepping away for four minutes to refill water should not trigger a welfare check.',
    body: `{bossName},

Congratulations—you no longer have to hover over my Google Docs cursor like a hawk watching a field mouse. {reasonClause}

Yes, I am sure. No, you cannot proofread this resignation letter before I hit send. My last day is {lastDay}.

— {yourName}`,
  },

  // =========================================================================
  // 4. MEANINGLESS WORK
  // =========================================================================
  {
    spice: 1,
    culprit: 'meaningless-work',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I am moving into a role where my day-to-day work has a more direct, tangible impact.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

Thank you for the opportunity to work with the team. Over the next two weeks, I will organize my active files and handoff notes so everything transitions smoothly. My final day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'meaningless-work',
    subject: 'Notice of Resignation',
    defaultReason: 'I would prefer to spend my working hours on projects that actually ship.',
    body: `{bossName},

I am resigning from my role. {reasonClause}

I will upload my remaining decks, trackers, and status summaries to the shared folder before I sign off. Please send offboarding instructions via email. My last day is {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'meaningless-work',
    subject: 'Deprecating my contribution to the slide-deck economy',
    defaultReason:
      'I have realized my true calling is not formatting quarterly roadmaps that get quietly shelved in Week 2.',
    body: `Hi {bossName},

After a rigorous audit of my output-to-impact ratio, I am sunsetting my tenure here. {reasonClause}

I have created a detailed tracker documenting the status of my status trackers so nothing loses visibility. Wishing the team endless momentum on the next initiative! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'meaningless-work',
    subject: 'Retiring from professional busywork',
    defaultReason:
      'I just spent six hours polishing a 40-slide deck that nobody is ever going to open.',
    body: `{bossName},

If I move one more colored rectangle across a roadmap just to make leadership feel like progress is happening, I am going to walk into the ocean. {reasonClause}

Feel free to archive all my spreadsheets into the void where every previous quarter's "top priority" went to die. My last day is {lastDay}.

— {yourName}`,
  },

  // =========================================================================
  // 5. "WE'RE A FAMILY"
  // =========================================================================
  {
    spice: 1,
    culprit: 'were-a-family',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I am moving into an environment with clearer role boundaries and structured career growth.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

I appreciate working alongside everyone here and will do my part over the next two weeks to ensure all accounts and projects transition smoothly. My final day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'were-a-family',
    subject: 'Notice of Resignation',
    defaultReason: 'I have enough relatives already and none of them put me on a PIP.',
    body: `{bossName},

I am resigning from my position. {reasonClause}

Please keep my departure simple and skip the mandatory farewell pizza. Send offboarding paperwork whenever HR is ready. My last day is {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'were-a-family',
    subject: 'Emancipating myself from the team family',
    defaultReason:
      'I am transitioning to an employer that expresses appreciation through payroll rather than lukewarm pepperoni.',
    body: `Hi {bossName},

Since we are "all family here," I wanted to share a personal update: I am officially moving out. {reasonClause}

Thank you for the branded water bottle and the inspiring town halls about grit. Please feel free to divide my workload among my remaining cousins! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'were-a-family',
    subject: 'Leaving home before dinner',
    defaultReason:
      'Real family does not ask for unpaid overtime while pretending a 9 PM Slack is "quality time."',
    body: `{bossName},

As the only member of this "family" still doing unpaid late shifts, I am packing my lunchbox and leaving home. {reasonClause}

You can keep custody of the shared drive, the emergency spreadsheets, and whatever "urgent" fire broke out at 7:45 PM. I get full custody of my evenings and my sleep schedule. My last day is {lastDay}.

— {yourName}`,
  },

  // =========================================================================
  // 6. NO RAISE
  // =========================================================================
  {
    spice: 1,
    culprit: 'no-raise',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I have accepted an offer that aligns more closely with my current market value and scope.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

I am grateful for what I have learned during my time here and will ensure my projects are thoroughly documented before my departure. My last day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'no-raise',
    subject: 'Notice of Resignation',
    defaultReason: 'My landlord does not accept "exceeds expectations" ratings in lieu of rent.',
    body: `{bossName},

I am resigning from my role. {reasonClause}

I am not interested in a last-minute counteroffer now that a budget has miraculously appeared. Please send offboarding instructions via email. My last day will be {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'no-raise',
    subject: 'Right-sizing my personal compensation roadmap',
    defaultReason:
      'While the 1.5% merit adjustment and virtual kudos badge were deeply moving, inflation had other ideas.',
    body: `Hi {bossName},

After revisiting our recent performance review, I have decided to pursue external compensation alignment. {reasonClause}

I truly hope the budget unlocks next cycle for whoever inherits my desk. Wishing leadership record margins and continued fiscal restraint! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'no-raise',
    subject: 'Converting my "high potential" into actual currency',
    defaultReason:
      'You told me there was no budget for a raise right before announcing record revenue on the all-hands.',
    body: `{bossName},

I tried paying for groceries with "visibility to leadership" and the cashier called security, so I am officially resigning. {reasonClause}

Good luck replacing me for thirty percent more than the raise I asked for six months ago. My last day is {lastDay}.

— {yourName}`,
  },

  // =========================================================================
  // 7. OFFICE POLITICS
  // =========================================================================
  {
    spice: 1,
    culprit: 'office-politics',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I am stepping into an environment where success is measured more directly by the work itself.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

I am committed to keeping the transition professional and constructive over the next two weeks, and I will leave clear documentation for all open workstreams. My final day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'office-politics',
    subject: 'Notice of Resignation',
    defaultReason: 'I was hired to do a job, not campaign for credit and navigate org-chart alliances.',
    body: `{bossName},

I am resigning from my position. {reasonClause}

I will leave my handoff documentation in writing so everything is on the record with zero room for creative reinterpretation after I leave. Please send offboarding details via email. My last day is {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'office-politics',
    subject: 'Stepping back from the stakeholder chess match',
    defaultReason:
      'I am pursuing a role where getting work done matters slightly more than who you CC on the victory lap.',
    body: `Hi {bossName},

After careful alignment with my own sanity, I have decided to resign from my position here. {reasonClause}

I have documented every deliverable with timestamps and owners so leadership has full visibility into who actually built what. Wishing everyone a smooth climb up the ladder! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'office-politics',
    subject: 'Retiring from petty office empires',
    defaultReason:
      'Life is too big to spend it decoding hallway alliances and keeping score in a 1:1.',
    body: `{bossName},

I just realized I am losing real years of my life to endless office politics over stakes that literally do not matter. {reasonClause}

You can have the credit, the title, and the whole turf war. I am taking my life back. My last day is {lastDay}.

— {yourName}`,
  },

  // =========================================================================
  // 8. RTO MANDATE
  // =========================================================================
  {
    spice: 1,
    culprit: 'rto-mandate',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I have accepted a remote position that better fits how I do my most productive work.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

Thank you for the support during my time here. I will complete my transition plan and ship back my company hardware promptly after my departure. My last day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'rto-mandate',
    subject: 'Notice of Resignation',
    defaultReason:
      'Commuting an hour each way just to take Zoom calls with headphones on makes no sense.',
    body: `{bossName},

I am resigning from my role. {reasonClause}

Please mail a prepaid box for my laptop and badge—no need for me to badge into headquarters one last time for the metrics dashboard. My final day is {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'rto-mandate',
    subject: 'Opting out of spontaneous hallway collisions',
    defaultReason:
      'Driving 55 minutes through traffic to join a Google Meet with remote teammates has been truly eye-opening.',
    body: `Hi {bossName},

To maximize collaboration and protect the precious energy of our open-plan floor, I am returning to full-time home office elsewhere. {reasonClause}

I hope the fluorescent lighting and badge-swipe spreadsheets spark endless innovation for the team! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'rto-mandate',
    subject: 'Returning to my couch permanently',
    defaultReason:
      'I refuse to sit in ninety minutes of traffic just to justify a commercial real estate lease I did not sign.',
    body: `{bossName},

Bad news for the badge-tracking dashboard: I am resigning. {reasonClause}

I am trading lukewarm office coffee, loud desk neighbors, and pants with zippers for a company that measures output instead of chair warmth. Enjoy the hallway synergy. My final day is {lastDay}.

— {yourName}`,
  },

  // =========================================================================
  // 9. REORG / LAYOFFS
  // =========================================================================
  {
    spice: 1,
    culprit: 'reorg-layoffs',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'Following the recent organizational changes, I have decided to pursue a more stable long-term direction.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

I wish you and the reshaped team the best moving forward, and I will focus on documenting my active work clearly over the next two weeks. My final day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'reorg-layoffs',
    subject: 'Notice of Resignation',
    defaultReason:
      'Three org charts in nine months is my limit for "doing more with less."',
    body: `{bossName},

I am resigning from my position. {reasonClause}

Please route my offboarding paperwork to whichever department currently owns HR this week. I will leave clean transition notes before signing off. My last day will be {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'reorg-layoffs',
    subject: 'Proactively streamlining my own headcount',
    defaultReason:
      'After surviving three reorganizations and four team rebrands, I figured I would save leadership a slide deck.',
    body: `Hi {bossName},

In alignment with our bold new vision of "nimble transformation," I am voluntarily right-sizing myself off the org chart. {reasonClause}

Please feel free to fold my projects into the newly formed Center of Excellence. Wishing everyone clarity on who they report to next Tuesday! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'reorg-layoffs',
    subject: 'Leaving before the next mystery calendar invite',
    defaultReason:
      'My org chart changes faster than my weather app and nobody knows who actually owns the product anymore.',
    body: `{bossName},

I am jumping off this carousel before the fourth VP arrives to rename our department again. {reasonClause}

Good luck "doing more with less" once there is nobody left to do the more. My last day is {lastDay}.

— {yourName}`,
  },
] as const;

const EN_TEMPLATE_MAP = new Map<string, LetterTemplate>(
  TEMPLATES.map((t) => [`${t.culprit}:${t.spice}`, t]),
);

const ZH_TW_TEMPLATE_MAP = new Map<string, LetterTemplate>(
  ZH_TW_TEMPLATES.map((t) => [`${t.culprit}:${t.spice}`, t]),
);

const ZH_HK_TEMPLATE_MAP = new Map<string, LetterTemplate>(
  ZH_HK_TEMPLATES.map((t) => [`${t.culprit}:${t.spice}`, t]),
);

const TEMPLATES_BY_LOCALE: Record<Locale, readonly LetterTemplate[]> = {
  en: TEMPLATES,
  'zh-TW': ZH_TW_TEMPLATES,
  'zh-HK': ZH_HK_TEMPLATES,
};

const TEMPLATE_MAPS_BY_LOCALE: Record<Locale, Map<string, LetterTemplate>> = {
  en: EN_TEMPLATE_MAP,
  'zh-TW': ZH_TW_TEMPLATE_MAP,
  'zh-HK': ZH_HK_TEMPLATE_MAP,
};

export function getTemplates(locale: Locale = 'en'): readonly LetterTemplate[] {
  return TEMPLATES_BY_LOCALE[locale] ?? TEMPLATES;
}

export function getTemplate(
  culprit: CulpritId | null,
  spice: SpiceLevel,
  locale: Locale = 'en',
): LetterTemplate {
  const map = TEMPLATE_MAPS_BY_LOCALE[locale] ?? EN_TEMPLATE_MAP;
  const key = `${culprit ?? 'general'}:${spice}`;
  return map.get(key) ?? map.get(`general:${spice}`)!;
}

export interface RenderLetterInput {
  culprit: CulpritId | null;
  spice: SpiceLevel;
  bossName: string;
  yourName: string;
  lastDay: string;
  customReason?: string;
  locale?: Locale;
}

export interface RenderedLetter {
  bossName: string;
  yourName: string;
  lastDay: string;
  subject: string;
  body: string;
  template: LetterTemplate;
}

function formatReasonClause(
  customReason: string | undefined,
  defaultReason: string,
  locale: Locale,
): string {
  const trimmed = (customReason ?? '').trim();
  if (!trimmed) return defaultReason;
  const endsWithPunctuation = /[.!?…。！？]$/.test(trimmed);
  if (endsWithPunctuation) return trimmed;
  return isChineseLocale(locale) ? `${trimmed}。` : `${trimmed}.`;
}

export function renderLetter(input: RenderLetterInput): RenderedLetter {
  const locale = input.locale ?? 'en';
  const defaults = getMessages(locale).defaults;
  const template = getTemplate(input.culprit, input.spice, locale);
  const bossName = input.bossName.trim() || defaults.bossName;
  const yourName = input.yourName.trim() || defaults.yourName;
  const lastDay = input.lastDay.trim() || defaults.lastDayFallback;
  const reasonClause = formatReasonClause(input.customReason, template.defaultReason, locale);

  const interpolate = (text: string) =>
    text
      .replaceAll('{bossName}', bossName)
      .replaceAll('{yourName}', yourName)
      .replaceAll('{lastDay}', lastDay)
      .replaceAll('{reasonClause}', reasonClause);

  return {
    bossName,
    yourName,
    lastDay,
    subject: interpolate(template.subject),
    body: interpolate(template.body),
    template,
  };
}
