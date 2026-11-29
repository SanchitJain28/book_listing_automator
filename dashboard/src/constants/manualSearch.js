export const SCAN_DIRS = ["output/google-links", "output/manual-search/test"];

export const PAGE_SIZES = [50, 100, 200, 500];

export const DEFAULT_VPS_ID = "6";

export const SELECT_MENU_PROPS = {
  disableScrollLock: true,
  transitionDuration: 100,
};

export const ACADEMIC_OR_GOV_RE =
  /\.edu(?:\.[a-z]{2,3})?$|\.gov(?:\.[a-z]{2,3})?$|\.ac\.[a-z]{2,3}$/i;

export const ACADEMIC_KEYWORDS_RE =
  /(?:university|universit|college|campusstore|campus-store|campusbook|campus-book|univstore|univbook|polytechnic|seminary|schoolstore|studentstore)/i;

export const ACADEMIC_SUBDOMAIN_TOKEN_RE =
  /(?:^|[.-])(?:univ|uni|campus|college|university|academia|faculty)(?:[.-]|$)/i;
