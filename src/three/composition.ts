// Camera coordinates are scene units. Keep phone and tablet art direction
// independent of the desktop wordmark overlap.
export const compositions = {
  phone: {
    fov: 48, dpr: 1.35,
    camera: [3, 2, 16.6], target: [0, -0.35, 0],
    entryZ: 17.3, sideRadius: 8.5, sideTargetZ: 16.3, followRadius: 6.5,
    sideDuration: 1.1, rate: 0.88,
  },
  tablet: {
    fov: 42, dpr: 1.75,
    camera: [3.6, 2.7, 12.4], target: [-1.05, -0.15, 0],
    entryZ: 16.5, sideRadius: 8, sideTargetZ: 15, followRadius: 8,
    sideDuration: 0.9, rate: 1,
  },
  desktop: {
    fov: 38, dpr: 1.75,
    camera: [4.6, 3.6, 13.9], target: [-3.75, 0.85, 0],
    entryZ: 17, sideRadius: 8, sideTargetZ: 15, followRadius: 8,
    sideDuration: 0.9, rate: 1,
  },
} as const;

export function compositionFor(width: number, height: number) {
  if (width < 700) return compositions.phone;
  if (width < 1100 && height > width) return compositions.tablet;
  // The board keeps its place near the right edge however wide the frame is.
  const { desktop } = compositions;
  return { ...desktop, target: [(desktop.target[0] * width) / height / 1.6, desktop.target[1], 0] };
}
