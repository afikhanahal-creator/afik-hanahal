// The four numbers of the homepage: the app starts from these until the live ones arrive (/api/stats), and the static first screen
// (lib/home-page.js) prints them.
export const DEFAULT_STATS = [
  { key: 'deals', value: 150, label: 'עסקאות הושלמו', en_label: 'Deals Completed', suffix: '+' },
  { key: 'years', value: 30, label: 'שנות ניסיון', en_label: 'Years Experience', suffix: '' },
  { key: 'clients', value: 300, label: 'לקוחות מרוצים', en_label: 'Happy Clients', suffix: '+' },
  { key: 'dunams', value: 5000, label: 'דונם שווק', en_label: 'Dunams Marketed', suffix: '+' },
]
