/** Google Maps URLs work in a browser and can also open the installed app. */
export function googleMapsSearchUrl(query: string) {
  return "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query });
}
