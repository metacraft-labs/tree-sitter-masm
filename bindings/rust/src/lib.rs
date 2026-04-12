//! Miden Assembly (MASM) grammar for tree-sitter.

use tree_sitter_language::LanguageFn;

extern "C" {
    fn tree_sitter_masm() -> *const ();
}

/// The tree-sitter [`LanguageFn`] for MASM.
pub const LANGUAGE: LanguageFn = unsafe { LanguageFn::from_raw(tree_sitter_masm) };

/// Returns the tree-sitter Language for MASM.
#[must_use]
pub fn language() -> tree_sitter::Language {
    LANGUAGE.into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn loads_language() {
        let _ = language();
    }
}
