import { createInterface } from 'readline';
import { Writable } from 'stream';

/**
 * Reads one line from stdin without showing it, so the key stays off the
 * screen and out of shell history.
 */
export function readSecret(prompt: string): Promise<string> {
  const isTerminal = Boolean(process.stdin.isTTY);
  // Swallows the echo readline would otherwise print.
  const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
  const reader = createInterface({
    input: process.stdin,
    output: silent,
    terminal: isTerminal,
  });
  if (isTerminal) process.stderr.write(prompt);

  return new Promise((resolve, reject) => {
    let answer = '';
    reader.once('line', (line) => {
      answer = line.trim();
      reader.close();
    });
    reader.once('SIGINT', () => {
      reader.close();
      reject(new Error('Cancelled'));
    });
    reader.once('close', () => {
      if (isTerminal) process.stderr.write('\n');
      resolve(answer);
    });
  });
}
