/** Clockwise from the top. */
export const numbers = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** Official radii in millimetres: bulls, treble ring, double ring. */
export const radii = [6.35, 15.9, 99, 107, 162, 170] as const;
export const point = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return (radius * Math.sin(angle)).toFixed(1) + " " + (-radius * Math.cos(angle)).toFixed(1);
};
export const ring = (inner: number, outer: number, from: number, to: number) =>
  `M${point(outer, from)}A${outer} ${outer} 0 0 1 ${point(outer, to)}L${point(inner, to)}A${inner} ${inner} 0 0 0 ${point(inner, from)}Z`;
