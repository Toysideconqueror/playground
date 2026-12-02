export interface RedirectSpec {
  mode: 'overwrite' | 'append';
  target: string;
}

export interface ParsedCommand {
  argv: string[];
  redirect?: RedirectSpec;
}

export type ParseResult =
  | { ok: true; command: ParsedCommand | null }
  | { ok: false; error: string };

interface Token {
  value: string;
  quoted: boolean;
}

export function parseCommand(raw: string): ParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: true, command: null };
  }

  const tokens: Token[] = [];
  let current = '';
  let inQuote: '"' | "'" | null = null;
  let tokenStarted = false;
  let wasQuoted = false;

  const flush = () => {
    if (tokenStarted) {
      tokens.push({ value: current, quoted: wasQuoted });
      current = '';
      tokenStarted = false;
      wasQuoted = false;
    }
  };

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];

    if (inQuote) {
      if (ch === '\\' && inQuote === '"' && i + 1 < trimmed.length) {
        current += trimmed[i + 1];
        i++;
      } else if (ch === inQuote) {
        inQuote = null;
      } else {
        current += ch;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      inQuote = ch;
      tokenStarted = true;
      wasQuoted = true;
      continue;
    }

    if (/\s/.test(ch)) {
      flush();
      continue;
    }

    if (ch === '>') {
      flush();
      if (trimmed[i + 1] === '>') {
        tokens.push({ value: '>>', quoted: false });
        i++;
      } else {
        tokens.push({ value: '>', quoted: false });
      }
      continue;
    }

    current += ch;
    tokenStarted = true;
  }

  if (inQuote) {
    return { ok: false, error: 'Syntax error: unclosed quote' };
  }
  flush();

  const argv: string[] = [];
  let redirect: RedirectSpec | undefined;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!tok.quoted && (tok.value === '>' || tok.value === '>>')) {
      if (redirect) {
        return { ok: false, error: 'Syntax error: multiple redirections are not supported' };
      }
      const nextTok = tokens[i + 1];
      if (!nextTok || (!nextTok.quoted && (nextTok.value === '>' || nextTok.value === '>>'))) {
        return { ok: false, error: 'Syntax error: missing redirect target' };
      }
      redirect = {
        mode: tok.value === '>>' ? 'append' : 'overwrite',
        target: nextTok.value,
      };
      i++;
      continue;
    }
    argv.push(tok.value);
  }

  if (argv.length === 0) {
    return { ok: false, error: 'Syntax error: missing command' };
  }

  return {
    ok: true,
    command: redirect ? { argv, redirect } : { argv },
  };
}
