const palettes = {
  terminal: {
    badge: '#0b171b',
    fur: '#21483c',
    outline: '#71e7b6',
    ear: '#69b7d2',
    chart: '#86edbf',
    accent: '#f3c46b',
    eyes: '#f2f7f3',
    whiskers: '#a8c9bc',
  },
  midnight: {
    badge: '#17152a',
    fur: '#302949',
    outline: '#c0a7ff',
    ear: '#8eb9f7',
    chart: '#c5a5ff',
    accent: '#ffd18a',
    eyes: '#f7f4ff',
    whiskers: '#c4bfdc',
  },
  light: {
    badge: '#e8f3ed',
    fur: '#cde5d7',
    outline: '#157a58',
    ear: '#4d7f9e',
    chart: '#178866',
    accent: '#b77637',
    eyes: '#253b32',
    whiskers: '#54756a',
  },
  brown: {
    badge: '#f4e8d8',
    fur: '#e6ccb1',
    outline: '#946543',
    ear: '#b67d5b',
    chart: '#9c6544',
    accent: '#b77a4b',
    eyes: '#4a382c',
    whiskers: '#92745c',
  },
  pink: {
    badge: '#f9e7ef',
    fur: '#f2cede',
    outline: '#ad557c',
    ear: '#9873b0',
    chart: '#b75483',
    accent: '#c77c59',
    eyes: '#4b2d3d',
    whiskers: '#9b7185',
  },
}

export function getBrandIconDataUri(theme = 'terminal') {
  const colors = palettes[theme] || palettes.terminal
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
<defs><linearGradient id="badge" x1="8" y1="5" x2="56" y2="59" gradientUnits="userSpaceOnUse"><stop stop-color="${colors.badge}"/><stop offset="1" stop-color="${colors.badge}"/></linearGradient><linearGradient id="fur" x1="15" y1="13" x2="49" y2="54" gradientUnits="userSpaceOnUse"><stop stop-color="${colors.fur}"/><stop offset="1" stop-color="${colors.badge}"/></linearGradient></defs>
<rect x="2" y="2" width="60" height="60" rx="18" fill="url(#badge)" stroke="${colors.outline}" stroke-width="1.5"/>
<path d="m12.7 25.8 2.6-14.2 12 8.3a19.2 19.2 0 0 1 9.4 0l12-8.3 2.6 14.2c2.7 3.2 4.1 7.1 3.7 11.6-.8 10.1-9.2 16.4-23 16.4S9.8 47.5 9 37.4c-.4-4.5 1-8.4 3.7-11.6Z" fill="url(#fur)" stroke="${colors.outline}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>
<path d="m17 16.1 7.7 5.2m22.3-5.2-7.7 5.2" fill="none" stroke="${colors.ear}" stroke-linecap="round" stroke-width="1.5"/>
<path d="m24 29 4.4-2.6 3.6 1.1 7.8-5.2" fill="none" stroke="${colors.chart}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"/>
<circle cx="39.8" cy="22.3" r="1.7" fill="${colors.accent}"/>
<circle cx="25" cy="36.5" r="2" fill="${colors.eyes}"/><circle cx="39" cy="36.5" r="2" fill="${colors.eyes}"/>
<path d="m29.5 42.5 2.5 2 2.5-2-2.5-1.6-2.5 1.6Z" fill="${colors.accent}"/>
<path d="M32 44.5c-1 2.5-3.2 2.8-4.5 1.2m4.5-1.2c1 2.5 3.2 2.8 4.5 1.2M16 38l6 1.5M15.5 43l6.5-.5m27-4.5-6 1.5m6.5 3-6.5-.5" fill="none" stroke="${colors.whiskers}" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2"/>
</svg>`

  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
