# Bundled word lists

## CSW2024.txt

`CSW2024.txt` is the Collins Scrabble Words 2024 lexicon, effective for
international tournament play from 1 January 2025. Collins Scrabble Words is
the current name for the lexicon formerly known as SOWPODS.

The file is the CSW24 plain-text download linked by [Scrabble New Zealand's
word-list resources](https://scrabble.org.nz/resources/internet-resources-and-word-lists/).
It contains 280,887 uppercase words, one per line, and was downloaded on
2026-12-15. The direct source page is the [CSW24 download on Google
Drive](https://drive.google.com/file/d/1Gg7E_lqho9IUA1koBb_xAMo_lHIczVWN/view).
The normalized bundled file's SHA-256 is
`7d8c3a9ae8285f4c8bfa6b30fe3f08a1946985111cd316b5f8dfa0d91fa77461`.

The list is supplied by the Collins/Mattel word-list ecosystem and may be
copyrighted. Check the applicable terms before redistributing this repository
or using it commercially.

## Definitions and lexicon metadata

The active files are intentionally word-only because the analyzer currently
needs membership checks, not definitions. The previous definition-rich
CSW2024 and NWL2023 exports are preserved in Git history for a future word
lookup, definition, part-of-speech, hook, or other lexicon-metadata feature.

The last commit containing those larger files is
[`ac834a8`](https://github.com/shawwnn/scrabble-analyzer/commit/ac834a8) (the
parent of the normalization commit). Recover them with:

```sh
git show ac834a8:server/data-dict/CSW2024.txt
git show ac834a8:server/data-dict/NWL2023.txt
```

That historical commit is the source of truth for the old definition-rich
formats; it is not used by the current loader or production build.

## NWL2023.txt

`NWL2023.txt` is the North American NASPA Word List 2023 asset already used by
the analyzer for US/Canada comparisons. It now contains 196,601 uppercase
words, one per line, without definitions because the analyzer only needs word
membership. The normalized bundled file's SHA-256 is
`120cbfa8d596baa2c17328ceed75dec91e4c6863e356004b2306b4f5190c830c`.
