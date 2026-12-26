/*
 * Lexical Analyzer using Finite Automata
 * BCS503 - Theory of Computation - Assignment 2
 *
 * The scanner uses explicit deterministic transition functions for:
 * identifiers, decimal/integer numbers, operators, and comments.
 * Tokenization follows maximal-munch rules for operators.
 */

const KEYWORDS = new Set([
  "int","float","double","char","void","if","else","while","for","do","return",
  "break","continue","switch","case","default","long","short","unsigned","signed",
  "const","static","struct","typedef","bool","true","false"
]);

const SINGLE_OPERATORS = new Set(["=","+","-","*","/","%","<",">","!","&","|","^","~"]);
const DOUBLE_OPERATORS = new Set([
  "++","--","==","!=","<=",">=","&&","||","+=","-=","*=","/=","%=","->"
]);
const SEPARATORS = new Set(["(",")","{","}","[","]",";",",",".",":","?"]);

const isLetter = c => /^[A-Za-z_]$/.test(c);
const isDigit = c => /^[0-9]$/.test(c);
const isAlphaNum = c => /^[A-Za-z0-9_]$/.test(c);
const isWhitespace = c => c !== "" && /\s/.test(c);

/*
 * DFA transition tables.
 * A missing transition means the current lexeme must stop or be rejected.
 */
const DFA = {
  identifier: {
    start: "q0",
    accepting: new Set(["qID"]),
    transition(state, ch) {
      if (state === "q0") return isLetter(ch) ? "qID" : null;
      if (state === "qID") return isAlphaNum(ch) ? "qID" : null;
      return null;
    }
  },
  number: {
    start: "q0",
    accepting: new Set(["qINT", "qDEC"]),
    transition(state, ch) {
      if (state === "q0") return isDigit(ch) ? "qINT" : null;
      if (state === "qINT") {
        if (isDigit(ch)) return "qINT";
        if (ch === ".") return "qDOT";
        return null;
      }
      if (state === "qDOT") return isDigit(ch) ? "qDEC" : null;
      if (state === "qDEC") return isDigit(ch) ? "qDEC" : null;
      return null;
    }
  },
  relationalOperator: {
    start: "q0",
    accepting: new Set(["qASSIGN","qEQ","qLT","qLE","qGT","qGE","qNE"]),
    transition(state, ch) {
      if (state === "q0") {
        if (ch === "=") return "qASSIGN";
        if (ch === "!") return "qNOT";
        if (ch === "<") return "qLT";
        if (ch === ">") return "qGT";
      }
      if (["qASSIGN","qNOT","qLT","qGT"].includes(state) && ch === "=") {
        return ({qASSIGN:"qEQ",qNOT:"qNE",qLT:"qLE",qGT:"qGE"})[state];
      }
      return null;
    }
  },
  logicalOperator: {
    start: "q0",
    accepting: new Set(["qAND","qOR","qBANG"]),
    transition(state, ch) {
      if (state === "q0" && ch === "&") return "qAMP";
      if (state === "q0" && ch === "|") return "qPIPE";
      if (state === "q0" && ch === "!") return "qBANG";
      if (state === "qAMP" && ch === "&") return "qAND";
      if (state === "qPIPE" && ch === "|") return "qOR";
      return null;
    }
  },
  arithmeticOperator: {
    start: "q0",
    accepting: new Set(["qARITH","qASSIGN_OP","qINCDEC","qARROW"]),
    transition(state, ch) {
      if (state === "q0" && "+-*%/^~".includes(ch)) return "qARITH";
      if (state === "q0" && ["=","+","-","*","/","%"].includes(ch)) return "qARITH";
      if (state === "qARITH" && ch === "=") return "qASSIGN_OP";
      if (state === "qARITH" && (ch === "+" || ch === "-")) return "qINCDEC";
      if (state === "qARITH" && ch === ">") return "qARROW";
      return null;
    }
  },
  comment: {
    start: "q0",
    accepting: new Set(["qLINE", "qCLOSED"]),
    transition(state, ch) {
      if (state === "q0" && ch === "/") return "qSLASH";
      if (state === "qSLASH" && ch === "/") return "qLINE";
      if (state === "qSLASH" && ch === "*") return "qBODY";
      if (state === "qLINE" && ch !== "\n" && ch !== "\r") return "qLINE";
      if (state === "qBODY" && ch === "*") return "qSTAR";
      if (state === "qBODY" && ch !== "*") return "qBODY";
      if (state === "qSTAR" && ch === "/") return "qCLOSED";
      if (state === "qSTAR" && ch === "*") return "qSTAR";
      if (state === "qSTAR" && ch !== "/") return "qBODY";
      return null;
    }
  },
  lineComment: {
    start: "q0",
    accepting: new Set(["qLINE"]),
    transition(state, ch) {
      if (state === "q0" && ch === "/") return "qSLASH";
      if (state === "qSLASH" && ch === "/") return "qLINE";
      if (state === "qLINE" && ch !== "\n") return "qLINE";
      return null;
    }
  },
  blockComment: {
    start: "q0",
    accepting: new Set(["qCLOSED"]),
    transition(state, ch, next) {
      if (state === "q0" && ch === "/") return "qSLASH";
      if (state === "qSLASH" && ch === "*") return "qBODY";
      if (state === "qBODY" && ch === "*") return "qSTAR";
      if (state === "qBODY" && ch !== "*") return "qBODY";
      if (state === "qSTAR" && ch === "/") return "qCLOSED";
      if (state === "qSTAR" && ch === "*") return "qSTAR";
      if (state === "qSTAR" && ch !== "/") return "qBODY";
      return null;
    }
  },
  stringLiteral: {
    start: "q0",
    accepting: new Set(["qSTRING"]),
    transition(state, ch) {
      if (state === "q0" && ch === '"') return "qOPEN";
      if (state === "qOPEN" && ch === '"') return "qSTRING";
      if (state === "qOPEN" && ch === "\\") return "qESC";
      if (state === "qOPEN" && ch !== "\n" && ch !== "\r") return "qOPEN";
      if (state === "qESC") return "qOPEN";
      return null;
    }
  },
  characterLiteral: {
    start: "q0",
    accepting: new Set(["qCHAR"]),
    transition(state, ch) {
      if (state === "q0" && ch === "'") return "qOPEN";
      if (state === "qOPEN" && ch === "\\") return "qESC";
      if (state === "qOPEN" && ch !== "'" && ch !== "\n" && ch !== "\r") return "qCONTENT";
      if (state === "qCONTENT" && ch === "'") return "qCHAR";
      if (state === "qESC") return "qCONTENT";
      return null;
    }
  }
};

function runDFA(machine, input) {
  let state = machine.start;
  const path = [state];
  for (const ch of input) {
    const next = machine.transition(state, ch);
    if (!next) return { accepted: false, state, path, failedOn: ch };
    state = next;
    path.push(state);
  }
  return { accepted: machine.accepting.has(state), state, path };
}

function analyze(source) {
  const tokens = [], errors = [], symbols = new Map();
  let i = 0, line = 1, column = 1;

  const peek = (offset = 0) => source[i + offset] ?? "";
  const advance = () => {
    const ch = source[i++];
    if (ch === "\n") { line++; column = 1; }
    else column++;
    return ch;
  };
  const emit = (lexeme, type, startLine, startColumn, state, trace = []) => {
    tokens.push({ lexeme, type, line: startLine, column: startColumn, state, trace });
    if (type === "Identifier") {
      if (!symbols.has(lexeme)) symbols.set(lexeme, { firstLine: startLine, count: 0, positions: [] });
      const entry = symbols.get(lexeme);
      entry.count++;
      entry.positions.push(`${startLine}:${startColumn}`);
    }
  };
  const addError = (message, startLine, startColumn) => errors.push({ message, line: startLine, column: startColumn });

  while (i < source.length) {
    if (isWhitespace(peek())) { advance(); continue; }

    const startLine = line, startColumn = column;
    const first = peek();

    // Identifier DFA (q0 -> qID; qID loops on letters/digits/_).
    if (isLetter(first)) {
      let lexeme = "", state = DFA.identifier.start, trace = [state];
      while (true) {
        const next = DFA.identifier.transition(state, peek());
        if (!next) break;
        lexeme += advance(); state = next; trace.push(state);
      }
      const type = KEYWORDS.has(lexeme) ? "Keyword" : "Identifier";
      emit(lexeme, type, startLine, startColumn, type === "Keyword" ? "qKEYWORD" : state, trace);
      continue;
    }

    // Number DFA. A dot must be followed by a digit; malformed numeric
    // continuations are consumed and reported as one malformed number.
    if (isDigit(first)) {
      let lexeme = "", state = DFA.number.start, trace = [state];
      while (true) {
        const next = DFA.number.transition(state, peek());
        if (!next) break;
        lexeme += advance(); state = next; trace.push(state);
      }
      if (state === "qDOT") {
        addError(`Malformed number '${lexeme}': decimal point must be followed by a digit`, startLine, startColumn);
        continue;
      }
      if (isLetter(peek()) || peek() === "_") {
        while (isAlphaNum(peek())) lexeme += advance();
        addError(`Malformed numeric literal '${lexeme}'`, startLine, startColumn);
        continue;
      }
      if (peek() === ".") {
        while (peek() === "." || isAlphaNum(peek())) lexeme += advance();
        addError(`Malformed numeric literal '${lexeme}'`, startLine, startColumn);
        continue;
      }
      emit(lexeme, "Number", startLine, startColumn, state, trace);
      continue;
    }

    // Comment DFAs. The slash prefix chooses line or block comment.
    if (first === "/" && peek(1) === "/") {
      let state = "q0", trace = [state];
      for (const ch of [advance(), advance()]) {
        state = DFA.lineComment.transition(state, ch) || state; trace.push(state);
      }
      while (i < source.length && peek() !== "\n") {
        const ch = advance();
        state = DFA.lineComment.transition(state, ch) || state; trace.push(state);
      }
      continue;
    }
    if (first === "/" && peek(1) === "*") {
      let state = "q0", trace = [state];
      for (const ch of [advance(), advance()]) {
        state = DFA.blockComment.transition(state, ch) || state; trace.push(state);
      }
      let closed = false;
      while (i < source.length) {
        const ch = advance();
        const next = DFA.blockComment.transition(state, ch);
        if (next) { state = next; trace.push(state); }
        if (state === "qCLOSED") { closed = true; break; }
      }
      if (!closed) addError("Unterminated block comment", startLine, startColumn);
      continue;
    }

    // String literal DFA.
    if (first === '"') {
      let lexeme = "", state = DFA.stringLiteral.start, trace = [state];
      while (i < source.length) {
        const ch = advance(); lexeme += ch;
        const next = DFA.stringLiteral.transition(state, ch);
        if (!next) break;
        state = next; trace.push(state);
        if (state === "qSTRING") break;
      }
      if (state === "qSTRING") emit(lexeme, "String", startLine, startColumn, state, trace);
      else addError("Unterminated or invalid string literal", startLine, startColumn);
      continue;
    }

    // Character literal DFA: exactly one character or one escaped character.
    if (first === "'") {
      let lexeme = "", state = DFA.characterLiteral.start, trace = [state];
      while (i < source.length) {
        const ch = advance(); lexeme += ch;
        const next = DFA.characterLiteral.transition(state, ch);
        if (!next) {
          // Recover to the closing quote or line end to avoid cascading errors.
          while (i < source.length && peek() !== "'" && peek() !== "\\n" && peek() !== "\\r") {
            lexeme += advance();
          }
          if (peek() === "'") lexeme += advance();
          state = "qINVALID";
          break;
        }
        state = next; trace.push(state);
        if (state === "qCHAR") break;
      }
      if (state === "qCHAR") emit(lexeme, "Character", startLine, startColumn, state, trace);
      else addError("Invalid or unterminated character literal (expected one character)", startLine, startColumn);
      continue;
    }

    // Operators: explicit DFA checks plus maximal munch across supported set.
    const two = source.slice(i, i + 2);
    const one = source.slice(i, i + 1);
    if (DOUBLE_OPERATORS.has(two)) {
      advance(); advance();
      const isLogical = two === "&&" || two === "||";
      const isRelational = ["==","!=","<=",">="].includes(two);
      const trace = isLogical ? runDFA(DFA.logicalOperator, two).path :
        isRelational ? runDFA(DFA.relationalOperator, two).path :
        runDFA(DFA.arithmeticOperator, two).path;
      emit(two, "Operator", startLine, startColumn, trace[trace.length - 1] || "qOP", trace);
      continue;
    }
    if (SINGLE_OPERATORS.has(one)) {
      advance();
      let trace = [];
      if (["=","<",">"].includes(one)) trace = runDFA(DFA.relationalOperator, one).path;
      else if (one === "!") trace = runDFA(DFA.logicalOperator, one).path;
      else if (["&","|"].includes(one)) trace = [ "q0", one === "&" ? "qAMP" : "qPIPE" ];
      else trace = runDFA(DFA.arithmeticOperator, one).path;
      emit(one, "Operator", startLine, startColumn, trace.length ? trace[trace.length - 1] : "qOP", trace);
      continue;
    }

    if (SEPARATORS.has(first)) {
      advance();
      emit(first, "Separator", startLine, startColumn, "qSEP", ["q0","qSEP"]);
      continue;
    }

    advance();
    addError(`Unrecognized character '${first}'`, startLine, startColumn);
  }

  return { tokens, errors, symbols };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[ch]));
}

function render(result) {
  latestTokens = result.tokens;
  document.getElementById("totalTokens").textContent = result.tokens.length;
  document.getElementById("keywordCount").textContent = result.tokens.filter(t => t.type === "Keyword").length;
  document.getElementById("identifierCount").textContent = result.tokens.filter(t => t.type === "Identifier").length;
  document.getElementById("constantCount").textContent = result.tokens.filter(t => ["Number", "String", "Character"].includes(t.type)).length;
  document.getElementById("operatorCount").textContent = result.tokens.filter(t => t.type === "Operator").length;
  document.getElementById("separatorCount").textContent = result.tokens.filter(t => t.type === "Separator").length;
  document.getElementById("errorCount").textContent = result.errors.length;

  const tokenRows = document.getElementById("tokenRows");
  tokenRows.innerHTML = result.tokens.length ? result.tokens.map((t,n) =>
    `<tr><td>${n+1}</td><td>${escapeHtml(t.lexeme)}</td><td><span class="token-badge ${t.type}">${t.type}</span></td><td>${t.line}</td><td>${t.column}</td><td>${escapeHtml(t.state)}</td></tr>`
  ).join("") : '<tr><td colspan="6" class="empty">No tokens recognized.</td></tr>';

  const symbolRows = document.getElementById("symbolRows");
  const symbols = [...result.symbols.entries()];
  symbolRows.innerHTML = symbols.length ? symbols.map(([name,info],n) =>
    `<tr><td>${n+1}</td><td>${escapeHtml(name)}</td><td>${info.firstLine}</td><td>${info.count}</td><td>${info.positions.join(", ")}</td></tr>`
  ).join("") : '<tr><td colspan="5" class="empty">No identifiers found.</td></tr>';

  const errors = document.getElementById("errors");
  errors.innerHTML = result.errors.length ? result.errors.map(e =>
    `<div class="error-item">${escapeHtml(e.message)} <strong>(line ${e.line}, column ${e.column})</strong></div>`
  ).join("") : '<p class="empty">No lexical errors found.</p>';
}

let latestTokens = [];
const source = document.getElementById("sourceCode");
function updateCount() { document.getElementById("charCount").textContent = `${source.value.length} characters`; }
source.addEventListener("input", updateCount);
document.getElementById("analyze").addEventListener("click", () => render(analyze(source.value)));
document.getElementById("clear").addEventListener("click", () => {
  source.value = ""; updateCount(); render({tokens:[],errors:[],symbols:new Map()});
});
document.getElementById("loadSample").addEventListener("click", () => {
  source.value = `int count = 12;\nfloat rate = 3.5;\nchar grade = 'A';\nif (count >= 10 && rate != 0.0) {\n    count = count + 1;\n}\n// this is a comment\n/* block comment */\n`;
  updateCount(); render(analyze(source.value));
});
document.getElementById("downloadCsv").addEventListener("click", () => {
  const rows = [["No","Lexeme","Token Type","Line","Column","DFA State"], ...latestTokens.map((t,i) => [i+1,t.lexeme,t.type,t.line,t.column,t.state])];
  const csv = rows.map(row => row.map(v => `"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "lexical_tokens.csv"; a.click(); URL.revokeObjectURL(a.href);
});

// Interactive Graphical DFA Simulator (reuses the same DFA transition functions).
const SVG_NS = "http://www.w3.org/2000/svg";

function edgeLine(x1, y1, x2, y2, r1 = 30, r2 = 31) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const sx = x1 + ux * r1, sy = y1 + uy * r1;
  const ex = x2 - ux * r2, ey = y2 - uy * r2;
  return {
    d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    mx: (sx + ex) / 2,
    my: (sy + ey) / 2
  };
}

function edgeCurve(x1, y1, x2, y2, bend, r1 = 30, r2 = 31) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const cx = (x1 + x2) / 2 + nx * bend;
  const cy = (y1 + y2) / 2 + ny * bend;
  const sdx = cx - x1, sdy = cy - y1;
  const slen = Math.hypot(sdx, sdy) || 1;
  const sx = x1 + (sdx / slen) * r1, sy = y1 + (sdy / slen) * r1;
  const edx = x2 - cx, edy = y2 - cy;
  const elen = Math.hypot(edx, edy) || 1;
  const ex = x2 - (edx / elen) * r2, ey = y2 - (edy / elen) * r2;
  return {
    d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    mx: 0.25 * sx + 0.5 * cx + 0.25 * ex,
    my: 0.25 * sy + 0.5 * cy + 0.25 * ey
  };
}

function selfLoop(x, y, side = "top") {
  const dir = side === "bottom" ? 1 : -1;
  const sx = x - 14, sy = y + dir * 25;
  const ex = x + 14, ey = y + dir * 27;
  const c1x = x - 48, c1y = y + dir * 88;
  const c2x = x + 48, c2y = y + dir * 88;
  return {
    d: `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`,
    mx: x,
    my: y + dir * 80
  };
}

const SIMULATOR_MODELS = {
  identifier: {
    title: "Identifier DFA",
    description: "Starts with a letter or underscore (q0 → qID), then loops on letters, digits, or underscores.",
    machine: DFA.identifier,
    defaultInput: "total25",
    presets: [
      { label: "total25", value: "total25", valid: true },
      { label: "_count_1", value: "_count_1", valid: true },
      { label: "9bad", value: "9bad", valid: false }
    ],
    viewBox: "0 0 760 225",
    states: [
      { id: "q0", x: 215, y: 132, start: true, accept: false },
      { id: "qID", x: 495, y: 132, start: false, accept: true }
    ],
    edges: [
      { from: "q0", to: "qID", label: "letter, _", type: "line", labelDy: -16 },
      { from: "qID", to: "qID", label: "letter, digit, _", type: "loop", side: "top", labelDy: -4 }
    ]
  },
  number: {
    title: "Integer / Decimal DFA",
    description: "Accepts integer digits at qINT, or transitions via '.' to qDOT and requires at least one digit to reach qDEC.",
    machine: DFA.number,
    defaultInput: "10.5",
    presets: [
      { label: "25", value: "25", valid: true },
      { label: "10.5", value: "10.5", valid: true },
      { label: "12.", value: "12.", valid: false },
      { label: ".5", value: ".5", valid: false }
    ],
    viewBox: "0 0 760 225",
    states: [
      { id: "q0", x: 130, y: 132, start: true, accept: false },
      { id: "qINT", x: 300, y: 132, start: false, accept: true },
      { id: "qDOT", x: 470, y: 132, start: false, accept: false },
      { id: "qDEC", x: 640, y: 132, start: false, accept: true }
    ],
    edges: [
      { from: "q0", to: "qINT", label: "digit", type: "line", labelDy: -16 },
      { from: "qINT", to: "qINT", label: "digit", type: "loop", side: "top", labelDy: -4 },
      { from: "qINT", to: "qDOT", label: ".", type: "line", labelDy: -16 },
      { from: "qDOT", to: "qDEC", label: "digit", type: "line", labelDy: -16 },
      { from: "qDEC", to: "qDEC", label: "digit", type: "loop", side: "top", labelDy: -4 }
    ]
  },
  relop: {
    title: "Relational Operator DFA",
    description: "Recognizes =, ==, !=, <, <=, >, and >=. Note that '!' alone stops in non-accepting qNOT.",
    machine: DFA.relationalOperator,
    defaultInput: ">=",
    presets: [
      { label: ">=", value: ">=", valid: true },
      { label: "!=", value: "!=", valid: true },
      { label: "<", value: "<", valid: true },
      { label: "!", value: "!", valid: false }
    ],
    viewBox: "0 0 760 350",
    states: [
      { id: "q0", x: 150, y: 175, start: true, accept: false },
      { id: "qASSIGN", x: 380, y: 52, start: false, accept: true },
      { id: "qNOT", x: 380, y: 134, start: false, accept: false },
      { id: "qLT", x: 380, y: 216, start: false, accept: true },
      { id: "qGT", x: 380, y: 298, start: false, accept: true },
      { id: "qEQ", x: 605, y: 52, start: false, accept: true },
      { id: "qNE", x: 605, y: 134, start: false, accept: true },
      { id: "qLE", x: 605, y: 216, start: false, accept: true },
      { id: "qGE", x: 605, y: 298, start: false, accept: true }
    ],
    edges: [
      { from: "q0", to: "qASSIGN", label: "=", type: "line" },
      { from: "q0", to: "qNOT", label: "!", type: "line" },
      { from: "q0", to: "qLT", label: "<", type: "line" },
      { from: "q0", to: "qGT", label: ">", type: "line" },
      { from: "qASSIGN", to: "qEQ", label: "=", type: "line", labelDy: -15 },
      { from: "qNOT", to: "qNE", label: "=", type: "line", labelDy: -15 },
      { from: "qLT", to: "qLE", label: "=", type: "line", labelDy: -15 },
      { from: "qGT", to: "qGE", label: "=", type: "line", labelDy: -15 }
    ]
  },
  logical: {
    title: "Logical Operator DFA",
    description: "Recognizes two-character && (qAND) and || (qOR), plus single-character ! (qBANG).",
    machine: DFA.logicalOperator,
    defaultInput: "&&",
    presets: [
      { label: "&&", value: "&&", valid: true },
      { label: "||", value: "||", valid: true },
      { label: "!", value: "!", valid: true },
      { label: "&", value: "&", valid: false }
    ],
    viewBox: "0 0 760 280",
    states: [
      { id: "q0", x: 165, y: 140, start: true, accept: false },
      { id: "qAMP", x: 385, y: 58, start: false, accept: false },
      { id: "qPIPE", x: 385, y: 140, start: false, accept: false },
      { id: "qBANG", x: 385, y: 222, start: false, accept: true },
      { id: "qAND", x: 600, y: 58, start: false, accept: true },
      { id: "qOR", x: 600, y: 140, start: false, accept: true }
    ],
    edges: [
      { from: "q0", to: "qAMP", label: "&", type: "line" },
      { from: "q0", to: "qPIPE", label: "|", type: "line", labelDy: -15 },
      { from: "q0", to: "qBANG", label: "!", type: "line" },
      { from: "qAMP", to: "qAND", label: "&", type: "line", labelDy: -15 },
      { from: "qPIPE", to: "qOR", label: "|", type: "line", labelDy: -15 }
    ]
  },
  comment: {
    title: "Comment DFA",
    description: "Branches after '/' into line comments (// ... in qLINE) or block comments (/* ... */ closing in qCLOSED).",
    machine: DFA.comment,
    defaultInput: "/* ok */",
    presets: [
      { label: "/* ok */", value: "/* ok */", valid: true },
      { label: "// note", value: "// note", valid: true },
      { label: "/***/", value: "/***/", valid: true },
      { label: "/* open", value: "/* open", valid: false }
    ],
    viewBox: "0 0 760 325",
    states: [
      { id: "q0", x: 115, y: 155, start: true, accept: false },
      { id: "qSLASH", x: 245, y: 155, start: false, accept: false },
      { id: "qLINE", x: 420, y: 98, start: false, accept: true },
      { id: "qBODY", x: 395, y: 215, start: false, accept: false },
      { id: "qSTAR", x: 545, y: 215, start: false, accept: false },
      { id: "qCLOSED", x: 690, y: 215, start: false, accept: true }
    ],
    edges: [
      { from: "q0", to: "qSLASH", label: "/", type: "line", labelDy: -15 },
      { from: "qSLASH", to: "qLINE", label: "/", type: "line" },
      { from: "qLINE", to: "qLINE", label: "not \\n", type: "loop", side: "top", labelDy: -4 },
      { from: "qSLASH", to: "qBODY", label: "*", type: "line" },
      { from: "qBODY", to: "qBODY", label: "not *", type: "loop", side: "bottom", labelDy: 6 },
      { from: "qBODY", to: "qSTAR", label: "*", type: "line", labelDy: 14 },
      { from: "qSTAR", to: "qSTAR", label: "*", type: "loop", side: "top", labelDy: -4 },
      { from: "qSTAR", to: "qBODY", label: "not *, /", type: "curve", bend: 44, labelDy: -14 },
      { from: "qSTAR", to: "qCLOSED", label: "/", type: "line", labelDy: -15 }
    ]
  },
  string: {
    title: "String Literal DFA",
    description: "Opens on '\"' into qOPEN, handles escape sequences via qESC, and accepts on closing '\"' at qSTRING.",
    machine: DFA.stringLiteral,
    defaultInput: "\"hi\\n\"",
    presets: [
      { label: "\"hi\\n\"", value: "\"hi\\n\"", valid: true },
      { label: "\"abc\"", value: "\"abc\"", valid: true },
      { label: "\"open", value: "\"open", valid: false }
    ],
    viewBox: "0 0 760 305",
    states: [
      { id: "q0", x: 140, y: 140, start: true, accept: false },
      { id: "qOPEN", x: 360, y: 140, start: false, accept: false },
      { id: "qESC", x: 360, y: 250, start: false, accept: false },
      { id: "qSTRING", x: 595, y: 140, start: false, accept: true }
    ],
    edges: [
      { from: "q0", to: "qOPEN", label: "\"", type: "line", labelDy: -16 },
      { from: "qOPEN", to: "qOPEN", label: "not \", \\, \\n", type: "loop", side: "top", labelDy: -4 },
      { from: "qOPEN", to: "qESC", label: "\\", type: "curve", bend: 56 },
      { from: "qESC", to: "qOPEN", label: "any char", type: "curve", bend: 56 },
      { from: "qOPEN", to: "qSTRING", label: "\"", type: "line", labelDy: -16 }
    ]
  },
  char: {
    title: "Character Literal DFA",
    description: "Accepts exactly one character (or one escaped character via qESC) inside single quotes.",
    machine: DFA.characterLiteral,
    defaultInput: "'\\n'",
    presets: [
      { label: "'A'", value: "'A'", valid: true },
      { label: "'\\n'", value: "'\\n'", valid: true },
      { label: "'ab'", value: "'ab'", valid: false },
      { label: "''", value: "''", valid: false }
    ],
    viewBox: "0 0 760 275",
    states: [
      { id: "q0", x: 120, y: 105, start: true, accept: false },
      { id: "qOPEN", x: 280, y: 105, start: false, accept: false },
      { id: "qESC", x: 380, y: 222, start: false, accept: false },
      { id: "qCONTENT", x: 480, y: 105, start: false, accept: false },
      { id: "qCHAR", x: 645, y: 105, start: false, accept: true }
    ],
    edges: [
      { from: "q0", to: "qOPEN", label: "'", type: "line", labelDy: -16 },
      { from: "qOPEN", to: "qCONTENT", label: "not ', \\, \\n", type: "line", labelDy: -16 },
      { from: "qOPEN", to: "qESC", label: "\\", type: "line" },
      { from: "qESC", to: "qCONTENT", label: "any char", type: "line" },
      { from: "qCONTENT", to: "qCHAR", label: "'", type: "line", labelDy: -16 }
    ]
  }
};

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function buildSimulationSteps(machine, input) {
  const chars = Array.from(input);
  let state = machine.start;
  const steps = [{
    step: 0,
    charIndex: -1,
    ch: null,
    fromState: null,
    toState: state,
    edgeId: null,
    failed: false,
    acceptedSoFar: machine.accepting.has(state)
  }];

  for (let idx = 0; idx < chars.length; idx++) {
    const ch = chars[idx];
    const next = machine.transition(state, ch);
    if (!next) {
      steps.push({
        step: idx + 1,
        charIndex: idx,
        ch,
        fromState: state,
        toState: null,
        edgeId: null,
        failed: true,
        acceptedSoFar: false
      });
      break;
    }
    const fromState = state;
    state = next;
    steps.push({
      step: idx + 1,
      charIndex: idx,
      ch,
      fromState,
      toState: state,
      edgeId: `${fromState}->${state}`,
      failed: false,
      acceptedSoFar: machine.accepting.has(state)
    });
  }
  return { chars, steps };
}

function formatCharDisplay(ch) {
  if (ch === " ") return "␣";
  if (ch === "\t") return "⇥";
  if (ch === "\n") return "↵";
  if (ch === "\r") return "⏎";
  return ch;
}

function formatCharLabel(ch) {
  if (ch === " ") return "' ' (space)";
  if (ch === "\t") return "'\\t'";
  if (ch === "\n") return "'\\n'";
  return `'${ch}'`;
}

(function initSimulator() {
  const svg = document.getElementById("simSvg");
  const tabsWrap = document.getElementById("simTabs");
  const descEl = document.getElementById("simDescription");
  const presetsEl = document.getElementById("simPresets");
  const inputEl = document.getElementById("dfaInput");
  const playPauseEl = document.getElementById("simPlayPause");
  const prevEl = document.getElementById("simPrev");
  const nextEl = document.getElementById("simNext");
  const resetEl = document.getElementById("simReset");
  const speedEl = document.getElementById("simSpeed");
  const tapeEl = document.getElementById("simTape");
  const stepInfoEl = document.getElementById("simStepInfo");
  const readoutEl = document.getElementById("dfaTrace");
  const pathTrailEl = document.getElementById("simPathTrail");
  const badgeEl = document.getElementById("simStatusBadge");

  if (!svg || !tabsWrap || !inputEl) return;

  let activeKey = "identifier";
  let simData = { chars: [], steps: [] };
  let currentStep = 0;
  let playing = false;
  let timerId = null;
  let rafId = null;

  function stopPlayback() {
    playing = false;
    if (timerId) { clearTimeout(timerId); timerId = null; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    const dot = svg.querySelector("#simTokenDot");
    if (dot) dot.setAttribute("hidden", "true");
    playPauseEl.textContent = "▶ Animate";
  }

  function renderDiagram(model) {
    svg.innerHTML = "";
    svg.setAttribute("viewBox", model.viewBox);
    svg.setAttribute("aria-label", `${model.title} interactive state diagram`);

    const defs = svgEl("defs");
    const markerSpecs = [
      { id: "sim-arr-default", color: "#4f6a96" },
      { id: "sim-arr-visited", color: "#5bb2a3" },
      { id: "sim-arr-active", color: "#ffd166" },
      { id: "sim-arr-start", color: "#76e0c1" }
    ];
    for (const m of markerSpecs) {
      const marker = svgEl("marker", {
        id: m.id, markerWidth: 9, markerHeight: 9, refX: 7.5, refY: 4.5, orient: "auto", markerUnits: "userSpaceOnUse"
      });
      marker.appendChild(svgEl("path", { d: "M0,1 L8,4.5 L0,8", fill: "none", stroke: m.color, "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      defs.appendChild(marker);
    }
    svg.appendChild(defs);

    const stateMap = new Map(model.states.map(s => [s.id, s]));
    const startState = model.states.find(s => s.start);
    if (startState) {
      const startLabel = svgEl("text", { x: startState.x - 94, y: startState.y + 4, class: "sim-start-label" });
      startLabel.textContent = "START";
      svg.appendChild(startLabel);
      svg.appendChild(svgEl("path", {
        d: `M ${(startState.x - 52).toFixed(1)} ${startState.y} L ${(startState.x - 31).toFixed(1)} ${startState.y}`,
        class: "sim-start-arrow",
        "marker-end": "url(#sim-arr-start)"
      }));
    }

    const edgesLayer = svgEl("g", { class: "sim-edges-layer" });
    const labelsLayer = svgEl("g", { class: "sim-labels-layer" });

    for (const edge of model.edges) {
      const from = stateMap.get(edge.from);
      const to = stateMap.get(edge.to);
      if (!from || !to) continue;

      let geom;
      if (edge.type === "loop") geom = selfLoop(from.x, from.y, edge.side || "top");
      else if (edge.type === "curve") geom = edgeCurve(from.x, from.y, to.x, to.y, edge.bend || 40);
      else geom = edgeLine(from.x, from.y, to.x, to.y);

      const edgeId = `${edge.from}->${edge.to}`;
      const pathEl = svgEl("path", {
        d: geom.d,
        class: "sim-edge",
        "data-edge-id": edgeId,
        "marker-end": "url(#sim-arr-default)"
      });
      edgesLayer.appendChild(pathEl);

      const lx = geom.mx + (edge.labelDx || 0);
      const ly = geom.my + (edge.labelDy || 0);
      const pillW = Math.max(22, edge.label.length * 6.8 + 12);
      const pillH = 18;
      const pill = svgEl("rect", {
        x: (lx - pillW / 2).toFixed(1),
        y: (ly - pillH / 2).toFixed(1),
        width: pillW.toFixed(1),
        height: pillH,
        rx: 5,
        class: "sim-edge-pill",
        "data-edge-pill": edgeId
      });
      const text = svgEl("text", {
        x: lx.toFixed(1),
        y: ly.toFixed(1),
        class: "sim-edge-label",
        "data-edge-label": edgeId
      });
      text.textContent = edge.label;
      labelsLayer.appendChild(pill);
      labelsLayer.appendChild(text);
    }

    svg.appendChild(edgesLayer);
    svg.appendChild(labelsLayer);

    const statesLayer = svgEl("g", { class: "sim-states-layer" });
    for (const s of model.states) {
      const g = svgEl("g", { class: "sim-state-group", "data-state-id": s.id });
      g.appendChild(svgEl("circle", {
        cx: s.x, cy: s.y, r: 28,
        class: s.accept ? "sim-state accept" : "sim-state"
      }));
      if (s.accept) {
        g.appendChild(svgEl("circle", { cx: s.x, cy: s.y, r: 22, class: "sim-state-inner" }));
      }
      const txt = svgEl("text", { x: s.x, y: s.y, class: "sim-state-text" });
      txt.textContent = s.id;
      g.appendChild(txt);
      statesLayer.appendChild(g);
    }
    svg.appendChild(statesLayer);

    const dot = svgEl("circle", { id: "simTokenDot", class: "sim-token-dot", r: 5.5, cx: 0, cy: 0, hidden: "true" });
    svg.appendChild(dot);
  }

  function renderPresets(model) {
    presetsEl.innerHTML = '<span class="sim-preset-label">Samples:</span>';
    for (const preset of model.presets) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = preset.valid ? "sim-preset" : "sim-preset bad";
      btn.textContent = preset.label;
      btn.title = preset.valid ? "Valid sample (click to animate)" : "Invalid sample (click to animate rejection)";
      btn.addEventListener("click", () => {
        inputEl.value = preset.value;
        rebuildSimulation();
        startPlayback();
      });
      presetsEl.appendChild(btn);
    }
  }

  function renderTape() {
    const { chars, steps } = simData;
    const stepObj = steps[currentStep] || steps[0];
    tapeEl.innerHTML = "";

    const startCell = document.createElement("button");
    startCell.type = "button";
    startCell.className = `tape-cell start-cell${currentStep === 0 ? " is-current" : " is-done"}`;
    startCell.innerHTML = "<span>q0</span><small>start</small>";
    startCell.addEventListener("click", () => jumpToStep(0));
    tapeEl.appendChild(startCell);

    if (!chars.length) {
      const empty = document.createElement("span");
      empty.className = "sim-tape-label";
      empty.style.marginLeft = "8px";
      empty.textContent = "(empty input)";
      tapeEl.appendChild(empty);
      return;
    }

    chars.forEach((ch, idx) => {
      const cell = document.createElement("button");
      cell.type = "button";
      const targetStep = idx + 1;
      const isReachable = targetStep < steps.length;
      const classes = ["tape-cell"];

      if (stepObj.failed && stepObj.charIndex === idx) classes.push("is-fail");
      else if (currentStep === targetStep) classes.push("is-current");
      else if (currentStep > targetStep && isReachable) classes.push("is-done");

      cell.className = classes.join(" ");
      cell.disabled = !isReachable;
      cell.innerHTML = `<span>${escapeHtml(formatCharDisplay(ch))}</span><small>#${idx}</small>`;
      cell.title = isReachable ? `Jump to step ${targetStep} (${formatCharLabel(ch)})` : "Unreached (rejected earlier)";
      if (isReachable) cell.addEventListener("click", () => jumpToStep(targetStep));
      tapeEl.appendChild(cell);
    });
  }

  function renderPathTrail() {
    const { steps } = simData;
    pathTrailEl.innerHTML = "";
    steps.forEach((s, idx) => {
      if (idx > 0) {
        const arrow = document.createElement("span");
        arrow.className = "path-arrow";
        arrow.textContent = `—(${formatCharDisplay(s.ch)})→`;
        pathTrailEl.appendChild(arrow);
      }
      const pill = document.createElement("button");
      pill.type = "button";
      const cls = ["path-pill"];
      if (idx === currentStep) cls.push("is-active");
      if (s.failed) cls.push("is-reject");
      else if (idx === steps.length - 1 && s.acceptedSoFar && !steps[steps.length - 1].failed) cls.push("is-accept");
      pill.className = cls.join(" ");
      pill.textContent = s.failed ? "∅ REJECT" : s.toState;
      pill.addEventListener("click", () => jumpToStep(idx));
      pathTrailEl.appendChild(pill);
    });
  }

  function updateVisualState() {
    const model = SIMULATOR_MODELS[activeKey];
    const { chars, steps } = simData;
    const stepObj = steps[currentStep] || steps[0];
    const isFinalStep = currentStep === steps.length - 1;

    const visitedStates = new Set();
    const visitedEdges = new Set();
    for (let k = 0; k <= currentStep; k++) {
      const s = steps[k];
      if (s.toState) visitedStates.add(s.toState);
      if (s.edgeId) visitedEdges.add(s.edgeId);
    }

    svg.querySelectorAll(".sim-state-group").forEach(g => {
      const id = g.getAttribute("data-state-id");
      g.classList.remove("is-visited", "is-active", "is-accepted", "is-rejected");
      if (visitedStates.has(id)) g.classList.add("is-visited");
      const activeId = stepObj.failed ? stepObj.fromState : stepObj.toState;
      if (id === activeId) {
        if (stepObj.failed) g.classList.add("is-rejected");
        else if (isFinalStep && stepObj.acceptedSoFar) g.classList.add("is-accepted");
        else if (isFinalStep && !stepObj.acceptedSoFar) g.classList.add("is-rejected");
        else g.classList.add("is-active");
      }
    });

    svg.querySelectorAll(".sim-edge").forEach(p => {
      const eid = p.getAttribute("data-edge-id");
      p.classList.remove("is-visited", "is-active");
      if (eid === stepObj.edgeId) {
        p.classList.add("is-active");
        p.setAttribute("marker-end", "url(#sim-arr-active)");
      } else if (visitedEdges.has(eid)) {
        p.classList.add("is-visited");
        p.setAttribute("marker-end", "url(#sim-arr-visited)");
      } else {
        p.setAttribute("marker-end", "url(#sim-arr-default)");
      }
    });

    svg.querySelectorAll(".sim-edge-pill").forEach(el => {
      el.classList.toggle("is-active", el.getAttribute("data-edge-pill") === stepObj.edgeId);
    });
    svg.querySelectorAll(".sim-edge-label").forEach(el => {
      el.classList.toggle("is-active", el.getAttribute("data-edge-label") === stepObj.edgeId);
    });

    const totalPossible = Math.max(steps.length - 1, chars.length);
    stepInfoEl.textContent = `Step ${currentStep} / ${totalPossible}`;

    readoutEl.classList.remove("invalid", "pending");
    badgeEl.className = "sim-badge";

    if (currentStep === 0 && chars.length > 0 && !isFinalStep) {
      readoutEl.classList.add("pending");
      readoutEl.textContent = `Ready at start state ${model.machine.start}. Press Animate or Step to process ${chars.length} character${chars.length === 1 ? "" : "s"}.`;
      badgeEl.textContent = playing ? "ANIMATING" : "READY";
      if (playing) badgeEl.classList.add("animating");
    } else if (chars.length === 0) {
      readoutEl.classList.add("invalid");
      readoutEl.textContent = `Input is empty. Remains in non-accepting start state ${model.machine.start} → NOT ACCEPTED.`;
      badgeEl.textContent = "REJECTED";
      badgeEl.classList.add("rejected");
    } else if (stepObj.failed) {
      readoutEl.classList.add("invalid");
      readoutEl.textContent = `Step ${currentStep}: δ(${stepObj.fromState}, ${formatCharLabel(stepObj.ch)}) → ∅ | REJECTED (no valid transition from ${stepObj.fromState}).`;
      badgeEl.textContent = "REJECTED";
      badgeEl.classList.add("rejected");
    } else if (!isFinalStep) {
      readoutEl.classList.add("pending");
      readoutEl.textContent = `Step ${currentStep}: δ(${stepObj.fromState}, ${formatCharLabel(stepObj.ch)}) → ${stepObj.toState} (${stepObj.acceptedSoFar ? "accepting if input ends here" : "non-accepting"})`;
      badgeEl.textContent = playing ? "ANIMATING" : "STEPPING";
      badgeEl.classList.add("animating");
    } else if (stepObj.acceptedSoFar) {
      readoutEl.textContent = `Step ${currentStep}: δ(${stepObj.fromState}, ${formatCharLabel(stepObj.ch)}) → ${stepObj.toState} | ACCEPTED by ${model.title}!`;
      badgeEl.textContent = "ACCEPTED";
      badgeEl.classList.add("accepted");
    } else {
      readoutEl.classList.add("invalid");
      readoutEl.textContent = `Step ${currentStep}: δ(${stepObj.fromState}, ${formatCharLabel(stepObj.ch)}) → ${stepObj.toState} | NOT ACCEPTED (ended in non-accepting state ${stepObj.toState}).`;
      badgeEl.textContent = "NOT ACCEPTED";
      badgeEl.classList.add("rejected");
    }

    prevEl.disabled = currentStep <= 0;
    nextEl.disabled = currentStep >= steps.length - 1;

    renderTape();
    renderPathTrail();
  }

  function animateTokenAlongEdge(edgeId, duration) {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    const dot = svg.querySelector("#simTokenDot");
    const pathEl = edgeId ? svg.querySelector(`.sim-edge[data-edge-id="${edgeId}"]`) : null;
    if (!dot || !pathEl || typeof pathEl.getTotalLength !== "function") {
      if (dot) dot.setAttribute("hidden", "true");
      return;
    }
    const totalLen = pathEl.getTotalLength();
    if (!totalLen) return;
    dot.removeAttribute("hidden");
    const animMs = Math.min(340, Math.max(140, duration * 0.65));
    const startTime = performance.now();

    function frame(now) {
      const t = Math.min(1, (now - startTime) / animMs);
      const eased = 1 - Math.pow(1 - t, 2);
      const pt = pathEl.getPointAtLength(eased * totalLen);
      dot.setAttribute("cx", pt.x.toFixed(1));
      dot.setAttribute("cy", pt.y.toFixed(1));
      if (t < 1) {
        rafId = requestAnimationFrame(frame);
      } else {
        dot.setAttribute("hidden", "true");
        rafId = null;
      }
    }
    rafId = requestAnimationFrame(frame);
  }

  function jumpToStep(stepIdx) {
    stopPlayback();
    currentStep = Math.max(0, Math.min(simData.steps.length - 1, stepIdx));
    updateVisualState();
  }

  function rebuildSimulation() {
    stopPlayback();
    const model = SIMULATOR_MODELS[activeKey];
    simData = buildSimulationSteps(model.machine, inputEl.value);
    currentStep = 0;
    updateVisualState();
  }

  function scheduleNextStep(firstDelayMs = null) {
    if (!playing) return;
    const delay = Number(speedEl.value) || 550;
    const waitMs = firstDelayMs !== null ? firstDelayMs : delay;
    if (currentStep >= simData.steps.length - 1) {
      stopPlayback();
      updateVisualState();
      return;
    }
    timerId = setTimeout(() => {
      if (!playing) return;
      currentStep++;
      const stepObj = simData.steps[currentStep];
      updateVisualState();
      if (stepObj && stepObj.edgeId) animateTokenAlongEdge(stepObj.edgeId, delay);
      scheduleNextStep();
    }, waitMs);
  }

  function startPlayback() {
    if (simData.steps.length <= 1) {
      updateVisualState();
      return;
    }
    if (currentStep >= simData.steps.length - 1) currentStep = 0;
    stopPlayback();
    playing = true;
    playPauseEl.textContent = "⏸ Pause";
    updateVisualState();
    const delay = Number(speedEl.value) || 550;
    scheduleNextStep(currentStep === 0 ? Math.min(180, delay) : delay);
  }

  function selectRecognizer(key, autoAnimate = false) {
    if (!SIMULATOR_MODELS[key]) return;
    activeKey = key;
    const model = SIMULATOR_MODELS[key];

    tabsWrap.querySelectorAll(".sim-tab").forEach(tab => {
      const isSelected = tab.getAttribute("data-dfa") === key;
      tab.classList.toggle("active", isSelected);
      tab.setAttribute("aria-selected", String(isSelected));
    });

    descEl.textContent = model.description;
    inputEl.value = model.defaultInput;
    renderDiagram(model);
    renderPresets(model);
    rebuildSimulation();
    if (autoAnimate) startPlayback();
  }

  tabsWrap.addEventListener("click", e => {
    const tab = e.target.closest(".sim-tab");
    if (!tab) return;
    selectRecognizer(tab.getAttribute("data-dfa"), false);
  });

  inputEl.addEventListener("input", rebuildSimulation);
  inputEl.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      e.preventDefault();
      rebuildSimulation();
      startPlayback();
    }
  });

  playPauseEl.addEventListener("click", () => {
    if (playing) {
      stopPlayback();
      updateVisualState();
    } else {
      startPlayback();
    }
  });

  prevEl.addEventListener("click", () => jumpToStep(currentStep - 1));
  nextEl.addEventListener("click", () => {
    stopPlayback();
    if (currentStep < simData.steps.length - 1) {
      currentStep++;
      const stepObj = simData.steps[currentStep];
      updateVisualState();
      if (stepObj && stepObj.edgeId) animateTokenAlongEdge(stepObj.edgeId, 380);
    }
  });
  resetEl.addEventListener("click", () => jumpToStep(0));

  selectRecognizer("identifier", false);
})();

updateCount();
