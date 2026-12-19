import type { CulpritId, SpiceLevel } from '../types/protocol';
import type { DocumentSeoMeta, Locale } from './locale';

export type { DocumentSeoMeta, Locale };

export type DeskStatusKey = 'spilled' | 'cracked' | 'splintering' | 'critical' | 'shattered';

export type SpecificCulpritId = Exclude<CulpritId, 'general'>;

export interface SpiceDisplayCopy {
  shortLabel: string;
  name: string;
}

export interface Messages {
  locale: Locale;
  seo: DocumentSeoMeta;

  defaults: {
    bossName: string;
    yourName: string;
    lastDayFallback: string;
  };

  hero: {
    titlePrefix: string;
    titleAccent: string;
    titleSuffix: string;
    lede: string;
    clockTitle: string;
    clockTitleAt: (hour: number, minute: number) => string;
    footerTagline: string;
    footerTemplates: string;
    footerPulse: string;
    footerAbout: string;
  };

  utilityBar: {
    smashLabel: string;
    smashAriaOn: string;
    smashAriaOff: string;
    smashTitleOn: string;
    smashTitleOff: string;
    nightLabel: string;
    dayLabel: string;
    switchToDayAria: string;
    switchToNightAria: string;
    switchToDayTitle: string;
    switchToNightTitle: string;
    sfxOnLabel: string;
    sfxOffLabel: string;
    muteSfxAria: string;
    unmuteSfxAria: string;
    langToggleAria: string;
    langToggleTitle: string;
  };

  desk: {
    guardTop: string;
    guardLift: string;
    guardLiftAria: string;
    buttonClosedAria: string;
    buttonArmedAria: string;
    buttonBrokenAria: string;
    buttonOooAria: (returnYear: number) => string;
    buttonResignedAria: string;
    statusSafeLift: string;
    statusDeskShatteredLift: string;
    statusArmedReady: string;
    statusArmedSent: string;
    statusSwitchExposed: string;
    statusButtonOoo: (returnYear: number) => string;
    statusButtonResigned: string;
    oooBackLabel: (returnYear: number) => string;
    resignedNoteLabel: string;
    statusSmashLift: string;
    statusSmashGo: (target: number) => string;
    statusSmashShattered: (target: number) => string;
    smashTimerAria: (elapsed: string) => string;
    damageStatus: Record<DeskStatusKey, string>;
    newDeskBtn: string;
    reLatchBtn: string;
  };

  telemetry: {
    wantToQuit24hLabel: string;
    allTimePressesLabel: string;
    activeUsersLabel: string;
    coldStartHeading: string;
    coldStartSub: string;
    topReasonsHeading: string;
    topReasonsTagged: (formattedCount: string) => string;
    topReasonsEmpty: string;
    presenceOnline: (formattedCount: string) => string;
    presenceJustNow: string;
    presenceRecent: (relTime: string) => string;
    presenceStandingBy: string;
    emptyLog: string;
    relJustNow: string;
    relMinutesAgo: (n: number) => string;
    relHoursAgo: (n: number) => string;
    relDaysAgo: (n: number) => string;
    detailButtonResigned300Single: string;
    detailButtonResigned300Multi: (count: number) => string;
    detailRagePressed100Single: string;
    detailRagePressed100Multi: (count: number) => string;
    detailButtonBrokenSingle: string;
    detailButtonBrokenMulti: (count: number) => string;
    detailDeskShatteredSingle: string;
    detailDeskShatteredMulti: (count: number) => string;
    detailPressSingle: string;
    detailPressMulti: (count: number) => string;
  };

  culprits: {
    heading: string;
    subcopy: string;
    ariaLabel: string;
    noneSelected: string;
    labels: Record<SpecificCulpritId, string>;
  };

  spice: Record<SpiceLevel, SpiceDisplayCopy>;

  repeatCallout: {
    recentFallback: string;
    daysFivePlus: (days: number, sinceDate: string) => string;
    daysTwoPlus: (days: number, sinceDate: string) => string;
    sessionPrefix: (impacts: number) => string;
    pizzaAccepted: string;
    tiers: {
      at300: string;
      at150: string;
      at100: string;
      at60: string;
      at40: string;
      at30: string;
      at20: string;
      at10: string;
      at5: string;
    };
  };

  reasonModal: {
    eyebrow: (hits: number) => string;
    closeAria: string;
    headline: string;
    subcopy: string;
    readoutLabel: string;
    gridAria: string;
    keepSlamming: string;
    skipForNow: string;
  };

  officePing: {
    sender: string;
    initials: string;
    channel: string;
    timestamp: string;
    message: string;
    dismissAria: (sender: string) => string;
  };

  oooPing: {
    sender: string;
    initials: string;
    channel: string;
    timestamp: string;
    message: (returnYear: number) => string;
  };

  counterOffer: {
    eyebrow: (hits: number) => string;
    closeAria: string;
    headline: string;
    subcopy: string;
    memoBadge: string;
    memoStampRejected: string;
    perkRaiseLabel: string;
    perkRaiseValue: string;
    perkPizzaLabel: string;
    perkPizzaValue: string;
    perkTitleLabel: string;
    perkTitleValue: string;
    declineBtn: string;
    acceptPizzaBtn: string;
    footnote: string;
  };

  buttonResigned: {
    eyebrow: (hits: number) => string;
    closeAria: string;
    headline: string;
    toLabel: string;
    fromLabel: string;
    fromValue: string;
    subjectLabel: string;
    subjectValue: string;
    timestamp: string;
    salutation: (yourName: string) => string;
    bodyParagraph1: (hits: number, ptoYear: number) => string;
    bodyParagraph2: string;
    signOff: string;
    stampLabel: string;
    acceptBtn: string;
    resetDeskBtn: string;
  };

  envelope: {
    dialogAria: string;
    topBarBadge: string;
    topBarSub: string;
    toPrefix: string;
    deliverImmediately: string;
    stampResignation: string;
    statusUnsealing: string;
    statusEjecting: string;
    skipBtn: string;
  };

  drawer: {
    peekAria: (spice: SpiceLevel, shortLabel: string) => string;
    peekBadge: (spice: SpiceLevel, shortLabel: string) => string;
    peekCta: string;
    dialogAria: string;
    title: string;
    subtitle: string;
    backToButton: string;
    autoEscalatedBanner: string;
    spiceDialLabel: string;
    spiceActiveLabel: (spice: SpiceLevel, name: string) => string;
    spiceRadioAria: string;
    spiceLevelBadge: (spice: SpiceLevel) => string;
    bossNameLabel: string;
    bossNamePlaceholder: string;
    yourNameLabel: string;
    yourNamePlaceholder: string;
    lastDayLabel: string;
    reasonOptionalLabel: string;
    toLabel: string;
    fromLabel: string;
    subjectLabel: string;
    copySubjectPrefix: string;
    triggerPrefix: string;
    copyTextBtn: string;
    copiedBtn: string;
    openEmailBtn: string;
    cardBtn: string;
  };

  shareCardModal: {
    dialogAria: string;
    title: string;
    subtitle: string;
    closeBtn: string;
    imgAlt: (spice: SpiceLevel, name: string) => string;
    longPressTip: string;
    shareCardBtn: string;
    copyImageBtn: string;
    copiedImageBtn: string;
    savePngBtn: string;
    shareTitle: string;
    shareText: (siteUrl: string) => string;
    feedbackShared: string;
    feedbackCopied: string;
    feedbackDownloaded: string;
    feedbackFailed: string;
    feedbackCopyUnsupported: string;
  };

  shareCardCanvas: {
    ejectionNotice: string;
    spicePill: (spice: SpiceLevel, name: string) => string;
    toLabel: string;
    fromLabel: string;
    subjectLabel: string;
    triggerPill: (culprit: string) => string;
    footerCount: (formattedCount: string) => string;
    footerFallback: string;
    sosHeader: string;
    slamsPill: (count: number) => string;
    wellnessStamp: string;
    caseStamp: string;
    statSlams: string;
    statDesks: string;
    statVelocity: string;
    statVelocityValue: (slamsPerSec: string) => string;
    statTrigger: string;
    sosFooter: string;
    friendShareTitle: string;
    smashHeader: (count: number) => string;
    smashStamp: string;
    smashCaseStamp: (count: number) => string;
    smashStatTime: string;
    smashStatRate: string;
    smashRateValue: (slamsPerSec: string) => string;
    smashFooter: string;
    smashShareTitle: string;
  };

  checkIn: {
    unspecifiedBurnout: string;
    headline: string;
    subcopyMultiDesk: (desks: number) => string;
    subcopySmash: (impacts: number) => string;
    subcopyDefault: string;
    cardHeadline: (impacts: number) => string;
    cardHeadlineSmash: (impacts: number, finishTime: string, rate: string) => string;
    cardFooterMultiDesk: (desks: number) => string;
    cardFooterDefault: string;
    deskPhraseZero: string;
    deskPhraseOne: string;
    deskPhraseMany: (desks: number) => string;
    shareText: (impacts: number, deskPhrase: string, culpritLabel: string, siteUrl: string) => string;
    shareTextSmash: (impacts: number, finishTime: string, rate: string, siteUrl: string) => string;
    eyebrowSmash: (impacts: number) => string;
    eyebrowNormal: (impacts: number) => string;
    closeAria: string;
    imgAlt: (cardHeadline: string) => string;
    longPressTip: string;
    shareFriendBtn: string;
    copyImgBtn: string;
    copyTextBtn: string;
    copiedBtn: string;
    savePngBtn: string;
    feedbackShared: string;
    feedbackCopied: string;
    feedbackDownloaded: string;
    feedbackFailed: string;
    feedbackCopyUnsupported: string;
    openLevel4Btn: string;
    getNewDeskBtn: string;
    imFineCloseBtn: string;
  };
}
