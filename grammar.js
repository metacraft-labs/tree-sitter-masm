/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

// Tree-sitter grammar for Miden Assembly (MASM).
//
// MASM is a stack-based assembly language for the Miden VM.
// Reference: https://0xpolygonmiden.github.io/miden-vm/user_docs/assembly/main.html
//
// This grammar focuses on structural parsing: procedure boundaries,
// control flow blocks, constant declarations, use statements, and
// instructions with their dot-separated parameters.

// Keywords that must not be parsed as instruction opcodes.
const KEYWORDS = [
  "begin",
  "end",
  "proc",
  "export",
  "use",
  "const",
  "if",
  "else",
  "while",
  "repeat",
  "true",
];

module.exports = grammar({
  name: "masm",

  extras: ($) => [/\s/, $.comment],

  word: ($) => $.identifier,

  // Ensure structured blocks win over flat instruction parsing.
  conflicts: ($) => [],

  rules: {
    // ---------------------------------------------------------------
    // Top-level program
    // ---------------------------------------------------------------
    source_file: ($) =>
      repeat(
        choice(
          $.use_statement,
          $.const_declaration,
          $.procedure_definition,
          $.export_definition,
          $.begin_block,
        ),
      ),

    // ---------------------------------------------------------------
    // Comments
    // ---------------------------------------------------------------
    // Single-line comments starting with `#`.
    // We must be careful not to consume `#` that is part of a doc
    // comment or other token; a simple regex suffices here.
    comment: (_) => token(seq("#", /.*/)),

    // ---------------------------------------------------------------
    // Use / import statements
    // ---------------------------------------------------------------
    // `use miden::core::crypto::hashes::blake3`
    use_statement: ($) => seq("use", $.module_path),

    // Module paths use `::` as separator.
    module_path: ($) =>
      seq($.identifier, repeat(seq("::", $.identifier))),

    // ---------------------------------------------------------------
    // Constants
    // ---------------------------------------------------------------
    // `const.MY_CONST=42` or `const.HEX_VAL=0xFF`
    const_declaration: ($) =>
      seq("const", ".", $.const_name, "=", $.value),

    const_name: (_) => /[A-Z_][A-Z0-9_]*/,

    // ---------------------------------------------------------------
    // Procedure definitions
    // ---------------------------------------------------------------
    // `proc.name` or `proc.name.n` where n = number of locals
    procedure_definition: ($) =>
      seq(
        "proc",
        ".",
        field("name", $.identifier),
        optional(seq(".", field("locals", $.integer))),
        field("body", $.body),
        "end",
      ),

    // `export.name` — public procedure
    export_definition: ($) =>
      seq(
        "export",
        ".",
        field("name", $.identifier),
        optional(seq(".", field("locals", $.integer))),
        field("body", $.body),
        "end",
      ),

    // ---------------------------------------------------------------
    // Begin block (main entry point)
    // ---------------------------------------------------------------
    begin_block: ($) => seq("begin", field("body", $.body), "end"),

    // ---------------------------------------------------------------
    // Body: a sequence of statements inside a block
    // ---------------------------------------------------------------
    body: ($) => repeat1($._statement),

    _statement: ($) =>
      choice(
        $.if_block,
        $.while_block,
        $.repeat_block,
        $.instruction,
      ),

    // ---------------------------------------------------------------
    // Control flow
    // ---------------------------------------------------------------
    if_block: ($) =>
      seq(
        "if",
        ".",
        "true",
        field("then", $.body),
        optional(seq("else", field("else", $.body))),
        "end",
      ),

    while_block: ($) =>
      seq("while", ".", "true", field("body", $.body), "end"),

    repeat_block: ($) =>
      seq(
        "repeat",
        ".",
        field("count", $.integer),
        field("body", $.body),
        "end",
      ),

    // ---------------------------------------------------------------
    // Instructions
    // ---------------------------------------------------------------
    // Instructions are the core of MASM. They come in several forms:
    //   - Simple:           `add`, `drop`, `dup`, `swap`
    //   - Dot-parameterized: `push.42`, `dup.3`, `loc_store.0`
    //   - Procedure calls:  `exec.other_proc`, `call.other_proc`
    //   - Multi-dot:        `exec.module::proc`
    //
    // Rather than enumerating every instruction, we use a general
    // pattern that captures the opcode and optional dot-separated
    // arguments. This keeps the grammar simple and forward-compatible.
    instruction: ($) =>
      seq(
        field("opcode", alias($.identifier, $.opcode)),
        repeat(seq(".", field("operand", $._operand))),
      ),

    _operand: ($) =>
      choice(
        $.value,
        $.identifier,
        $.module_path_operand,
      ),

    // Operands that look like module paths: `module::proc`
    // Used in `exec.module::proc` style calls.
    module_path_operand: ($) =>
      seq($.identifier, repeat1(seq("::", $.identifier))),

    // ---------------------------------------------------------------
    // Literals and identifiers
    // ---------------------------------------------------------------
    value: ($) => choice($.integer, $.hex_value),

    integer: (_) => /[0-9]+/,

    hex_value: (_) => /0x[0-9a-fA-F]+/,

    // General identifier: procedure names, local names, etc.
    identifier: (_) => /[a-zA-Z_][a-zA-Z0-9_]*/,
  },
});
