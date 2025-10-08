// Which hosts are public/private and whether they need consent or a token.
export const policies = {
  // Mock hosts (work everywhere)
  "public-fast": { requiresConsent: false, requiresToken: false, displayName: "Mock Public (fast)" },
  "public-slow": { requiresConsent: false, requiresToken: false, displayName: "Mock Public (slow)" },
  "private":     { requiresConsent: true,  requiresToken: true,  displayName: "Mock Private" },

  // Real hosts (use local server due to CORS)
  "web.archive.org": { requiresConsent: false, requiresToken: false, displayName: "Internet Archive" },
  "arquivo.pt":      { requiresConsent: false, requiresToken: false, displayName: "Arquivo.pt" }
};
