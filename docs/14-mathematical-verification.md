# Mathematical verification

The parser accepts one variable x, integers, decimals, parentheses, linear operations, and division by nonzero constants. It normalizes arithmetic signs and computes affine coefficients over exact rational numbers. It compares complete solution sets, including identities and contradictions. It also checks whether a constant-only calculation is true. Ambiguous adjacency after division, such as `1/2x`, requires explicit parentheses or multiplication. For example, `3x+5=14 → 3x=14+5` changes the solution and triggers a sign hint.

Quadratic walkthroughs are a visualization path. The linear verifier does not grade quadratic transformations. Extend the grammar only with dedicated domain tests and a clear interpretation of undefined operations.
