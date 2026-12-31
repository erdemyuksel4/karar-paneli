// Shared shell of the hooks: read the input, never break the session, keep the last error visible.
import { writeError } from './log.mjs';

export async function runHook(handle) {
  try {
    let input = '';
    for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
    const output = await handle(JSON.parse(input));
    if (output) process.stdout.write(output);
  } catch (error) {
    writeError(error);
  }
}
