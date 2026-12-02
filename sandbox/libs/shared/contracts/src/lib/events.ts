/** Platform requests: only the shell handles them. */
export interface PlatformEvents {
  'shell:toast': { message: string };
}

/** Domain facts, past tense, ids only. Peers in the same view listen; the shell never does. */
export interface DomainEvents {
  'alpha:lineAdded': { lineId: string };
}
