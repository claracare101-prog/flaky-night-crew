const RESULT_LINE = /^(ok|not ok)\s+\d+\s+-\s+(.+?)\s*$/;
const DURATION_SUFFIX = /\s+\(\d+(?:\.\d+)?(?:ms|s)\)$/;
const COMMENT_SUFFIX = /\s+#(?:\s|$).*$/;

/**
 * Parse top-level test results from Node's TAP output.
 * @param {string} text
 * @returns {{test: string, status: 'pass'|'fail'}[]}
 */
export function parseTap(text) {
  return text.split(/\r?\n/).flatMap((line) => {
    const match = line.match(RESULT_LINE);
    if (!match) return [];
    return [{ test: cleanName(match[2]), status: match[1] === 'ok' ? 'pass' : 'fail' }];
  });
}

/**
 * Extract top-level failing result diagnostics, preserving their TAP blocks.
 * @param {string} text
 * @param {number} maxChars
 * @returns {string}
 */
export function failureExcerpts(text, maxChars = 4000) {
  if (!Number.isFinite(maxChars) || maxChars <= 0) return '';
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let current = null;

  for (const line of lines) {
    const result = line.match(RESULT_LINE);
    if (result) {
      if (current) blocks.push(current);
      current = result[1] === 'not ok' ? [line] : null;
    } else if (current && (/^\s/.test(line) || line.trim() === '')) {
      current.push(line);
    } else if (current) {
      blocks.push(current);
      current = null;
    }
  }
  if (current) blocks.push(current);

  const output = [];
  let length = 0;
  for (const block of blocks) {
    const excerpt = block.join('\n').trimEnd();
    const separator = output.length === 0 ? '' : '\n\n';
    const remaining = maxChars - length - separator.length;
    if (remaining <= 0) break;
    output.push((separator + excerpt).slice(0, remaining));
    length += separator.length + Math.min(excerpt.length, remaining);
    if (excerpt.length > remaining) break;
  }
  return output.join('');
}

function cleanName(name) {
  return name.replace(DURATION_SUFFIX, '').replace(COMMENT_SUFFIX, '').trim();
}
