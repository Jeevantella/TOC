# Lexical Analyzer Using Finite Automata

**Course:** BCS503 – Theory of Computation  
**Assignment:** 2  
**Platform:** HTML, CSS and JavaScript (runs in a browser; no installation or server required)

## Run the application
1. Extract the ZIP file.
2. Open `index.html` in Chrome, Edge or Firefox.
3. Enter source code or click **Load sample**.
4. Click **Analyze source code**.
5. Review the token table, symbol table and lexical errors. Use **Download CSV** to export tokens.

## Implemented token classes
- Keywords (a configurable C-like keyword set)
- Identifiers
- Integer and decimal numbers
- Arithmetic, relational, logical, assignment and other operators
- Separators / punctuation
- Whitespace and `//` and `/* ... */` comments are skipped
- Invalid characters and unterminated block comments are reported

## TOC connection
The scanner uses deterministic, character-by-character finite-state recognition:
- Identifier DFA: `q0 -> qID`, accepting; loops on letters, digits and `_`.
- Number DFA: `q0 -> qINT`, accepting; optional decimal transition `qINT -> qDOT -> qDEC`, accepting only after a digit.
- Operators use maximal munch (longest matching operator), with accepting states for one- and two-character operators.
- Comment recognition uses the slash prefix to branch into line-comment and block-comment handling.

The application is a teaching lexer for a defined C-like subset, not a complete C compiler. The keyword list and token rules can be extended.


## DFA diagrams in the application
The application includes labelled SVG state diagrams for identifier, integer/decimal, relational-operator and comment recognition. Start arrows and accepting states are visually distinguished. The DFA State-trace demonstration lets the user test an identifier, number or relational operator and view the state path and acceptance result.

Scope note: this is a C-like teaching lexer, not a complete C compiler. The diagrams and trace panel describe the supported subset. The relational-operator recognizer uses longest-match selection.


## Updated implementation notes
- Explicit DFA transition functions and accepting-state sets are defined in `script.js`.
- Identifier, integer/decimal, relational operator, logical operator, line-comment, block-comment, string-literal and character-literal recognition use named state transitions.
- The scanner records line and column positions, reports malformed numeric literals, unterminated comments and invalid characters.
- The symbol table records first line, occurrence count and all observed line:column positions.
- The interactive trace uses the same transition functions as the scanner for identifiers, numbers, relational operators and logical operators.
- The supported language is a documented C-like subset, not the complete C language. Preprocessor directives, hexadecimal numbers and scientific notation are not currently supported.


## Verification and limitations
The project has been syntax-checked and the scanner core has been exercised with test inputs for valid declarations, decimal values, multi-character operators, comments, invalid characters, malformed numeric literals, string/character literals, unterminated strings/comments, arithmetic operators and source positions.

Known scope limitations to disclose in the report:
- This is a C-like subset, not a full C/C++ lexer.
- Preprocessor directives, hexadecimal and scientific-notation numbers are not implemented.
- The `&` and `|` single-character bitwise operators are tokenized, while `&&` and `||` are recognized by the logical DFA.
- Comments are skipped and are not emitted as tokens.
