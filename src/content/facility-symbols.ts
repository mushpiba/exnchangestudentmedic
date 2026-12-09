// Shared 24-unit pictograms for the directory, category controls and both map providers.
export const FACILITY_SYMBOLS = {
  hospital: { ink: "#245b73", path: "M3 21h18M5 21V7h5V3h9v18M13 7h3m-1.5-1.5v3M8 11v1m0 3v1m5-5h2m-2 3h2m-2 7v-4h3v4" },
  clinic: { ink: "#146f68", path: "M4 4v4a5 5 0 0 0 10 0V4M4 4h2m6 0h2M9 13v2a5 5 0 0 0 10 0v-2m0-5a2.5 2.5 0 1 0 .01 0Z" },
  pharmacy: { ink: "#156e58", path: "m5 11 6-6a5.65 5.65 0 0 1 8 8l-6 6a5.65 5.65 0 0 1-8-8ZM8 8l8 8" },
  dentist: { ink: "#3d627e", path: "M12 5c-3-2.5-7-2-7.6 2-.7 3.6 1.1 6.5 1.9 10.4.6 3.7 2.8 4.4 3.5 1 .6-3.1 1.1-5.1 2.2-5.1s1.6 2 2.2 5.1c.7 3.4 2.9 2.7 3.5-1 .8-3.9 2.6-6.8 1.9-10.4-.6-4-4.6-4.5-7.6-2Zm0 0 2.5 1.5" },
  kmed: { ink: "#62652e", path: "M3 12h17a8.5 8.5 0 0 1-17 0Zm4 9h9m-4-9c.1-5.4 3-8.3 8-9-.3 4.6-3.1 7.7-8 9Z" },
  public: { ink: "#425d78", path: "m3 8 9-5 9 5H3Zm2 12h14M3 22h18M6 11v6m12-6v6m-8-4h4m-2-2v4" },
  school: { ink: "#465f72", path: "m2 9 10-5 10 5-10 5L2 9Zm4 2v5c3 3 9 3 12 0v-5m4-2v7" },
  er: { ink: "#b42318", path: "M5 17h14v4H5zM7 17v-5a5 5 0 0 1 10 0v5M12 2v2M3 6l2 2m14 0 2-2M1.5 12H4m16 0h2.5" },
} as const;

export type FacilitySymbol = keyof typeof FACILITY_SYMBOLS;

const iconUrls = new Map<FacilitySymbol, string>();
export function markerIconUrl(kind: FacilitySymbol) {
  let url = iconUrls.get(kind);
  if (!url) {
    const { ink, path } = FACILITY_SYMBOLS[kind];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="${ink}" stroke="white" stroke-width="2"/><path transform="translate(5.5 5.5) scale(.875)" d="${path}" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    url = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
    iconUrls.set(kind, url);
  }
  return url;
}
