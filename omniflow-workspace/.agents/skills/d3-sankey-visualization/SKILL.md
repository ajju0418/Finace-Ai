---
name: d3-sankey-visualization
description: Use this skill when building the cash flow diagram using d3-sankey in Angular.
---

# D3 Sankey Implementation Rules

## When to use this skill
- When the frontend engineer is tasked with building the OmniFlow Cash Flow Visualizer.

## How to use it
1. **Data Structure:** The backend MUST provide data in a strict `{ nodes: [], links: [] }` format.
2. **Angular Integration:** Wrap the D3 logic inside an Angular directive or standalone component (``). Do not manipulate the DOM directly from the component class outside of `ngAfterViewInit`.
3. **Styling:** Use SVG gradients for the links. The color should transition from the source node's color to the target node's color to indicate flow direction.
