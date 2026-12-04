export type TocEntry = {
  id: string;
  label: string;
  level: 2 | 3;
};

const ACTIVE_OFFSET_PX = 160;
const BOTTOM_THRESHOLD_PX = 40;

const FALLBACK_LANDMARKS: TocEntry[] = [
  { id: "post-masthead", label: "Dispatch", level: 2 },
  { id: "post-essay", label: "Essay", level: 2 },
  { id: "post-author", label: "Author", level: 2 },
  { id: "post-continue", label: "Continue reading", level: 2 },
];

export function slugifyHeading(text: string, index: number): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (cleaned.length > 0) {
    return `sec-${cleaned}`;
  }
  return `sec-heading-${index + 1}`;
}

export function collectArticleEntries(): { entries: TocEntry[]; hasHeadings: boolean } {
  const prose = document.querySelector("[data-article-prose]");
  const headingNodes = prose ? Array.from(prose.querySelectorAll("h2, h3")) : [];

  if (headingNodes.length > 0) {
    const usedIds = new Set<string>();
    const entries: TocEntry[] = [];

    for (let i = 0; i < headingNodes.length; i += 1) {
      const node = headingNodes[i];
      const label = (node.textContent ?? "").trim();
      if (!label) {
        continue;
      }
      let headingId = node.id;
      if (!headingId) {
        headingId = slugifyHeading(label, i);
        while (usedIds.has(headingId)) {
          headingId = `${headingId}-${i + 1}`;
        }
        node.id = headingId;
      }
      usedIds.add(headingId);
      const level: 2 | 3 = node.tagName === "H3" ? 3 : 2;
      entries.push({ id: headingId, label, level });
    }

    return { entries, hasHeadings: true };
  }

  const landmarks = FALLBACK_LANDMARKS.filter((item) => document.getElementById(item.id) !== null);
  return { entries: landmarks, hasHeadings: false };
}

export function findActiveEntryId(entries: TocEntry[]): string {
  if (entries.length === 0) {
    return "";
  }
  const page = document.documentElement;
  const nearBottom = window.innerHeight + window.scrollY >= page.scrollHeight - BOTTOM_THRESHOLD_PX;
  if (nearBottom) {
    return entries[entries.length - 1].id;
  }

  let currentId = entries[0].id;
  for (const entry of entries) {
    const element = document.getElementById(entry.id);
    if (!element) {
      continue;
    }
    if (element.getBoundingClientRect().top <= ACTIVE_OFFSET_PX) {
      currentId = entry.id;
    }
  }
  return currentId;
}

export function measureScrollPercent(): number {
  const page = document.documentElement;
  const furthestScroll = page.scrollHeight - page.clientHeight;
  if (furthestScroll <= 0) {
    return 0;
  }
  const rawPercent = Math.round((page.scrollTop / furthestScroll) * 100);
  return Math.max(0, Math.min(100, rawPercent));
}

export function parseTotalMinutes(readingTime: string): number {
  const match = readingTime.match(/\d+/);
  if (!match) {
    return 1;
  }
  const parsed = Number.parseInt(match[0], 10);
  return Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
}

export const SCALE_STEPS = [0.92, 1, 1.1, 1.2];
export const DEFAULT_SCALE_INDEX = 1;
const FOCUS_STORAGE_KEY = "blog-focus-mode";
const SCALE_STORAGE_KEY = "blog-prose-scale";

export function readStoredScaleIndex(): number {
  try {
    const saved = window.localStorage.getItem(SCALE_STORAGE_KEY);
    if (!saved) {
      return DEFAULT_SCALE_INDEX;
    }
    const parsed = Number.parseFloat(saved);
    const index = SCALE_STEPS.findIndex((step) => Math.abs(step - parsed) < 0.01);
    return index >= 0 ? index : DEFAULT_SCALE_INDEX;
  } catch {
    return DEFAULT_SCALE_INDEX;
  }
}

export function readStoredFocusMode(): boolean {
  try {
    return window.localStorage.getItem(FOCUS_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function applyProseScale(scale: number): void {
  document.documentElement.style.setProperty("--prose-scale", String(scale));
  try {
    window.localStorage.setItem(SCALE_STORAGE_KEY, String(scale));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function applyFocusMode(enabled: boolean): void {
  if (enabled) {
    document.documentElement.dataset.readingFocus = "true";
  } else {
    delete document.documentElement.dataset.readingFocus;
  }
  try {
    window.localStorage.setItem(FOCUS_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function formatMinutesLeft(totalMinutes: number, percent: number): string {
  if (percent >= 98) {
    return "✦ COMPLETE";
  }
  const remaining = Math.max(1, Math.ceil((totalMinutes * (100 - percent)) / 100));
  return `~${remaining} MIN LEFT`;
}
