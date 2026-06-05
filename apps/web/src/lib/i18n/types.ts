export type Mode = 'citizen' | 'lawyer';

export interface ModeStrings {
  /** Brand label shown in the topbar */
  brand: string;
  /** Mode toggle labels */
  modeToggleCitizen: string;
  modeToggleLawyer: string;
  /** Tooltip on the toggle */
  modeToggleHint: string;
  /** Tooltip on the toggle when the next mode is citizen */
  modeToggleSwitchToCitizen: string;
  /** Tooltip on the toggle when the next mode is lawyer */
  modeToggleSwitchToLawyer: string;
  /** Citizen-facing primary CTA on a draft document */
  downloadDraftCta: string;
  /** Lawyer-facing primary CTA on a draft document */
  reviewDraftCta: string;
  /** Citizen-facing missing-info panel title */
  whatYouNeedToPrepare: string;
  /** Lawyer-facing missing-info panel title */
  missingInformation: string;
  /** Citizen disclaimer footer band */
  citizenDisclaimer: string;
  /** Lawyer disclaimer tooltip */
  lawyerDisclaimer: string;
  /** Wizard step 1 title — citizen */
  wizardStep1Citizen: string;
  /** Wizard step 1 title — lawyer */
  wizardStep1Lawyer: string;
}
