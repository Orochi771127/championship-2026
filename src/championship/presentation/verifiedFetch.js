// Files whose content the game knows by SHA-256. Right after a site update the browser may still hold the last version
// of one of them (the host lets it keep a file for ten minutes, and use it ten more while it asks again). A file that
// does not match is asked for once more, past the browser's copy; only then does the caller call it wrong.
const sha256Hex = async (body, subtle) => subtle ? Array.from(new Uint8Array(await subtle.digest('SHA-256', typeof body === 'string' ? new TextEncoder().encode(body) : body)), b => b.toString(16).padStart(2, '0')).join('') : null;

/**
 * `get(options)` fetches the file; `options` go into its fetch call (nothing the first time, `{ cache: 'reload' }` the second).
 * Returns { response, body, hash } and never judges: the caller keeps its own checks and messages. `body` and `hash` are
 * missing when the answer is not ok; `hash` is null where the page has no crypto.subtle.
 */
export async function fetchVerified(get, sha256, { as = 'text', signal = null, subtle = globalThis.crypto?.subtle } = {}) {
  const read = async options => {
    const response = await get(options);
    if (!response.ok) return { response };
    const body = await (as === 'text' ? response.text() : response.arrayBuffer());
    return { response, body, hash: await sha256Hex(body, subtle) };
  };
  const first = await read({});
  if (!first.response.ok || first.hash === null || first.hash === sha256) return first;
  signal?.throwIfAborted();
  try {
    const second = await read({ cache: 'reload' });
    return second.response.ok ? second : first;
  } catch (error) {
    if (signal?.aborted || error?.name === 'AbortError') throw error;
    return first;   // the line dropped: what is known is still that the first file was wrong
  }
}
