import type { CulpritId, SpiceLevel } from '../types/protocol';

export interface SpiceMeta {
  level: SpiceLevel;
  shortLabel: string;
  name: string;
  color: string;
}

export const SPICE_META: Record<SpiceLevel, SpiceMeta> = {
  1: { level: 1, shortLabel: 'HR-Safe', name: 'HR-SAFE', color: '#38bdf8' },
  2: { level: 2, shortLabel: 'Ice Cold', name: 'ICE COLD', color: '#67e8f9' },
  3: { level: 3, shortLabel: 'Passive', name: 'PASSIVE-AGGRESSIVE', color: '#f59e0b' },
  4: { level: 4, shortLabel: 'Unhinged', name: 'UNHINGED', color: '#ff3b30' },
};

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
  // 4. SUNDAY SCARIES
  // =========================================================================
  {
    spice: 1,
    culprit: 'sunday-scaries',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I am prioritizing a more sustainable pace and healthier boundaries outside working hours.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

Thank you for the experience here. I will work closely with the team during regular business hours over the next two weeks to hand off my responsibilities cleanly. My last day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'sunday-scaries',
    subject: 'Notice of Resignation',
    defaultReason: 'I would like my Sundays back.',
    body: `{bossName},

I am resigning from my role. {reasonClause}

Please send offboarding details during normal weekday hours so I can complete my handoff cleanly. My final day will be {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'sunday-scaries',
    subject: 'Reclaiming my Q3–Q4 Sunday afternoons',
    defaultReason:
      'My nervous system has flagged a recurring 4:00 PM Sunday bottleneck tied directly to this inbox.',
    body: `Hi {bossName},

After a thorough weekend retrospective, I have decided to retire my tenure here. {reasonClause}

I am excited to experience a full 48-hour weekend without rehearsing Monday standup updates in the shower. Wishing the team a restful season ahead! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'sunday-scaries',
    subject: 'Evicting this job from my Sunday evening',
    defaultReason:
      'I heard a phantom Slack knock-brush chime at brunch today and knew it was over.',
    body: `{bossName},

Every Sunday at 3:45 PM my soul leaves my body just thinking about Monday morning, so I am fixing the root cause. {reasonClause}

Effective immediately, my weekend belongs to naps, overpriced coffee, and literally anything else. My last day is {lastDay}.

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
    subject: 'Removing myself from the corporate family tree',
    defaultReason:
      'My actual family does not expect unpaid overtime in exchange for a room-temperature Friday pizza slice.',
    body: `{bossName},

Consider this my official emancipation paperwork. {reasonClause}

You can keep my slice of breakroom pizza, my motivational Slack emoji, and the guilt trips about "showing up for the family." Do not invite me to Thanksgiving. My final day is {lastDay}.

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
  // 7. SCOPE CREEP
  // =========================================================================
  {
    spice: 1,
    culprit: 'scope-creep',
    subject: 'Resignation – {yourName}',
    defaultReason:
      'I am stepping into a role with a clearly defined mandate and sustainable workload.',
    body: `Hi {bossName},

Please accept this email as formal notice of my resignation. {reasonClause}

Because my responsibilities currently span several workstreams, I will start creating separate handoff guides immediately so the team can distribute them smoothly. My final day will be {lastDay}.

Best regards,
{yourName}`,
  },
  {
    spice: 2,
    culprit: 'scope-creep',
    subject: 'Notice of Resignation (All Three Roles)',
    defaultReason: 'I was hired for one job and am currently doing three for the same paycheck.',
    body: `{bossName},

Please accept my resignation from my original role and the two unbackfilled positions quietly absorbed into it. {reasonClause}

I will leave handoff docs for each department I have been unofficially running. My last day is {lastDay}.

— {yourName}`,
  },
  {
    spice: 3,
    culprit: 'scope-creep',
    subject: 'Retiring several of my many hats',
    defaultReason:
      'Every "stretch assignment" somehow became permanent while the headcount requisition stayed mysteriously paused.',
    body: `Hi {bossName},

In the spirit of radical prioritization, I am deprecating my role—and the two adjacent jobs bundled into it. {reasonClause}

I have organized my hats neatly by department so leadership can easily assign them to the next lucky "self-starter." Best of luck! My final day will be {lastDay}.

Warmly,
{yourName}`,
  },
  {
    spice: 4,
    culprit: 'scope-creep',
    subject: 'Three employees are resigning today (all of them are me)',
    defaultReason:
      'I am not a Swiss Army knife; I am one tired human being held together by iced coffee.',
    body: `{bossName},

Heads up: you are losing your lead, your coordinator, and your emergency IT desk all at once, because all three of us share my badge. {reasonClause}

Do not ask me to train my replacement unless you plan to hire an entire platoon. My last day is {lastDay}.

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

const TEMPLATE_MAP = new Map<string, LetterTemplate>(
  TEMPLATES.map((t) => [`${t.culprit}:${t.spice}`, t]),
);

export function getTemplate(culprit: CulpritId | null, spice: SpiceLevel): LetterTemplate {
  const key = `${culprit ?? 'general'}:${spice}`;
  return TEMPLATE_MAP.get(key) ?? TEMPLATE_MAP.get(`general:${spice}`)!;
}

export interface RenderLetterInput {
  culprit: CulpritId | null;
  spice: SpiceLevel;
  bossName: string;
  yourName: string;
  lastDay: string;
  customReason?: string;
}

export interface RenderedLetter {
  bossName: string;
  yourName: string;
  lastDay: string;
  subject: string;
  body: string;
  template: LetterTemplate;
}

function formatReasonClause(customReason: string | undefined, defaultReason: string): string {
  const trimmed = (customReason ?? '').trim();
  if (!trimmed) return defaultReason;
  const endsWithPunctuation = /[.!?…]$/.test(trimmed);
  return endsWithPunctuation ? trimmed : `${trimmed}.`;
}

export function renderLetter(input: RenderLetterInput): RenderedLetter {
  const template = getTemplate(input.culprit, input.spice);
  const bossName = input.bossName.trim() || 'Alex';
  const yourName = input.yourName.trim() || 'Jordan';
  const lastDay = input.lastDay.trim() || 'in two weeks';
  const reasonClause = formatReasonClause(input.customReason, template.defaultReason);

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
