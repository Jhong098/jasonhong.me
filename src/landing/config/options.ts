// Things the owner has not settled yet, one switch each. Delete a switch once it is decided.

export const OPTIONS = {
  /** Drawn world behind the Engineer section. false leaves the plain section colour */
  seattleBackdrop: true,
  /** The small Blog / Projects / About / Resume row at the top */
  navigation: true,
  /** The last screen, with ways to get in touch */
  closing: true
} as const;
