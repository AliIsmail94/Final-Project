// Tiny structured logger. One JSON object per line, to the console and to logs/api.log.
// Nothing sensitive is ever logged: request bodies are not logged at all, and any field whose
// name looks like a secret is replaced by "[redacted]" if it ever reaches the logger.
const fs = require('fs');
const path = require('path');

const SENSITIVE = /pass|token|secret|authorization|cookie|hash|api[-_]?key|jwt/i;
const logDir = path.join(__dirname, '..', 'logs');
let stream = null;
if (process.env.NODE_ENV !== 'test') {
  try {
    fs.mkdirSync(logDir, { recursive: true });
    stream = fs.createWriteStream(path.join(logDir, 'api.log'), { flags: 'a' });
  } catch (_) { /* console only */ }
}

function redact(value, depth = 0) {
  if (value == null || depth > 4) return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = SENSITIVE.test(k) ? '[redacted]' : redact(v, depth + 1);
    return out;
  }
  return value;
}

function write(level, msg, fields) {
  const line = JSON.stringify({ time: new Date().toISOString(), level, msg, ...redact(fields) });
  if (stream) stream.write(line + '\n');
  if (process.env.NODE_ENV !== 'test') (level === 'error' ? console.error : console.log)(line);
}

module.exports = {
  info: (msg, f) => write('info', msg, f),
  warn: (msg, f) => write('warn', msg, f),
  error: (msg, f) => write('error', msg, f),
  redact,
};
