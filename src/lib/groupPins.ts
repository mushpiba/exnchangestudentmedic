/** Group close entrances without dropping any of their tenants. Radius is in km. */
export function groupPins<T extends { lat: number; lng: number }>(places: T[], radius: number): T[][] {
  if (!radius) return places.map((p) => [p]);
  const groups: T[][] = [];
  for (const p of places) {
    const scale = Math.cos(p.lat * Math.PI / 180);
    const group = groups.find(([q]) => Math.hypot(q.lat - p.lat, (q.lng - p.lng) * scale) * 111 < radius);
    if (group) group.push(p);
    else groups.push([p]);
  }
  return groups;
}
