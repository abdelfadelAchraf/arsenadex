# ADR 0001 · Custom SVG board and canvas snapshots

**Decision.** Use a typed SVG board with KaTeX labels and canvas crops. Keep the rendering boundary separate from state and commands.

**Options.** Excalidraw offers a tested editor, pointer tools, and ready-made shapes. Its scene model would need an adapter for ownership, mathematical labels, graph overlays, and revision-linked observations. Custom SVG lets each board element map directly to a domain type, supports document coordinates, and makes targeted overlays predictable. It places input accuracy, selection, zoom, and history on the team.

**Validation.** The first passing browser demo must draw a stroke, render a KaTeX equation, show an error annotation, and keep a plotted quadratic. Validate cropped handwriting with the actual device. Revisit the editor choice if stylus input or image alignment interferes with the correction loop. [Excalidraw embedding](https://plus.excalidraw.com/docs/sdk/excalidraw/integration)
