// Motion rules for Weave (see the "why your UI feels cheap" checklist):
// - ease-out for things entering, leaving or responding; never ease-in
// - standard UI stays under 300ms: buttons ~150ms, dropdowns ~150-200ms, sliding pills ~200ms
// - presses scale to 0.97; popovers grow from their trigger; nothing grows from scale(0)
// - only transform and opacity move, and reduced motion keeps fades but drops travel
export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
export const SLIDE_DURATION_S = 0.2;
