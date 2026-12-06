/**
 * "Can this range install the latest major?" without a semver dependency. It only needs
 * the highest release line a range allows: a major from 1.0 up, or a 0.minor line before
 * that, since `^0.2` and `^0.3` are as incompatible as `^2` and `^3`.
 *
 * Anything it can't read (dist-tags, URLs, odd syntax) counts as "not behind": a wrong
 * "upgrade available" is worse than a missed one.
 */

/** The highest line a range allows. `minor: null` means any minor of that major. */
interface Line {
  major: number;
  minor: number | null;
}

const PART = String.raw`(\d+|[xX*])`;
const VERSION = new RegExp(String.raw`^v?${PART}(?:\.${PART})?(?:\.${PART})?(?:[-+][\w.+-]*)?$`);
const COMPARATOR = /^(\^|~>?|>=|<=|>|<|=)?(.+)$/;

type Partial = [number | null, number | null, number | null];

function parseVersion(text: string): Partial | undefined {
  const match = VERSION.exec(text.trim());
  if (!match) return undefined;
  const num = (part: string | undefined) =>
    part === undefined || /[xX*]/.test(part) ? null : Number(part);
  const major = num(match[1]);
  // `1.x.3` style: once a part is a wildcard, the rest are too.
  const minor = major === null ? null : num(match[2]);
  const patch = minor === null ? null : num(match[3]);
  return [major, minor, patch];
}

/** The line a single version, or a wildcard partial like `1.x`, sits on. */
function lineOf([major, minor]: Partial): Line | null {
  if (major === null) return null;
  return major === 0 ? { major: 0, minor } : { major, minor: null };
}

function compare(a: Line, b: Line): number {
  if (a.major !== b.major) return a.major - b.major;
  return (a.minor ?? Infinity) - (b.minor ?? Infinity);
}

/** The upper line one comparator allows; undefined when it sets no upper bound. */
function upperOf(op: string, version: Partial): Line | null | undefined {
  const [major, minor, patch] = version;
  switch (op) {
    case ">":
    case ">=":
      return undefined;
    case "<": {
      if (major === null) return undefined;
      const atLineStart = (minor ?? 0) === 0 && (patch ?? 0) === 0;
      if (major > 0) return { major: atLineStart ? major - 1 : major, minor: null };
      if (minor === null || minor === 0) return { major: 0, minor: 0 };
      return { major: 0, minor: (patch ?? 0) === 0 ? minor - 1 : minor };
    }
    default:
      // "^", "~", "~>", "=", "<=" and bare versions all stay on the version's own line:
      // ^0.2.3 is the 0.2 line, ^0 any 0.x, ^1.2 any 1.x.
      return lineOf(version);
  }
}

/** The highest line a range can install, or null when it has no upper bound or can't be read. */
export function highestLine(range: string): Line | null {
  const alternatives = range
    .split(/\s*(?:\|\||,)\s*/)
    .map((alt) => alt.trim())
    .filter(Boolean);
  if (alternatives.length === 0) return null;

  let best: Line | null = null;
  for (const alt of alternatives) {
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(alt);
    const comparators = hyphen
      ? [`>=${hyphen[1]}`, `<=${hyphen[2]}`]
      : alt.replace(/(\^|~>?|>=|<=|>|<|=)\s+/g, "$1").split(/\s+/);

    let upper: Line | null | undefined;
    for (const text of comparators) {
      const match = COMPARATOR.exec(text);
      const version = match && parseVersion(match[2]);
      if (!match || !version) return null;
      const line = upperOf(match[1] ?? "", version);
      if (!line) continue; // a lower bound or a wildcard doesn't narrow anything
      upper = upper ? (compare(line, upper) < 0 ? line : upper) : line;
    }
    if (!upper) return null; // this alternative is unbounded, so the whole range is
    best = best && compare(best, upper) >= 0 ? best : upper;
  }
  return best;
}

/** True when `range` can't install `latest`'s release line. */
export function behindLatest(range: string, latest: string): boolean {
  const version = parseVersion(latest);
  const top = highestLine(range);
  if (!version || version[0] === null || !top) return false;
  const latestLine: Line = version[0] === 0 ? { major: 0, minor: version[1] } : lineOf(version)!;
  return compare(top, latestLine) < 0;
}
