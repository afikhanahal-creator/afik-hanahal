// Afik Hanahal's own icon family for the admin — drawn after the AH mark: thin straight strokes, square ends, sharp corners,
// and the mark's horizontal rule as a "ground line" under everything that stands on land (a house, a building, a plot, a chart).
// 24-unit grid, currentColor, so every icon follows the text colour of the light / dark theme. Replaces the generic icon font
// (react-icons) in the navigation and the emoji used as interface (menus, empty states, chips, notices).
import { memo } from 'react'

const G = 'M2.75 20.5h18.5' // the ground line
const SHAPES = {
  // ── screens ──
  home: <><path d={G}/><path d="M5.5 20.5V10.25L12 4.75l6.5 5.5V20.5"/><path d="M10 20.5v-5.25h4v5.25"/></>,
  people: <><path d="M9 11.25a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5Z"/><path d="M3 19.75c.45-3.2 2.85-5.25 6-5.25s5.55 2.05 6 5.25"/><path d="M15.25 5a3.1 3.1 0 0 1 0 6"/><path d="M17.25 14.75c2.05.55 3.35 2.3 3.75 5"/></>,
  person: <><path d="M12 11.25a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Z"/><path d="M4.75 20.25c.55-3.9 3.45-6.25 7.25-6.25s6.7 2.35 7.25 6.25"/></>,
  funnel: <><path d="M3.75 4.75h16.5l-6.25 7.5v5.5l-4 2.5v-8z"/></>,
  chat: <><path d="M3.75 4.75h16.5v11.5h-8.5l-5 4v-4h-3z"/><path d="M8 9.25h8M8 12.25h5"/></>,
  inbox: <><path d="M3.75 13.25 6.25 4.75h11.5l2.5 8.5v6.5H3.75z"/><path d="M3.75 13.25h5l1.25 2.5h4l1.25-2.5h5"/></>,
  live: <><path d={G}/><path d="M6.5 20.5V4.75h11V20.5"/><path d="m9.25 12.25 2 2 3.5-4"/></>,
  building: <><path d={G}/><path d="M5 20.5V4.25h9V20.5"/><path d="M14 9.75h5V20.5"/><path d="M8 8h3M8 11.5h3M8 15h3M16.5 13.5v.01M16.5 16.5v.01"/></>,
  intake: <><path d="M6 5.25h12V20.5H6z"/><path d="M9.25 3.5h5.5v3.25h-5.5z"/><path d="M9 11h6M9 14h6M9 17h3.5"/></>,
  calendar: <><path d="M3.75 6h16.5v14.25H3.75z"/><path d="M3.75 10h16.5"/><path d="M8 3.5v4.5M16 3.5v4.5"/><path d="M8 13.5h3v3H8z"/></>,
  sign: <><path d="M6 3.5h8.5L18 7v13.5H6z"/><path d="M14.5 3.5V7H18"/><path d="M8.75 10.5h6.5M8.75 13h4.5"/><path d="M8.5 17.5c.8-1.4 1.6-1.4 2.1 0s1.4 1.4 2.1 0 1.3-1 1.9 0"/></>,
  layout: <><path d="M3.75 4.75h16.5v14.5H3.75z"/><path d="M3.75 8.75h16.5"/><path d="M9.25 8.75v10.5"/></>,
  land: <><path d="M3.75 4.75h16.5v14.5H3.75z"/><path d="m3.75 16.25 5-5 4 4 2.5-2.5 5 4.25"/><path d="M15.5 9.25v.01"/></>,
  film: <><path d="M3.25 6.25h12.5v11.5H3.25z"/><path d="m15.75 10.25 5-3v9.5l-5-3"/></>,
  flow: <><path d="M3.75 4.25h6.5v5h-6.5zM13.75 14.75h6.5v5h-6.5z"/><path d="M7 9.25v3.75h10v1.75"/></>,
  bars: <><path d={G}/><path d="M6 20.5v-6M10 20.5V9M14 20.5v-8.5M18 20.5V4.75"/></>,
  seo: <><path d="M10.25 17a6.75 6.75 0 1 0 0-13.5 6.75 6.75 0 0 0 0 13.5Z"/><path d="m15.25 15.25 5.25 5.25"/><path d="m7 12 2.25-2.25 1.75 1.75 2.5-2.75"/></>,
  gauge: <><path d={G}/><path d="M3.75 16.75a8.25 8.25 0 1 1 16.5 0"/><path d="m12 16.75 4-5"/></>,
  key: <><path d="M8.25 15.75a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M12.25 11.75h8.5M18.25 11.75v3M15.75 11.75v2"/></>,
  hash: <><path d="M9.5 3.75 7.75 20.25M16.25 3.75 14.5 20.25M4.25 8.75h16M3.75 15.25h16"/></>,
  sliders: <><path d="M3.75 7h9M17.75 7h2.5M3.75 17h2.5M11.25 17h9"/><path d="M12.75 4.75h5v4.5h-5zM6.25 14.75h5v4.5h-5z"/></>,
  grid: <><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></>,
  // ── actions ──
  search: <><path d="M10.5 17.25a6.75 6.75 0 1 0 0-13.5 6.75 6.75 0 0 0 0 13.5Z"/><path d="m15.5 15.5 5 5"/></>,
  sun: <><path d="M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/><path d="M12 2.75v2M12 19.25v2M2.75 12h2M19.25 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/></>,
  moon: <path d="M19.75 14.5A8 8 0 0 1 9.5 4.25a8 8 0 1 0 10.25 10.25Z"/>,
  globe: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="M3.25 12h17.5"/><path d="M12 3.25c2.4 2.4 3.6 5.3 3.6 8.75S14.4 18.35 12 20.75c-2.4-2.4-3.6-5.3-3.6-8.75S9.6 5.65 12 3.25Z"/></>,
  share: <><path d="M12 15.25V3.75"/><path d="m7.75 8 4.25-4.25L16.25 8"/><path d="M5.25 11.75v8.5h13.5v-8.5"/></>,
  logout: <><path d="M9.75 4.25H4.25v15.5h5.5"/><path d="M15.25 7.75 19.5 12l-4.25 4.25"/><path d="M19.5 12H9"/></>,
  download: <><path d="M12 3.75v11.5"/><path d="M7.75 11 12 15.25 16.25 11"/><path d={G}/></>,
  x: <path d="M6 6l12 12M18 6 6 18"/>,
  check: <path d="m4.75 12.75 4.5 4.5 10-10.5"/>,
  plus: <path d="M12 4.75v14.5M4.75 12h14.5"/>,
  minus: <path d="M4.75 12h14.5"/>,
  bell: <><path d="M6.25 16.75V10.5a5.75 5.75 0 0 1 11.5 0v6.25l1.5 1.5H4.75z"/><path d="M10 20.5h4"/></>,
  bellOff: <><path d="M17.75 12.5v-2a5.75 5.75 0 0 0-9.4-4.45"/><path d="M6.25 9.5v7.25l-1.5 1.5h13"/><path d="M10 20.5h4"/><path d="m3.75 3.75 16.5 16.5"/></>,
  alert: <><path d="M12 3.75 21 19.75H3z"/><path d="M12 9.75v4.5M12 17v.01"/></>,
  info: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="M12 11v5.5M12 7.75v.01"/></>,
  wifiOff: <><path d="M3 8.75a13.5 13.5 0 0 1 5.25-2.85M12 5.5a13.5 13.5 0 0 1 9 3.25"/><path d="M6.25 12.25a8.5 8.5 0 0 1 5.75-2.25M16.5 11.25a8.5 8.5 0 0 1 1.25 1"/><path d="M9.5 15.75a4 4 0 0 1 5 0"/><path d="M12 19.25v.01"/><path d="m3.75 3.75 16.5 16.5"/></>,
  camera: <><path d="M3.75 7.25h4l1.75-2.5h5l1.75 2.5h4V19H3.75z"/><path d="M12 16a3.25 3.25 0 1 0 0-6.5 3.25 3.25 0 0 0 0 6.5Z"/></>,
  phone: <path d="M5 3.75h3.75l1.75 4.5-2.25 1.5a11 11 0 0 0 6 6l1.5-2.25 4.5 1.75V19a1.75 1.75 0 0 1-1.75 1.75C10.25 20.25 3.75 13.75 3.25 5.5A1.75 1.75 0 0 1 5 3.75Z"/>,
  phoneOk: <><path d="M5 3.75h3.75l1.75 4.5-2.25 1.5a11 11 0 0 0 6 6l1.5-2.25 4.5 1.75V19a1.75 1.75 0 0 1-1.75 1.75C10.25 20.25 3.75 13.75 3.25 5.5A1.75 1.75 0 0 1 5 3.75Z"/><path d="m14.25 6.25 1.75 1.75 3.75-4"/></>,
  phoneOff: <><path d="M5 3.75h3.75l1.75 4.5-2.25 1.5a11 11 0 0 0 6 6l1.5-2.25 4.5 1.75V19a1.75 1.75 0 0 1-1.75 1.75C10.25 20.25 3.75 13.75 3.25 5.5A1.75 1.75 0 0 1 5 3.75Z"/><path d="m15 3.75 5 5M20 3.75l-5 5"/></>,
  phoneBack: <><path d="M5 3.75h3.75l1.75 4.5-2.25 1.5a11 11 0 0 0 6 6l1.5-2.25 4.5 1.75V19a1.75 1.75 0 0 1-1.75 1.75C10.25 20.25 3.75 13.75 3.25 5.5A1.75 1.75 0 0 1 5 3.75Z"/><path d="M20.25 6.25h-6M16.5 3.75l-2.5 2.5 2.5 2.5"/></>,
  ban: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="m5.75 5.75 12.5 12.5"/></>,
  note: <><path d="M5 3.75h14v16.5H5z"/><path d="M8.25 8.25h7.5M8.25 11.75h7.5M8.25 15.25h4.5"/></>,
  pencil: <><path d="M15.5 4.25 19.75 8.5 8.5 19.75H4.25V15.5z"/><path d="m13 6.75 4.25 4.25"/></>,
  link: <><path d="M10.25 13.75a4 4 0 0 0 5.65 0l3-3a4 4 0 0 0-5.65-5.65l-1.25 1.25"/><path d="M13.75 10.25a4 4 0 0 0-5.65 0l-3 3a4 4 0 0 0 5.65 5.65l1.25-1.25"/></>,
  trash: <><path d="M3.75 6.25h16.5"/><path d="M6 6.25 7 20.25h10l1-14"/><path d="M9.25 6.25V3.75h5.5v2.5"/><path d="M10 10.25v6M14 10.25v6"/></>,
  copy: <><path d="M8.25 8.25h11.5v12H8.25z"/><path d="M15.75 8.25V3.75H4.25v12h4"/></>,
  bolt: <path d="M13.25 2.75 4.75 13.75h6.5l-1 7.5 8.5-11h-6.5z"/>,
  megaphone: <><path d="M3.75 9.25h3.5l9.5-5v15.5l-9.5-5h-3.5z"/><path d="M7.25 14.75 8.75 20h3"/><path d="M19.75 9.5v5"/></>,
  map: <><path d="m3.75 6 5-2.25 6.5 2.5 5-2.25v14l-5 2.25-6.5-2.5-5 2.25z"/><path d="M8.75 3.75v14M15.25 6.25v14"/></>,
  ruler: <><path d="m3.5 15.75 12.25-12.25 4.75 4.75L8.25 20.5z"/><path d="m7.75 11.5 2 2M10.5 8.75l1.25 1.25M13.25 6l2 2"/></>,
  pin: <><path d="M12 21s-6.5-6-6.5-11.25a6.5 6.5 0 0 1 13 0C18.5 15 12 21 12 21Z"/><path d="M12 12a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5Z"/></>,
  clock: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="M12 7v5.25l3.5 2"/></>,
  mail: <><path d="M3.25 5.75h17.5v12.5H3.25z"/><path d="m3.25 5.75 8.75 7 8.75-7"/></>,
  form: <><path d="M4.75 3.75h14.5v16.5H4.75z"/><path d="M8 8h1.5M12 8h4M8 12h1.5M12 12h4M8 16h1.5M12 16h4"/></>,
  question: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.35c-.6.25-.9.75-.9 1.4v.5M12 16.75v.01"/></>,
  spark: <><path d="M12 3.25 13.6 10.4 20.75 12l-7.15 1.6L12 20.75l-1.6-7.15L3.25 12l7.15-1.6z"/></>,
  tag: <><path d="M3.75 3.75h8l8.5 8.5-8 8-8.5-8.5z"/><path d="M8 8v.01"/></>,
  lock: <><path d="M5.25 10.75h13.5v9.5H5.25z"/><path d="M8.25 10.75V7.5a3.75 3.75 0 0 1 7.5 0v3.25"/></>,
  save: <><path d="M4.25 3.75h12.5l3 3v13.5H4.25z"/><path d="M8 3.75v5h7.5v-5"/><path d="M7.5 20.25v-6.5h9v6.5"/></>,
  image: <><path d="M3.75 4.75h16.5v14.5H3.75z"/><path d="m3.75 16.25 5-5 4 4 2.5-2.5 5 4.25"/><path d="M15.5 9.25v.01"/></>,
  file: <><path d="M6 3.5h8.5L18 7v13.5H6z"/><path d="M14.5 3.5V7H18"/></>,
  doc: <><path d="M6 3.5h8.5L18 7v13.5H6z"/><path d="M14.5 3.5V7H18"/><path d="M8.75 11h6.5M8.75 14h6.5M8.75 17h4"/></>,
  cloud: <><path d="M7 18.75a4.25 4.25 0 0 1-.4-8.48 5.75 5.75 0 0 1 11.1 1.48 3.5 3.5 0 0 1-.2 7z"/><path d="M12 11.25v5M9.75 13.5 12 11.25l2.25 2.25"/></>,
  idea: <><path d="M9 17.25h6M10 20.5h4"/><path d="M8.75 14.5a6 6 0 1 1 6.5 0c-.6.4-.75 1-.75 1.75H9.5c0-.75-.15-1.35-.75-1.75Z"/></>,
  robot: <><path d="M5.25 8.25h13.5v11H5.25z"/><path d="M12 8.25V4.75M10.75 3.75h2.5"/><path d="M9.25 12.75v.01M14.75 12.75v.01M9.5 16h5"/><path d="M3 12.25v3M21 12.25v3"/></>,
  target: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="M12 16.25a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Z"/><path d="M12 12.01v-.01"/></>,
  party: <><path d="m3.75 20.25 5-13.5 8.5 8.5z"/><path d="M14.25 3.75v2M18.25 5.75l-1.5 1.5M20.25 9.75h-2"/></>,
  hot: <><path d="M12 3.25c1 3 4.75 5.25 4.75 10a4.75 4.75 0 0 1-9.5 0c0-2.25 1-3.5 2-4.5.25 1.75 1 2.75 2 3 .25-3-.25-5.75.75-8.5Z"/></>,
  cold: <><path d="M12 2.75v18.5M3.98 7.38l16.04 9.24M3.98 16.62l16.04-9.24"/><path d="m9.5 4.25 2.5 2 2.5-2M9.5 19.75l2.5-2 2.5 2"/></>,
  arrowUp: <path d="M12 19.25V4.75M6.75 10 12 4.75 17.25 10"/>,
  arrowLeft: <path d="M19.25 12H4.75M10 6.75 4.75 12 10 17.25"/>,
  arrowRight: <path d="M4.75 12h14.5M14 6.75 19.25 12 14 17.25"/>,
  chevronLeft: <path d="m14.75 5.75-6.25 6.25 6.25 6.25"/>,
  chevronRight: <path d="m9.25 5.75 6.25 6.25-6.25 6.25"/>,
  chevronDown: <path d="m5.75 9.25 6.25 6.25 6.25-6.25"/>,
  pause: <path d="M8.25 5v14M15.75 5v14"/>,
  refresh: <><path d="M19.75 8.25A8.25 8.25 0 0 0 4.5 7.5"/><path d="M4.25 3.75v4h4"/><path d="M4.25 15.75A8.25 8.25 0 0 0 19.5 16.5"/><path d="M19.75 20.25v-4h-4"/></>,
  arrowDown: <path d="M12 4.75v14.5M6.75 14 12 19.25 17.25 14"/>,
  trend: <><path d={G}/><path d="m4.75 15.5 5-5 3.5 3.5 6-6.5"/><path d="M14.5 7.5h4.75v4.75"/></>,
  checkCircle: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="m8.25 12.25 2.5 2.5 5-5.25"/></>,
  xCircle: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="m9 9 6 6M15 9l-6 6"/></>,
  external: <><path d="M14.25 3.75h6v6"/><path d="m10.25 13.75 10-10"/><path d="M18.25 13.75v6.5H3.75V5.75h6.5"/></>,
  eye: <><path d="M2.75 12S6 5.75 12 5.75 21.25 12 21.25 12 18 18.25 12 18.25 2.75 12 2.75 12Z"/><path d="M12 14.75a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5Z"/></>,
  eyeOff: <><path d="M9.75 6.1A9.6 9.6 0 0 1 12 5.75C18 5.75 21.25 12 21.25 12a16 16 0 0 1-2.4 3.2M6.1 7.6C3.9 9.3 2.75 12 2.75 12S6 18.25 12 18.25a9.2 9.2 0 0 0 4.4-1.1"/><path d="M10 10.1a2.75 2.75 0 0 0 3.9 3.9"/><path d="m3.75 3.75 16.5 16.5"/></>,
  flag: <><path d="M5.25 20.75V3.75"/><path d="M5.25 4.25h12.5l-2.5 4.25 2.5 4.25H5.25"/></>,
  layers: <><path d="M12 3.75 21 8.5l-9 4.75L3 8.5z"/><path d="m3 12.5 9 4.75 9-4.75"/><path d="m3 16.25 9 4.75 9-4.75"/></>,
  mic: <><path d="M9.25 3.75h5.5v9.5h-5.5z"/><path d="M5.75 11.25a6.25 6.25 0 0 0 12.5 0"/><path d="M12 17.5v3.25M8.75 20.75h6.5"/></>,
  power: <><path d="M12 3.25v8.25"/><path d="M7.25 6.25a7.75 7.75 0 1 0 9.5 0"/></>,
  undo: <><path d="M4.75 9.25h10.5a4.75 4.75 0 0 1 0 9.5H9"/><path d="M8.75 5.25 4.75 9.25l4 4"/></>,
  smile: <><path d="M12 20.75a8.75 8.75 0 1 0 0-17.5 8.75 8.75 0 0 0 0 17.5Z"/><path d="M8.25 14.25c1 1.25 2.25 1.75 3.75 1.75s2.75-.5 3.75-1.75"/><path d="M9 9.75v.01M15 9.75v.01"/></>,
  shield: <><path d="M12 3.25 19.75 6v6c0 4.75-3.25 7.75-7.75 9-4.5-1.25-7.75-4.25-7.75-9V6z"/><path d="m8.75 12.25 2.25 2.25 4.25-4.5"/></>,
  star: <path d="m12 3.25 2.7 5.75 6.3.75-4.65 4.35 1.2 6.2L12 17.2l-5.55 3.1 1.2-6.2L3 9.75l6.3-.75z"/>,
  personCheck: <><path d="M10 11.25a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Z"/><path d="M3 20.25c.55-3.9 3.2-6.25 7-6.25 1.5 0 2.85.35 3.95 1"/><path d="m15.25 17.25 2 2 3.75-4"/></>,
  personPlus: <><path d="M10 11.25a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Z"/><path d="M3 20.25c.55-3.9 3.2-6.25 7-6.25 1.5 0 2.85.35 3.95 1"/><path d="M18.25 14.5v6M15.25 17.5h6"/></>,
  archive: <><path d="M3.25 4.25h17.5v4.5H3.25z"/><path d="M4.75 8.75v11.5h14.5V8.75"/><path d="M10 12.5h4"/></>,
  folder: <path d="M3.25 5.25h6.5l2 2.5h9v12.5H3.25z"/>,
  forward: <><path d="M19.25 9.25H8.75a4.75 4.75 0 0 0 0 9.5H15"/><path d="m15.25 5.25 4 4-4 4"/></>,
  more: <path d="M12 5.25v.01M12 12v.01M12 18.75v.01" strokeWidth="3"/>,
  moreH: <path d="M5.25 12h.01M12 12h.01M18.75 12h.01" strokeWidth="3"/>,
  upload: <><path d="M12 15.25V3.75"/><path d="M7.75 8 12 3.75 16.25 8"/><path d={G}/></>,
  zoomIn: <><path d="M10.5 17.25a6.75 6.75 0 1 0 0-13.5 6.75 6.75 0 0 0 0 13.5Z"/><path d="m15.5 15.5 5 5M10.5 7.75v5.5M7.75 10.5h5.5"/></>,
  zoomOut: <><path d="M10.5 17.25a6.75 6.75 0 1 0 0-13.5 6.75 6.75 0 0 0 0 13.5Z"/><path d="m15.5 15.5 5 5M7.75 10.5h5.5"/></>,
  table: <><path d="M3.75 4.75h16.5v14.5H3.75z"/><path d="M3.75 9.5h16.5M3.75 14.25h16.5M9.5 9.5v9.75"/></>,
  monitor: <><path d="M3.25 4.75h17.5v11.5H3.25z"/><path d="M9 20.25h6M12 16.25v4"/></>,
  server: <><path d="M4.25 4.25h15.5v6.5H4.25zM4.25 13.25h15.5v6.5H4.25z"/><path d="M7.5 7.5h.01M7.5 16.5h.01"/></>,
  play: <path d="M7 4.75v14.5l11.5-7.25z"/>,
  send: <><path d="m20.75 3.25-17.5 7.25 7 3 3 7z"/><path d="m10.25 13.5 10.5-10.25"/></>,
  waiting: <><path d="M6.75 3.75h10.5M6.75 20.25h10.5"/><path d="M7.75 3.75c0 4.5 4.25 4.75 4.25 8.25s-4.25 3.75-4.25 8.25M16.25 3.75c0 4.5-4.25 4.75-4.25 8.25s4.25 3.75 4.25 8.25"/></>,
}

export const BRAND_ICON_NAMES = Object.keys(SHAPES)

/** <BIcon name="building" size={18}/> — one of Afik Hanahal's own icons (unknown names fall back to "note") */
export const BIcon = memo(function BIcon({ name, size = 18, sw = 1.6, style, title, className }) {
  const shape = SHAPES[name] || SHAPES.note
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="square" strokeLinejoin="miter" strokeMiterlimit={10}
      aria-hidden={title ? undefined : true} role={title ? 'img' : undefined} focusable="false" className={className}
      style={{ flex: 'none', display: 'block', ...style }}>
      {title && <title>{title}</title>}
      {shape}
    </svg>
  )
})

// A component with the icon-font's shape (`<item.Icon size={18}/>`) for code that takes an icon component (the navigation)
const cache = {}
export function bi(name) {
  if (!cache[name]) { const C = ({ size = 18, style, className }) => <BIcon name={name} size={size} style={style} className={className}/>; C.displayName = `BIcon(${name})`; cache[name] = C }
  return cache[name]
}

/** An icon on a framed tile — the brand's way to mark a section, a KPI or an empty state (no colour blob, a hairline frame) */
export function BrandTile({ name, size = 40, tone = 'var(--au-brand-text)', radius, iconSize, style }) {
  const r = radius ?? Math.round(size * 0.28)
  return (
    <span aria-hidden="true" className="b-tile" style={{ width: size, height: size, borderRadius: r, color: tone, '--b-tone': tone, ...style }}>
      <BIcon name={name} size={iconSize || Math.round(size * 0.5)}/>
    </span>
  )
}

/** The empty state of a list: a large framed icon, a line and an optional hint */
export function BrandEmpty({ name = 'note', title, hint, children, tone }) {
  return (
    <div className="b-empty">
      <BrandTile name={name} size={64} tone={tone} iconSize={30}/>
      {title && <div className="b-empty-t">{title}</div>}
      {hint && <div className="b-empty-h">{hint}</div>}
      {children}
    </div>
  )
}

// The emoji the admin used as icons (toasts, menu labels) → the brand icon that replaces it
export const EMOJI_ICON = {
  '🔔': 'bell', '🔕': 'bellOff', '⚠': 'alert', '⚠️': 'alert', '🤖': 'robot', '🏠': 'building', '🏡': 'home', '🎯': 'target', '💬': 'chat',
  '📷': 'camera', '📄': 'doc', '📣': 'megaphone', '🔗': 'link', '🗑': 'trash', '🗑️': 'trash', '✏️': 'pencil', '⚡': 'bolt', '✍️': 'sign',
  '📝': 'note', '📞': 'phone', '✉️': 'mail', '📋': 'form', '❓': 'question', '🕐': 'clock', '⏰': 'clock', '👤': 'person', '🎉': 'party',
  '📊': 'bars', '🗺️': 'map', '📐': 'ruler', '📍': 'pin', '💡': 'idea', '☁': 'cloud', '✨': 'spark', '🎬': 'film', '🏷️': 'tag', '🔒': 'lock',
  '💾': 'save', '🖼': 'image', '🖼️': 'image', '📎': 'file', '🎥': 'film', '📅': 'calendar', '🗒': 'note', '➜': 'arrowLeft', '✅': 'phoneOk',
  '📵': 'phoneOff', '🔁': 'phoneBack', '🚫': 'ban', '🔥': 'hot', '❄️': 'cold', '☀️': 'sun', '🌍': 'globe', '⏸': 'pause', '✉': 'mail', '🔍': 'search', '↻': 'refresh', '↺': 'refresh', '⬇': 'download', '⟳': 'refresh', '⤒': 'arrowUp', '▶': 'play', '⏱': 'waiting', '🎤': 'note', '📧': 'mail', '🧪': 'spark', '🎵': 'play',
}
/** An emoji-or-name → the brand icon (anything unknown is drawn as it is) */
export function Glyph({ icon, size = 18, style }) {
  const name = SHAPES[icon] ? icon : EMOJI_ICON[icon]
  if (name) return <BIcon name={name} size={size} style={style}/>
  return <span aria-hidden="true" style={{ fontSize: size, lineHeight: 1, ...style }}>{icon}</span>
}

const LEAD = /^(\p{Extended_Pictographic}\uFE0F?|[↻↺⟳⤒▶⏸⚠✉⬇])\s*/u
/** "📄 שכפל נכס" → the brand icon + "שכפל נכס" (text with no known leading emoji is returned as it is) */
export function IconText({ text, size = 16, gap = 8 }) {
  const str = String(text ?? '')
  const m = str.match(LEAD)
  const name = m && (EMOJI_ICON[m[1]] || EMOJI_ICON[m[1].replace(/\uFE0F$/, '')])
  if (!name) return str
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap }}><BIcon name={name} size={size}/><span>{str.slice(m[0].length)}</span></span>
}
/** The text without its leading emoji (for places that can only hold text: an <option>, a title, a notification) */
export const stripLead = t => String(t ?? '').replace(LEAD, '')

export const BRAND_ICON_CSS = `
.b-tile { flex: none; display: inline-flex; align-items: center; justify-content: center; border: 1px solid color-mix(in srgb, var(--b-tone) 26%, transparent);
  background: color-mix(in srgb, var(--b-tone) 7%, var(--au-card-solid, transparent)); }
@supports not (background: color-mix(in srgb, red 10%, white)) { .b-tile { border-color: var(--au-line2); background: rgba(var(--brand-rgb), .06); } }
.b-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 40px 16px; text-align: center; color: var(--au-text3); }
.b-empty-t { font-size: 15px; font-weight: 700; color: var(--au-text); }
.b-empty-h { font-size: 13px; color: var(--au-text3); max-width: 420px; line-height: 1.55; }
`
