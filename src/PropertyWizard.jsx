import MediaDownloadBar from './MediaDownloadBar.jsx'
import { assetFromProperty } from '../lib/asset-sync.js'
import { pricePerSqm as sqmPrice, sqmBasisText } from '../lib/price-sqm.js'
import { BIcon } from './brandIcons.jsx'
import { adminToken } from './adminAuth.js'
import { useState, useRef, useCallback, useEffect, lazy, Suspense } from 'react'
import GovMapWidget from './GovMapWidget.jsx'
import { FaWhatsapp, FaWheelchair, FaCar, FaBox, FaExpand, FaUtensils, FaDoorOpen, FaCouch, FaWind, FaHardHat, FaLeaf, FaStore, FaBed, FaMoneyBill, FaCircleNotch, FaSwimmingPool, FaWifi, FaBriefcase, FaDumbbell, FaTruck, FaBath } from 'react-icons/fa'
import { FaTimes, FaChevronRight, FaChevronLeft, FaCheck, FaCamera, FaCopy, FaSnowflake, FaBuilding, FaShieldAlt, FaSun, FaLock, FaTools, FaUserShield, FaBolt, FaHome, FaKey, FaLightbulb, FaExclamationTriangle, FaTag, FaMapMarkerAlt, FaRulerCombined, FaCalendarAlt, FaCog, FaFileAlt, FaPhone, FaLayerGroup, FaPlay, FaVideo, FaCloudUploadAlt, FaGlobe, FaSave, FaMagic, FaSyncAlt, FaUsers, FaFire } from './brandIconAdapters.jsx'
import SmartVoiceInput from './SmartVoiceInput.jsx'

// ─── Cloudinary config ── fill in your own cloud name + unsigned preset ───────
const CLOUDINARY_CLOUD  = 'your-cloud-name'    // e.g. 'dxyz123abc'
const CLOUDINARY_PRESET = 'your-upload-preset' // unsigned upload preset

const uploadToCloudinary = (file, onProgress) => new Promise((resolve, reject) => {
  const xhr = new XMLHttpRequest()
  const fd  = new FormData()
  fd.append('file', file)
  fd.append('upload_preset', CLOUDINARY_PRESET)
  xhr.upload.addEventListener('progress', e => {
    if (e.lengthComputable) onProgress?.(Math.round(e.loaded / e.total * 100))
  })
  xhr.addEventListener('load', () => {
    if (xhr.status === 200) resolve(JSON.parse(xhr.responseText))
    else reject(new Error(`Upload failed (${xhr.status})`))
  })
  xhr.addEventListener('error', () => reject(new Error('Network error')))
  xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/auto/upload`)
  xhr.send(fd)
})

// Compress image → base64 JPEG (mirrors App.jsx ImageUpload logic)
const compressImage = file => new Promise(res => {
  const reader = new FileReader()
  reader.onload = e => {
    const img = new Image()
    img.onload = () => {
      const MAX = 1000
      let w = img.width, h = img.height
      if (w > MAX) { h = Math.round(h * MAX / w); w = MAX }
      const cv = document.createElement('canvas')
      cv.width = w; cv.height = h
      cv.getContext('2d').drawImage(img, 0, 0, w, h)
      res(cv.toDataURL('image/jpeg', 0.75))
    }
    img.src = e.target.result
  }
  reader.readAsDataURL(file)
})

// Downscale + recompress a photo to a Blob BEFORE uploading to Supabase Storage.
// Phone photos are 4–8 MB at 4000px+; the site never shows them above ~1200px,
// so storing a 1600px JPEG cuts Supabase storage (and the first CDN fetch) by
// ~85% with no visible quality loss. Falls back to the original file if the
// image can't be processed (e.g. unsupported/animated formats) or barely shrinks.
const compressForUpload = (file, { max = 1600, quality = 0.82 } = {}) => new Promise(resolve => {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return resolve(file)
  }
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.onload = () => {
    URL.revokeObjectURL(url)
    try {
      let w = img.naturalWidth, h = img.naturalHeight
      if (!w || !h) return resolve(file)
      if (w > max) { h = Math.round(h * max / w); w = max }
      const cv = document.createElement('canvas')
      cv.width = w; cv.height = h
      cv.getContext('2d').drawImage(img, 0, 0, w, h)
      cv.toBlob(blob => {
        // keep the original if compression didn't actually help
        if (!blob || blob.size >= file.size) return resolve(file)
        const name = file.name.replace(/\.(png|webp|bmp|tiff?|heic|heif)$/i, '.jpg')
        resolve(new File([blob], name, { type: 'image/jpeg' }))
      }, 'image/jpeg', quality)
    } catch { resolve(file) }
  }
  img.onerror = () => { URL.revokeObjectURL(url); resolve(file) }
  img.src = url
})

// ─── Data ────────────────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, title: 'סוג עסקה' },
  { id: 2, title: 'כתובת' },
  { id: 3, title: 'פרטי נכס' },
  { id: 4, title: 'מחיר' },
  { id: 5, title: 'תיאור' },
  { id: 6, title: 'מדיה' },
  { id: 7, title: 'סיכום' },
]

const PROPERTY_TYPES = [
  'דירה', 'דירת גן', 'בית פרטי / קוטג׳', 'גג / פנטהאוז',
  'מגרש', 'דופלקס', 'דופלקס גן', 'דירת נופש', 'דו משפחתי',
  'מרתף / פרטר', 'טריפלקס', 'נחלה', 'קרקע חקלאית',
  'משרד', 'חנות', 'נכס מסחרי', 'מבנה תעשייתי', 'קרקע מסחרית',
]

const COMMERCIAL_TYPES = ['משרד', 'חנות', 'נכס מסחרי', 'מבנה תעשייתי', 'קרקע מסחרית']

const CONDITIONS = [
  { v: 'new_contractor', l: 'חדש מקבלן', d: 'לא גרו בו בכלל' },
  { v: 'new',            l: 'חדש',        d: 'נכס בן עד 10 שנים' },
  { v: 'renovated',      l: 'משופץ',      d: 'שופץ ב-5 השנים האחרונות' },
  { v: 'good',           l: 'במצב שמור',  d: 'במצב טוב, לא שופץ' },
  { v: 'needs_reno',     l: 'דרוש שיפוץ', d: 'זקוק לעבודות שיפוץ' },
]

const AMENITIES = [
  // בסיסיים
  { k: 'accessible',   l: 'גישה לנכים',       Icon: FaWheelchair },
  { k: 'ac',           l: 'מיזוג',             Icon: FaSnowflake },
  { k: 'elevator',     l: 'מעלית',             Icon: FaBuilding },
  { k: 'parking',      l: 'חניה',              Icon: FaCar },
  { k: 'storage',      l: 'מחסן',              Icon: FaBox },
  { k: 'shelter',      l: 'ממ"ד',              Icon: FaShieldAlt },
  { k: 'balcony',      l: 'מרפסת',             Icon: FaExpand },
  { k: 'roof_terrace', l: 'מרפסת גג',          Icon: FaExpand },
  // נוספים — דירות
  { k: 'master_br',    l: 'חדר הורים',         Icon: FaBed },
  { k: 'garden',       l: 'גינה פרטית',        Icon: FaLeaf },
  { k: 'pool',         l: 'בריכה',             Icon: FaSwimmingPool },
  { k: 'jacuzzi',      l: "ג'קוזי",            Icon: FaBath },
  { k: 'gym',          l: 'חדר כושר',          Icon: FaDumbbell },
  { k: 'laundry',      l: 'חדר כביסה',         Icon: FaTools },
  { k: 'lobby',        l: 'לובי',              Icon: FaDoorOpen },
  { k: 'intercom',     l: 'אינטרקום',          Icon: FaPhone },
  { k: 'doorman',      l: 'שוער / שמירה',      Icon: FaUserShield },
  // תשתיות
  { k: 'natural_gas',  l: 'גז',                Icon: FaFire },
  { k: 'solar',        l: 'דוד שמש',           Icon: FaSun },
  { k: 'boiler',       l: 'דוד חשמל',          Icon: FaBolt },
  { k: 'ev_charge',    l: 'עמדת טעינה חשמלית', Icon: FaBolt },
  { k: 'tornado_ac',   l: 'מזגן טורנדו',       Icon: FaWind },
  // אחר
  { k: 'kosher',       l: 'מטבח כשר',          Icon: FaUtensils },
  { k: 'furnished',    l: 'ריהוט',             Icon: FaCouch },
  { k: 'renovated_f',  l: 'שיפוץ',             Icon: FaTools },
  { k: 'unit',         l: 'יחידת דיור',        Icon: FaDoorOpen },
  { k: 'bars',         l: 'סורגים',            Icon: FaLock },
]

const PROJECT_AMENITIES = [
  // ליבה
  { k: 'elevator',      l: 'מעלית',             Icon: FaBuilding },
  { k: 'parking',       l: 'חניה',              Icon: FaCar },
  { k: 'underground_p', l: 'חניה תת-קרקעית',    Icon: FaCar },
  { k: 'storage',       l: 'מחסן',              Icon: FaBox },
  { k: 'shelter',       l: 'ממ"ד',              Icon: FaShieldAlt },
  { k: 'balcony',       l: 'מרפסת',             Icon: FaExpand },
  { k: 'roof_terrace',  l: 'מרפסת גג',          Icon: FaExpand },
  // שירותים משותפים
  { k: 'lobby',         l: 'לובי',              Icon: FaDoorOpen },
  { k: 'gym',           l: 'חדר כושר',          Icon: FaDumbbell },
  { k: 'pool',          l: 'בריכה',             Icon: FaSwimmingPool },
  { k: 'garden_shared', l: 'גינה משותפת',       Icon: FaLeaf },
  { k: 'security_24',   l: 'שמירה 24/7',        Icon: FaUserShield },
  { k: 'intercom',      l: 'אינטרקום',          Icon: FaPhone },
  // דירה
  { k: 'master_br',     l: 'חדר הורים',         Icon: FaBed },
  { k: 'jacuzzi',       l: "ג'קוזי",            Icon: FaBath },
  { k: 'accessible',    l: 'גישה לנכים',        Icon: FaWheelchair },
  { k: 'ac',            l: 'מיזוג',             Icon: FaSnowflake },
  // תשתיות
  { k: 'ev_charge',     l: 'עמדת טעינה חשמלית', Icon: FaBolt },
  { k: 'natural_gas',   l: 'גז',                Icon: FaFire },
  { k: 'solar',         l: 'דוד שמש',           Icon: FaSun },
]

const COMMERCIAL_AMENITIES = [
  // ליבה
  { k: 'accessible',   l: 'גישה לנכים',       Icon: FaWheelchair },
  { k: 'elevator',     l: 'מעלית',             Icon: FaBuilding },
  { k: 'freight_elev', l: 'מעלית מטען',        Icon: FaTruck },
  { k: 'parking',      l: 'חניה',              Icon: FaCar },
  { k: 'ac',           l: 'מיזוג',             Icon: FaSnowflake },
  { k: 'storage',      l: 'מחסן',              Icon: FaBox },
  { k: 'shelter',      l: 'ממ"ד',              Icon: FaShieldAlt },
  // כניסות ומרחב
  { k: 'sep_entrance', l: 'כניסה נפרדת',       Icon: FaDoorOpen },
  { k: 'lobby_c',      l: 'לובי',              Icon: FaDoorOpen },
  { k: 'yard_c',       l: 'חצר',               Icon: FaExpand },
  { k: 'truck_entry',  l: 'כניסת משאית',       Icon: FaTruck },
  // מתקנים
  { k: 'kitchenette',  l: 'מטבחון',            Icon: FaUtensils },
  { k: 'restrooms',    l: 'שירותים נפרדים',     Icon: FaUsers },
  { k: 'conf_room',    l: 'חדר ישיבות',        Icon: FaUsers },
  { k: 'server_room',  l: 'חדר שרתים',         Icon: FaWifi },
  { k: 'comm_room',    l: 'חדר תקשורת',        Icon: FaWifi },
  // אבטחה ובטיחות
  { k: 'alarm',        l: 'אזעקה',             Icon: FaExclamationTriangle },
  { k: 'cameras',      l: 'מצלמות אבטחה',      Icon: FaCamera },
  { k: 'fire_sys',     l: 'מכבה אש',           Icon: FaFire },
  { k: 'mamak',        l: 'ממק',               Icon: FaBriefcase },
  // תשתיות
  { k: 'generator',    l: 'גנרטור',            Icon: FaBolt },
  { k: 'natural_gas',  l: 'גז',                Icon: FaFire },
]

function amenityListFor(d) {
  if (d.category === 'projects') return PROJECT_AMENITIES
  if (d.category === 'commercial' || COMMERCIAL_TYPES.includes(d.propType)) return COMMERCIAL_AMENITIES
  return AMENITIES
}

const VIEWS      = ['ללא', 'ים', 'פארק', 'עיר', 'טבע']
const DIRECTIONS = ['1', '2', '3', '4']

const HE_MONTHS = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני',
                   'יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר']
const HE_DAYS   = ['א׳','ב׳','ג׳','ד׳','ה׳','ו׳','ש׳']

const WIZARD_CATEGORIES = [
  { id: 'projects',   label: 'פרויקטים בשיווק', Icon: FaHardHat },
  { id: 'apartments', label: 'דירות למכירה',     Icon: FaHome    },
  { id: 'rentals',    label: 'נכסים להשכרה',     Icon: FaKey     },
  { id: 'land',       label: 'מגרשים וקרקעות',  Icon: FaLeaf    },
  { id: 'commercial', label: 'נכסים מסחריים',    Icon: FaStore   },
]

const INIT = {
  txType: 'sale', propType: '', category: '',
  city: '', street: '', houseNum: '', floor: '', totalFloors: '',
  onPilotis: false, neighborhood: '', area: '', district: '',
  rooms: '', bathrooms: 0, parking: 0, balconies: 0,
  size: '', sqmBuilt: '', balconySqm: '', plotSqm: '', condition: '', directions: '', view: '',
  amenities: {},
  price: '', priceOnInquiry: false, entryDate: '', entryFlex: false,
  description: '',
  media: [],    // { url, name, type:'image'|'video', thumbnail? }
  contactName: '', contactPhone: '',
  gush: '', helka: '', subHelka: '', mapsUrl: '', landingPageUrl: '', youtubeUrl: '',
  logo: '',
  logoSize: 72,
  pdfs: [],  // [{name, url}] — uploaded project PDFs
  publishMode: 'publish', // 'publish' | 'draft'
}

const parsePrice = raw => raw.replace(/[^\d]/g,'').replace(/\B(?=(\d{3})+(?!\d))/g,',')

// Convert an existing published property back to wizard data for editing
export function propertyToWizardData(prop) {
  if (!prop) return null
  const streetParts = (prop.street || '').split(' ')
  const houseNum = streetParts.length > 1 ? streetParts[streetParts.length - 1] : ''
  const street   = streetParts.length > 1 ? streetParts.slice(0, -1).join(' ') : (prop.street || '')
  const images   = (prop.images || []).map(url => ({ url, name: '', type: 'image' }))
  const allVideoUrls = new Set()
  const videos = [
    ...(prop.videos || [])
      .filter(v => v && v.url && !v.url.startsWith('blob:'))
      .map(v => { allVideoUrls.add(v.url); return { url: v.url, name: 'סרטון', type: 'video', thumbnail: v.thumbnail || '' } }),
    ...(prop.videoUrl && !allVideoUrls.has(prop.videoUrl)
      ? [{ url: prop.videoUrl, name: 'סרטון', type: 'video', thumbnail: '' }]
      : []),
  ]
  const rawPrice = prop.price ? String(prop.price).replace(/[^\d]/g, '') : ''
  const priceFormatted = rawPrice ? parsePrice(rawPrice) : ''
  return {
    txType: prop.txType || 'sale',
    propType: prop.type || '',
    category: prop.category || '',
    city: prop.location || '',
    street,
    houseNum,
    floor: prop.floor || '',
    totalFloors: prop.totalFloors || '',
    onPilotis: false,
    neighborhood: prop.neighborhood || '',
    area: prop.region || '',
    district: prop.district || '',
    rooms: prop.rooms || '',
    bathrooms: prop.bathrooms ?? 0,
    parking: prop.parkingCount || (prop.parking ? 1 : 0),
    balconies: prop.balconies || 0,
    size: prop.size || '',
    sqmBuilt: prop.buildSqm || '',
    balconySqm: prop.balconySqm || '',
    plotSqm: prop.plotSqm || '',
    condition: CONDITIONS.find(c => c.l === prop.condition)?.v || '',
    directions: prop.direction || '',
    view: prop.view || '',
    amenities: {
      // Standard amenities
      accessible:  !!prop.accessible,
      ac:          !!prop.airCon,
      elevator:    !!prop.elevator,
      parking:     !!(prop.parking || prop.parkingCount > 0),
      storage:     !!prop.storage,
      shelter:     !!prop.safeRoom,
      balcony:     !!(prop.balcony || prop.balconies > 0),
      pool:        !!prop.pool,
      kosher:      !!prop.kosher,
      solar:       !!prop.solarBoiler,
      bars:        !!prop.bars,
      unit:        !!prop.unit,
      furnished:   !!prop.furnished,
      renovated_f: !!prop.renovated,
      doorman:     !!prop.doorman,
      tornado_ac:  !!prop.tornadoAC,
      boiler:      !!prop.boiler,
      // Commercial amenities
      kitchenette: !!prop.kitchenette,
      alarm:       !!prop.alarm,
      cameras:     !!prop.cameras,
      conf_room:   !!prop.conferenceRoom,
      comm_room:   !!prop.commRoom,
      mamak:       !!prop.mamak,
    },
    price: priceFormatted,
    priceOnInquiry: !prop.price,
    entryDate: prop.entryDate || '',
    entryFlex: prop.entryDate === 'גמיש',
    description: prop.description || '',
    media: [...images, ...videos],
    contactName: prop.contactName || '',
    contactPhone: prop.contactPhone || '',
    gush: prop.gush || '',
    helka: prop.helka || '',
    subHelka: prop.subHelka || '',
    mapsUrl: prop.mapsUrl || '',
    landingPageUrl: prop.landingPageUrl || '',
    youtubeUrl: '',
    logo: prop.logo || '',
    logoSize: prop.logoSize || 72,
    pdfs: prop.pdfs || [],
  }
}

// Wizard data → App.jsx property format
const inferCategory = propType => {
  if (['קרקע חקלאית','מגרש','קרקע מסחרית'].includes(propType)) return 'land'
  if (['בית פרטי / קוטג׳','דו משפחתי','נחלה'].includes(propType)) return 'projects'
  if (COMMERCIAL_TYPES.includes(propType)) return 'commercial'
  return 'apartments'
}

export function wizardToProperty(d, isDraft) {
  const amenMap = {
    // Residential
    accessible:   'accessible',
    ac:           'airCon',
    elevator:     'elevator',
    parking:      'parking',
    storage:      'storage',
    shelter:      'safeRoom',
    balcony:      'balcony',
    roof_terrace: 'roofTerrace',
    pool:         'pool',
    kosher:       'kosher',
    solar:        'solarBoiler',
    bars:         'bars',
    unit:         'unit',
    furnished:    'furnished',
    renovated_f:  'renovated',
    doorman:      'doorman',
    tornado_ac:   'tornadoAC',
    boiler:       'boiler',
    // New residential
    master_br:    'masterBedroom',
    garden:       'gardenPrivate',
    jacuzzi:      'jacuzzi',
    gym:          'gym',
    laundry:      'laundryRoom',
    lobby:        'lobby',
    intercom:     'intercom',
    natural_gas:  'naturalGas',
    ev_charge:    'evCharging',
    // Project-specific
    underground_p: 'undergroundParking',
    garden_shared: 'sharedGarden',
    security_24:   'security24',
    // Commercial
    kitchenette:  'kitchenette',
    alarm:        'alarm',
    cameras:      'cameras',
    conf_room:    'conferenceRoom',
    comm_room:    'commRoom',
    mamak:        'mamak',
    // New commercial
    freight_elev: 'freightElevator',
    sep_entrance: 'separateEntrance',
    lobby_c:      'lobby',
    yard_c:       'yard',
    truck_entry:  'truckEntry',
    restrooms:    'separateRestrooms',
    server_room:  'serverRoom',
    fire_sys:     'fireSystem',
    generator:    'generator',
  }
  const amenities = {}
  Object.entries(amenMap).forEach(([wk, ak]) => { amenities[ak] = !!d.amenities[wk] })

  const images = d.media.filter(m => m.type === 'image').map(m => m.url)
  const videoItems = d.media.filter(m => m.type === 'video')

  return {
    id: Date.now(),
    category: d.category || inferCategory(d.propType),
    title: `${d.propType}${d.rooms ? `, ${d.rooms} חד׳` : ''}${d.size ? `, ${d.size} מ"ר` : ''} - ${d.city}`,
    type: d.propType,
    txType: d.txType,
    location: d.city,
    street: [d.street, d.houseNum].filter(Boolean).join(' '),
    neighborhood: d.neighborhood || '',
    region: d.area || 'השרון',
    district: d.district || '',
    floor: d.floor || '',
    totalFloors: d.totalFloors || '',
    rooms: d.rooms || '',
    bathrooms: d.bathrooms,
    size: d.size || '',
    buildSqm: d.sqmBuilt || '',
    balconySqm: d.balconySqm || '',
    plotSqm: d.plotSqm || '',
    condition: CONDITIONS.find(c => c.v === d.condition)?.l || '',
    direction: d.directions || '',
    view: d.view || '',
    price: d.priceOnInquiry ? 0 : (d.price ? Number(d.price.replace(/,/g,'')) : 0),
    priceDisplay: d.priceOnInquiry ? 'מחיר בפנייה' : (d.price ? `₪${d.price}` : ''),
    entryDate: d.entryFlex ? 'גמיש' : d.entryDate,
    description: d.description || '',
    images,
    videos: videoItems.map(v => ({ url: v.url, thumbnail: v.thumbnail || null })),
    videoUrl: d.youtubeUrl || videoItems[0]?.url || '',
    gush: d.gush || '',
    helka: d.helka || '',
    subHelka: d.subHelka || '',
    mapsUrl: d.mapsUrl || '',
    landingPageUrl: d.landingPageUrl || '',
    logo: d.logo || '',
    logoSize: d.logoSize || 72,
    contactName: d.contactName || '',
    contactPhone: d.contactPhone || '',
    pdfs: d.pdfs || [],
    status: 'בשיווק',
    published: !isDraft,
    source: 'wizard',
    createdAt: new Date().toISOString(),
    updatedAt: Date.now(),
    ...amenities,
    parking: d.parking > 0 || !!d.amenities?.parking,
    parkingCount: d.parking,
    balcony: d.balconies > 0 || !!d.amenities?.balcony,
    balconies: d.balconies,
  }
}


// the wizard's frame (2026-12-06 — the office: "match our system, the light theme, a wider window on desktop"):
// the admin's tokens, a wide dialog with the steps as a side rail on a desktop, one sticky footer
const PW_CSS = `
.pw-root{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:20px;direction:rtl;
  background:var(--au-overlay,rgba(27,24,20,.34));-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);font-family:Rubik,Heebo,sans-serif;
  --pw-brand:var(--au-brand,#2F3A8F);--pw-brand-t:var(--au-brand-text,#2A3383);--pw-surface:var(--au-s2,#FFFFFF);--pw-card:var(--au-s3,#F9F7F2);
  --pw-input:var(--au-input,#FFFFFF);--pw-line:var(--au-line2,rgba(46,40,32,.17));--pw-text:var(--au-text,#1B1E33);--pw-muted:var(--au-text3,rgba(27,30,51,.58));
  --pw-page:var(--au-bg,#F6F4EF)}
html[data-admin-theme="dark"] .pw-root{--pw-brand:#6C77CB}
.pw-dlg{width:min(1240px,100%);height:min(940px,calc(100dvh - 40px));display:flex;flex-direction:column;background:var(--pw-surface);color:var(--pw-text);
  border:1px solid var(--au-s2-line,rgba(46,40,32,.14));border-radius:18px;box-shadow:var(--au-shadow2,0 24px 60px rgba(40,32,20,.16));overflow:hidden}
.pw-head{position:relative;display:flex;align-items:center;gap:14px;padding:16px 24px 16px;border-bottom:1px solid var(--au-line,rgba(46,40,32,.1))}
.pw-head>div:first-child{flex:1}
.pw-title{font-size:19px;font-weight:700;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pw-title-sub{font-weight:500;color:var(--pw-muted)}
.pw-sub{font-size:13px;color:var(--pw-muted);margin-top:3px}
.pw-x{flex:0 0 auto;width:40px;height:40px;border-radius:10px;border:1px solid var(--pw-line);background:transparent;color:var(--pw-text);cursor:pointer;display:grid;place-items:center;min-height:0}
.pw-x:hover{background:rgba(180,69,63,.08);border-color:rgba(180,69,63,.4);color:var(--au-red-text,#9E3A33)}
.pw-prog{position:absolute;inset-inline:0;bottom:-1px;height:2px;background:transparent}
.pw-prog span{display:block;height:100%;background:var(--pw-brand);transition:width .35s ease;margin-inline-start:0}
.pw-main{flex:1;min-height:0;display:grid;grid-template-columns:232px minmax(0,1fr)}
.pw-steps{display:flex;flex-direction:column;gap:4px;padding:18px 14px;background:var(--pw-page);border-inline-end:1px solid var(--au-line,rgba(46,40,32,.1));overflow:auto}
.pw-step{display:flex;align-items:center;gap:12px;width:100%;min-height:46px;padding:0 12px;border:0;border-radius:11px;background:transparent;color:var(--pw-muted);
  font:inherit;font-size:14.5px;font-weight:500;text-align:start;cursor:pointer;transition:background .15s,color .15s}
.pw-step:hover{background:rgba(var(--ov,46,40,32),.05);color:var(--pw-text)}
.pw-step-n{flex:0 0 auto;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;
  border:1.5px solid var(--pw-line);background:var(--pw-surface);color:var(--pw-muted)}
.pw-step.on{background:var(--pw-surface);color:var(--pw-text);font-weight:700;box-shadow:0 1px 2px rgba(40,32,20,.06),0 0 0 1px var(--au-line,rgba(46,40,32,.1))}
.pw-step.on .pw-step-n{background:var(--pw-brand);border-color:var(--pw-brand);color:#fff}
.pw-step.done{color:var(--pw-text)}
.pw-step.done .pw-step-n{background:rgba(47,138,95,.12);border-color:rgba(47,138,95,.45);color:var(--au-green-text,#2A7A52)}
.pw-body{min-height:0;overflow:auto;padding:26px 36px 30px;background:var(--pw-surface)}
.pw-inner{max-width:960px;margin:0 auto}
.pw-foot{display:flex;align-items:center;gap:10px;padding:14px 24px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--au-line,rgba(46,40,32,.1));background:var(--pw-surface)}
.pw-foot-gap{flex:1}
.pw-b1,.pw-b2,.pw-b3{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 22px;border-radius:11px;font:inherit;font-size:15px;font-weight:600;cursor:pointer;transition:filter .15s,background .15s,border-color .15s}
.pw-b1{min-width:200px;border:0;background:var(--pw-brand);color:#fff}
.pw-b1.go{background:#2F8A5F}
.pw-b1:not(:disabled):hover{filter:brightness(1.08)}
.pw-b1:disabled{background:rgba(var(--ink,27,30,51),.1);color:var(--au-text-dis,rgba(27,30,51,.36));cursor:default}
.pw-b2{border:1px solid var(--pw-line);background:transparent;color:var(--pw-text)}
.pw-b3{border:1px solid transparent;background:transparent;color:var(--pw-muted);font-size:14px;font-weight:500}
.pw-b3:hover{color:var(--pw-text);background:rgba(var(--ov,46,40,32),.05)}
.pw-b3.ok{color:var(--au-green-text,#2A7A52);border-color:rgba(47,138,95,.35);background:rgba(47,138,95,.07)}
.pw-select option{background:var(--pw-surface)!important;color:var(--pw-text)!important}
.pw-root input,.pw-root select,.pw-root textarea{color-scheme:inherit}
.pw-root input::placeholder,.pw-root textarea::placeholder{color:var(--au-text-dis,rgba(27,30,51,.36))}
@keyframes pw-spin{to{transform:rotate(360deg)}}
@keyframes spin{to{transform:rotate(360deg)}}
@media (max-width:1000px){
  .pw-main{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
  .pw-steps{flex-direction:row;gap:6px;padding:10px 14px;border-inline-end:0;border-bottom:1px solid var(--au-line,rgba(46,40,32,.1));overflow-x:auto;scrollbar-width:none}
  .pw-steps::-webkit-scrollbar{display:none}
  .pw-step{width:auto;flex:0 0 auto;min-height:38px;padding:0 12px 0 14px;font-size:13.5px;white-space:nowrap}
  .pw-step-n{width:22px;height:22px;font-size:11px}
  .pw-body{padding:20px 22px 26px}
}
@media (max-width:640px){
  .pw-root{padding:0}
  .pw-dlg{width:100%;height:100%;height:100dvh;border-radius:0;border:0}
  .pw-head{padding:12px 16px calc(12px) }
  .pw-title{font-size:17px}
  .pw-step:not(.on) .pw-step-t{display:none}
  .pw-step:not(.on){padding:0 8px}
  .pw-body{padding:16px 16px 22px}
  .pw-foot{flex-wrap:wrap;padding:10px 14px calc(10px + env(safe-area-inset-bottom));gap:8px}
  .pw-foot-gap,.pw-foot-sp{display:none}
  .pw-b1{order:-1;flex:1 1 100%;min-width:0}
  .pw-b2,.pw-b3{flex:1 1 0;min-height:42px;padding:0 10px}
}
@media (prefers-reduced-motion:reduce){.pw-prog span{transition:none}}
`

// ─── Theme tokens ─────────────────────────────────────────────────────────────

// the admin's own tokens (src/adminTheme.js), so the wizard follows the system's light / dark theme (2026-12-06);
// --pw-* are set on .pw-root (PW_CSS) with light fallbacks for a screen that has no admin theme
const P      = 'var(--pw-brand)'
const G      = '#2F8A5F'
const DARK   = 'var(--pw-input)'
const BORDER = 'var(--pw-line)'
const TEXT   = 'var(--pw-text)'
const MUTED  = 'var(--pw-muted)'
const BG_CARD = 'var(--pw-card)'
const FONT   = 'Rubik, Heebo, sans-serif'
const BG_INNER = 'var(--pw-surface)'

const fieldStyle = {
  width: '100%', padding: '13px 16px',
  background: DARK, border: `1.5px solid ${BORDER}`,
  borderRadius: 12, color: TEXT, fontSize: 15,
  fontFamily: FONT, outline: 'none',
  boxSizing: 'border-box', transition: 'border-color .2s',
}
const labelStyle = {
  display: 'block', fontSize: 13, fontWeight: 700, color: MUTED,
  marginBottom: 7, letterSpacing: '.05em', fontFamily: FONT,
}

// ─── Shared UI pieces ────────────────────────────────────────────────────────

function Label({ text, req }) {
  return <label style={labelStyle}>{text}{req && <span style={{ color: P }}> *</span>}</label>
}
function Field({ label, req, children }) {
  return (
    <div style={{ marginBottom: 15 }}>
      {label && <Label text={label} req={req} />}
      {children}
    </div>
  )
}
function Input({ label, req, ...props }) {
  return (
    <Field label={label} req={req}>
      <input style={fieldStyle} {...props}
        onFocus={e => e.target.style.borderColor = P}
        onBlur={e  => e.target.style.borderColor = BORDER}
      />
    </Field>
  )
}
function Select({ label, req, children, value, onChange }) {
  return (
    <Field label={label} req={req}>
      <select value={value} onChange={onChange} className="pw-select"
        style={{ ...fieldStyle, appearance: 'none', cursor: 'pointer',
          color: TEXT, backgroundColor: 'var(--pw-surface)' }}>
        {children}
      </select>
    </Field>
  )
}
function Counter({ label, value, onChange, min = 0, max = 20 }) {
  return (
    <div style={{ marginBottom: 15 }}>
      <label style={labelStyle}>{label}</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <button onClick={() => onChange(Math.max(min, value - 1))}
          style={{ width: 38, height: 38, borderRadius: 10, border: `1.5px solid ${BORDER}`,
            background: DARK, color: TEXT, fontSize: 18, cursor: 'pointer', fontFamily: FONT }}
          onMouseEnter={e => e.target.style.borderColor = P}
          onMouseLeave={e => e.target.style.borderColor = BORDER}>−</button>
        <span style={{ fontSize: 17, fontWeight: 700, color: TEXT, minWidth: 40,
          textAlign: 'center', fontFamily: FONT }}>{value}</span>
        <button onClick={() => onChange(Math.min(max, value + 1))}
          style={{ width: 38, height: 38, borderRadius: 10, border: `1.5px solid ${BORDER}`,
            background: DARK, color: TEXT, fontSize: 18, cursor: 'pointer', fontFamily: FONT }}
          onMouseEnter={e => e.target.style.borderColor = P}
          onMouseLeave={e => e.target.style.borderColor = BORDER}>+</button>
      </div>
    </div>
  )
}
function ToggleGroup({ label, options, value, onChange }) {
  return (
    <div style={{ marginBottom: 15 }}>
      <label style={labelStyle}>{label}</label>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {options.map(o => {
          const active = value === (o.v || o)
          return (
            <button key={o.v || o} onClick={() => onChange(o.v || o)}
              style={{ padding: '8px 18px', borderRadius: 10,
                border: `1.5px solid ${active ? P : BORDER}`,
                background: active ? 'rgba(var(--brand-rgb),.13)' : DARK,
                color: active ? P : TEXT, fontSize: 14, cursor: 'pointer',
                fontFamily: FONT, fontWeight: active ? 700 : 400, transition: 'var(--tr-ui, all .2s)' }}>
              {o.l || o}
              {o.d && <span style={{ fontSize: 11, color: MUTED, display: 'block', marginTop: 1 }}>{o.d}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
function CheckGrid({ items, checked, onChange }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px,1fr))', gap: 7 }}>
      {items.map(it => {
        const on = !!checked[it.k]
        return (
          <button key={it.k} onClick={() => onChange({ ...checked, [it.k]: !on })}
            style={{ padding: '8px 10px', borderRadius: 12,
              border: `1.5px solid ${on ? P : BORDER}`,
              background: on ? 'rgba(var(--brand-rgb),.13)' : DARK,
              color: on ? P : TEXT, fontSize: 13.5, cursor: 'pointer',
              transition: 'var(--tr-fast, all .18s)', textAlign: 'right', fontFamily: FONT,
              display: 'flex', alignItems: 'center', gap: 8 }}>
            <it.Icon size={15} style={{ flexShrink: 0 }} />
            <span style={{ fontWeight: on ? 700 : 400 }}>{it.l}</span>
            {on && <FaCheck size={11} style={{ marginRight: 'auto', flexShrink: 0 }} />}
          </button>
        )
      })}
    </div>
  )
}

// ─── Calendar Picker ──────────────────────────────────────────────────────────

function CalendarPicker({ value, onChange, disabled }) {
  const [open, setOpen] = useState(false)
  const today           = new Date(); today.setHours(0,0,0,0)
  const selected        = value ? new Date(value + 'T00:00:00') : null
  const thisYear        = today.getFullYear()
  const [view, setView] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const containerRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = e => { if (!containerRef.current?.contains(e.target)) setOpen(false) }
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [open])

  const firstDay    = new Date(view.year, view.month, 1).getDay()
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate()
  const cells = [...Array(firstDay).fill(null), ...Array.from({length: daysInMonth}, (_, i) => i + 1)]

  const prevMonth = () => setView(v => v.month === 0  ? {year: v.year - 1, month: 11} : {year: v.year, month: v.month - 1})
  const nextMonth = () => setView(v => v.month === 11 ? {year: v.year + 1, month: 0}  : {year: v.year, month: v.month + 1})

  const select = day => {
    if (!day || disabled) return
    const mm = String(view.month + 1).padStart(2, '0')
    const dd = String(day).padStart(2, '0')
    onChange(`${view.year}-${mm}-${dd}`)
    setOpen(false)
  }

  const displayDate = selected
    ? selected.toLocaleDateString('he-IL', {day: '2-digit', month: '2-digit', year: 'numeric'})
    : ''

  const navBtn = {
    width: 32, height: 32, borderRadius: 8, border: `1px solid ${BORDER}`,
    background: DARK, color: TEXT, cursor: 'pointer', fontSize: 16,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontFamily: FONT, transition: 'var(--tr-fast, all .15s)', flexShrink: 0,
  }

  const dropdownStyle = {
    background: 'var(--pw-surface)', border: `1px solid ${BORDER}`, borderRadius: 8,
    color: TEXT, fontSize: 14, fontFamily: FONT, padding: '5px 10px',
    cursor: 'pointer', outline: 'none', fontWeight: 700,
    appearance: 'none', textAlign: 'center',
  }

  // Year range: today → +6 years
  const yearOptions = Array.from({length: 7}, (_, i) => thisYear + i)

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      {/* Trigger button */}
      <div onClick={() => !disabled && setOpen(o => !o)}
        style={{ ...fieldStyle, cursor: disabled ? 'not-allowed' : 'pointer',
          opacity: disabled ? 0.45 : 1,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ color: displayDate ? TEXT : MUTED, fontFamily: FONT }}>
          {displayDate || 'בחר תאריך...'}
        </span>
        <FaCalendarAlt size={14} style={{ color: MUTED, flexShrink: 0 }} />
      </div>

      {/* Inline calendar */}
      {open && (
        <div style={{ marginTop: 8, background: 'var(--pw-surface)',
          border: `1.5px solid ${BORDER}`, borderRadius: 16, padding: '14px 16px',
          boxShadow: `0 8px 32px rgba(var(--shade),.18)`, direction: 'ltr' }}>

          {/* Navigation row — LTR: [‹ prev] [Month ▾] [Year ▾] [next ›] */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8,
            justifyContent: 'space-between', marginBottom: 14 }}>

            {/* ← Previous month */}
            <button style={navBtn} onClick={prevMonth} title="חודש קודם"
              onMouseEnter={e => { e.currentTarget.style.borderColor = P; e.currentTarget.style.color = P }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.color = TEXT }}>
              ‹
            </button>

            {/* Month + Year dropdowns */}
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flex: 1, justifyContent: 'center' }}>
              <select
                value={view.month}
                onChange={e => setView(v => ({...v, month: Number(e.target.value)}))}
                style={dropdownStyle}
                className="pw-select">
                {HE_MONTHS.map((m, i) => (
                  <option key={i} value={i} style={{ background: 'var(--pw-surface)', color: TEXT }}>{m}</option>
                ))}
              </select>
              <select
                value={view.year}
                onChange={e => setView(v => ({...v, year: Number(e.target.value)}))}
                style={{...dropdownStyle, minWidth: 68}}
                className="pw-select">
                {yearOptions.map(y => (
                  <option key={y} value={y} style={{ background: 'var(--pw-surface)', color: TEXT }}>{y}</option>
                ))}
              </select>
            </div>

            {/* Next month → */}
            <button style={navBtn} onClick={nextMonth} title="חודש הבא"
              onMouseEnter={e => { e.currentTarget.style.borderColor = P; e.currentTarget.style.color = P }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.color = TEXT }}>
              ›
            </button>
          </div>

          {/* Day-of-week header — RTL: א׳ on right, ש׳ on left */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2,
            marginBottom: 6, direction: 'rtl' }}>
            {HE_DAYS.map(d => (
              <div key={d} style={{ textAlign: 'center', fontSize: 11, color: MUTED,
                fontWeight: 700, fontFamily: FONT, padding: '2px 0' }}>{d}</div>
            ))}
          </div>

          {/* Days grid — RTL so Sunday (index 0) is rightmost */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 3, direction: 'rtl' }}>
            {cells.map((day, i) => {
              if (!day) return <div key={`e${i}`} />
              const thisDate = new Date(view.year, view.month, day); thisDate.setHours(0,0,0,0)
              const isToday  = thisDate.getTime() === today.getTime()
              const isSel    = selected && thisDate.getTime() === selected.getTime()
              const isPast   = thisDate < today
              return (
                <button key={day} onClick={() => !isPast && select(day)}
                  style={{ padding: '9px 4px', borderRadius: 8, border: 'none',
                    background: isSel ? P : isToday ? 'rgba(var(--brand-rgb),0.19)' : 'transparent',
                    color: isSel ? '#fff' : isPast ? MUTED : isToday ? P : TEXT,
                    fontSize: 13, cursor: isPast ? 'not-allowed' : 'pointer',
                    fontWeight: isSel || isToday ? 700 : 400, fontFamily: FONT,
                    transition: 'background .12s', opacity: isPast ? 0.38 : 1 }}>
                  {day}
                </button>
              )
            })}
          </div>

          {/* Quick actions row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 10, borderTop: `1px solid ${BORDER}` }}>
            <button onClick={() => setView({ year: today.getFullYear(), month: today.getMonth() })}
              style={{ padding: '5px 14px', background: 'rgba(var(--brand-rgb),0.13)', border: `1px solid rgba(var(--brand-rgb),0.27)`,
                borderRadius: 8, color: P, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: FONT }}>
              היום
            </button>
            {selected && (
              <button onClick={() => { onChange(''); setOpen(false) }}
                style={{ padding: '5px 14px', background: 'transparent', border: `1px solid ${BORDER}`,
                  borderRadius: 8, color: MUTED, fontSize: 12, cursor: 'pointer', fontFamily: FONT }}>
                נקה בחירה
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Publish Decision Modal ────────────────────────────────────────────────────

function PublishModal({ onPublish, onDraft, onCancel }) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 20000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)',
      padding: 20, direction: 'rtl' }}>
      <div style={{ width: '100%', maxWidth: 440, background: 'var(--pw-surface)',
        border: `1.5px solid ${BORDER}`, borderRadius: 22,
        padding: '32px 28px', boxShadow: `0 24px 60px rgba(var(--shade),.22), 0 0 0 1px rgba(var(--brand-rgb),0.27)`,
        fontFamily: FONT }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>
            <FaCheck size={30} style={{ color: G }} />
          </div>
          <h2 style={{ color: TEXT, fontSize: 22, fontWeight: 900, margin: '0 0 10px', fontFamily: FONT }}>
            כמעט שם!
          </h2>
          <p style={{ color: MUTED, fontSize: 14.5, lineHeight: 1.7, margin: 0, fontFamily: FONT }}>
            האם תרצה לשמור את הנכס בטיוטות או לפרסם באתר?
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Publish CTA */}
          <button onClick={onPublish}
            style={{ padding: '16px 20px', borderRadius: 14, border: 'none',
              background: P, color: '#fff', fontSize: 15, fontWeight: 800,
              cursor: 'pointer', fontFamily: FONT, transition: 'var(--tr-ui, all .2s)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              boxShadow: `0 6px 24px rgba(var(--brand-rgb),0.33)` }}
            onMouseEnter={e => e.currentTarget.style.filter = 'brightness(1.12)'}
            onMouseLeave={e => e.currentTarget.style.filter = 'none'}>
            <FaGlobe size={15} />
            <div>
              <div>פרסם באתר</div>
              <div style={{ fontSize: 11.5, fontWeight: 400, opacity: 0.8, marginTop: 2 }}>
                הנכס יופיע מיד בחיפוש ובדפי המשרד
              </div>
            </div>
          </button>

          {/* Draft option */}
          <button onClick={onDraft}
            style={{ padding: '16px 20px', borderRadius: 14,
              border: `1.5px solid ${BORDER}`, background: DARK,
              color: TEXT, fontSize: 15, fontWeight: 700,
              cursor: 'pointer', fontFamily: FONT, transition: 'var(--tr-ui, all .2s)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = P; e.currentTarget.style.color = P }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.color = TEXT }}>
            <FaSave size={14} />
            <div>
              <div>שמור כטיוטה</div>
              <div style={{ fontSize: 11.5, fontWeight: 400, opacity: 0.7, marginTop: 2 }}>
                לא גלוי לציבור — ניתן לפרסם מאוחר יותר
              </div>
            </div>
          </button>

          {/* Cancel */}
          <button onClick={onCancel}
            style={{ padding: '9px 16px', background: 'none', border: 'none',
              color: MUTED, fontSize: 13, cursor: 'pointer', fontFamily: FONT,
              textAlign: 'center', transition: 'color .2s' }}
            onMouseEnter={e => e.currentTarget.style.color = TEXT}
            onMouseLeave={e => e.currentTarget.style.color = MUTED}>
            ← חזרה לסיכום
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Step components ──────────────────────────────────────────────────────────

function Step1({ d, upd }) {
  return (
    <div>
      <h3 style={{ color: TEXT, fontSize: 20, fontWeight: 800, marginBottom: 24, marginTop: 0, fontFamily: FONT }}>
        סוג עסקה
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 28 }}>
        {[
          { v: 'sale', l: 'מכירה', d: 'אני מוכר נכס',  Icon: FaHome },
          { v: 'rent', l: 'השכרה', d: 'אני משכיר נכס', Icon: FaKey  },
        ].map(o => {
          const on = d.txType === o.v
          return (
            <button key={o.v} onClick={() => upd('txType', o.v)}
              style={{ padding: '22px 16px', borderRadius: 16,
                border: `2px solid ${on ? P : BORDER}`, background: on ? 'rgba(var(--brand-rgb),.09)' : DARK,
                color: on ? P : TEXT, cursor: 'pointer', transition: 'var(--tr-ui, all .22s)',
                textAlign: 'center', fontFamily: FONT }}>
              <o.Icon size={28} style={{ marginBottom: 10, display: 'block', margin: '0 auto 10px' }} />
              <div style={{ fontSize: 17, fontWeight: 800 }}>{o.l}</div>
              <div style={{ fontSize: 13, color: MUTED, marginTop: 4 }}>{o.d}</div>
            </button>
          )
        })}
      </div>

      {/* Category */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, color: MUTED, marginBottom: 10, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: 6 }}>
          קטגוריה
          <span style={{ fontSize: 10, color: 'rgba(var(--brand-rgb),0.6)', background: 'rgba(var(--brand-rgb),0.08)', borderRadius: 4, padding: '2px 7px', letterSpacing: 0, textTransform: 'none', fontWeight: 500 }}>אופציונלי — נקבע אוטומטית לפי סוג הנכס</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
          {WIZARD_CATEGORIES.map(c => {
            const on = d.category === c.id
            return (
              <button key={c.id} onClick={() => upd('category', on ? '' : c.id)}
                style={{ padding: '14px 8px', borderRadius: 12,
                  border: `2px solid ${on ? P : BORDER}`, background: on ? 'rgba(var(--brand-rgb),.09)' : DARK,
                  color: on ? P : TEXT, cursor: 'pointer', transition: 'var(--tr-ui, all .2s)',
                  textAlign: 'center', fontFamily: FONT, display: 'flex', flexDirection: 'column',
                  alignItems: 'center', gap: 8 }}>
                <c.Icon size={20} />
                <div style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.3 }}>{c.label}</div>
              </button>
            )
          })}
        </div>
      </div>

      <Field label="סוג נכס" req>
        <select value={d.propType} onChange={e => upd('propType', e.target.value)}
          className="pw-select"
          style={{ ...fieldStyle, appearance: 'none', cursor: 'pointer', color: TEXT, backgroundColor: 'var(--pw-surface)' }}>
          <option value="" style={{ background: 'var(--pw-surface)', color: TEXT }}>בחר סוג נכס...</option>
          {PROPERTY_TYPES.map(t => (
            <option key={t} value={t} style={{ background: 'var(--pw-surface)', color: TEXT }}>{t}</option>
          ))}
        </select>
      </Field>
      <Field label="שם המפרסם / איש קשר" req>
        <input style={fieldStyle} value={d.contactName} placeholder="שם מלא"
          onChange={e => upd('contactName', e.target.value)}
          onFocus={e => e.target.style.borderColor = P}
          onBlur={e  => e.target.style.borderColor = BORDER} />
      </Field>
      <Field label="טלפון ליצירת קשר" req>
        <input style={fieldStyle} value={d.contactPhone} placeholder="05X-XXXXXXX" dir="ltr"
          onChange={e => upd('contactPhone', e.target.value)}
          onFocus={e => e.target.style.borderColor = P}
          onBlur={e  => e.target.style.borderColor = BORDER} />
      </Field>

      {/* Publish mode */}
      <div style={{ marginTop: 28, paddingTop: 20, borderTop: `1px solid ${BORDER}` }}>
        <div style={{ fontSize: 11, color: MUTED, marginBottom: 12, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase' }}>
          פרסום נכס
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {[
            { v: 'publish', icon: FaGlobe, label: 'פרסם מיידית', desc: 'הנכס יופיע באתר מיד עם השמירה' },
            { v: 'draft',   icon: FaSave,  label: 'שמור כטיוטה',  desc: 'הנכס יישמר בלבד, ללא פרסום עדיין' },
          ].map(o => {
            const on = d.publishMode === o.v
            return (
              <button key={o.v} onClick={() => upd('publishMode', o.v)}
                style={{ padding: '16px 12px', borderRadius: 14,
                  border: `2px solid ${on ? (o.v === 'publish' ? P : 'var(--au-amber-text,#8A5A12)') : BORDER}`,
                  background: on ? (o.v === 'publish' ? 'rgba(var(--brand-rgb),.09)' : 'rgba(192,138,46,.08)') : DARK,
                  color: on ? (o.v === 'publish' ? P : 'var(--au-amber-text,#8A5A12)') : TEXT,
                  cursor: 'pointer', transition: 'var(--tr-ui, all .2s)', textAlign: 'center', fontFamily: FONT }}>
                <o.icon size={20} style={{ marginBottom: 8, display: 'block', margin: '0 auto 8px' }} />
                <div style={{ fontSize: 14, fontWeight: 800 }}>{o.label}</div>
                <div style={{ fontSize: 11.5, color: MUTED, marginTop: 4, lineHeight: 1.4 }}>{o.desc}</div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function Step2({ d, upd, govmapToken }) {
  return (
    <div>
      <h3 style={{ color: TEXT, fontSize: 20, fontWeight: 800, marginBottom: 24, marginTop: 0, fontFamily: FONT }}>
        כתובת הנכס
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div style={{ gridColumn: '1 / -1' }}>
          <Input label="ישוב / עיר" req value={d.city}
            onChange={e => upd('city', e.target.value)} placeholder="לדוג׳: הרצליה, רעננה, כפר סבא..." />
        </div>
        <Input label="רחוב" req value={d.street}
          onChange={e => upd('street', e.target.value)} placeholder="שם הרחוב" />
        <Input label='מס׳ בית' req value={d.houseNum}
          onChange={e => upd('houseNum', e.target.value)} placeholder="מספר" />
        <Input label="קומה" value={d.floor}
          onChange={e => upd('floor', e.target.value)} placeholder="מספר קומה" />
        <Input label='סה"כ קומות בבניין' value={d.totalFloors}
          onChange={e => upd('totalFloors', e.target.value)} placeholder="מספר" />
        <div style={{ gridColumn: '1 / -1' }}>
          <Input label="שכונה" value={d.neighborhood}
            onChange={e => upd('neighborhood', e.target.value)} placeholder="שם השכונה (אופציונלי)" />
        </div>
        <Input label="אזור" value={d.area}
          onChange={e => upd('area', e.target.value)} placeholder='לדוג׳: שרון, גוש דן...' />
        <Input label="מחוז" value={d.district}
          onChange={e => upd('district', e.target.value)} placeholder='מחוז' />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, padding: '12px 16px',
        background: DARK, borderRadius: 10, border: `1px solid ${BORDER}` }}>
        <input type="checkbox" id="pilotis" checked={d.onPilotis}
          onChange={e => upd('onPilotis', e.target.checked)}
          style={{ width: 16, height: 16, accentColor: P, cursor: 'pointer' }} />
        <label htmlFor="pilotis" style={{ color: TEXT, fontSize: 14, cursor: 'pointer', fontFamily: FONT }}>
          על עמודים (פילוטיס)
        </label>
      </div>

      {/* Gush / Helka / Sub-Helka + GovMap live preview */}
      <div style={{ marginTop: 20, padding: '16px 18px', background: DARK, borderRadius: 12, border: `1px solid ${BORDER}` }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: P, marginBottom: 14, fontFamily: FONT, display: 'flex', alignItems: 'center', gap: 6 }}>
          <BIcon name="map" size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:5 }}/>גוש, חלקה וקישורים
          <span style={{ fontSize: 10, fontWeight: 500, color: 'rgba(var(--brand-rgb),0.53)', background: 'rgba(var(--brand-rgb),0.08)', borderRadius: 4, padding: '2px 8px' }}>אופציונלי</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.6fr', gap: 12, marginBottom: 12 }}>
          <div>
            <label style={labelStyle}>גוש</label>
            <input value={d.gush} placeholder="לדוג׳: 40095"
              onChange={e => upd('gush', e.target.value)}
              style={{ ...fieldStyle, direction: 'ltr' }}
              onFocus={e => e.target.style.borderColor = P}
              onBlur={e  => e.target.style.borderColor = BORDER} />
          </div>
          <div>
            <label style={labelStyle}>חלקה</label>
            <input value={d.helka} placeholder="לדוג׳: 13"
              onChange={e => upd('helka', e.target.value)}
              style={{ ...fieldStyle, direction: 'ltr' }}
              onFocus={e => e.target.style.borderColor = P}
              onBlur={e  => e.target.style.borderColor = BORDER} />
          </div>
          <div>
            <label style={labelStyle}>תת-חלקה</label>
            <input value={d.subHelka} placeholder="0"
              onChange={e => upd('subHelka', e.target.value)}
              style={{ ...fieldStyle, direction: 'ltr' }}
              onFocus={e => e.target.style.borderColor = P}
              onBlur={e  => e.target.style.borderColor = BORDER} />
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={labelStyle}>קישור גוגל מאפ (אופציונלי)</label>
          <input value={d.mapsUrl} placeholder="https://maps.google.com/..."
            onChange={e => upd('mapsUrl', e.target.value)}
            style={{ ...fieldStyle, direction: 'ltr' }}
            onFocus={e => e.target.style.borderColor = P}
            onBlur={e  => e.target.style.borderColor = BORDER} />
        </div>
        {/* GovMap live embed — always visible when token is set */}
        {govmapToken ? (
          <div style={{ marginTop: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'rgba(var(--brand-rgb),0.6)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#3B8F66', display: 'inline-block' }}/>
              מפת GovMap
              {d.gush && <span style={{ fontWeight: 600, color: 'rgba(var(--brand-rgb),0.47)' }}>
                גוש {d.gush}{d.helka ? ` · חלקה ${d.helka}` : ''}{d.subHelka ? ` · תת ${d.subHelka}` : ''}
              </span>}
              {!d.gush && <span style={{ fontWeight: 500, color: 'rgba(var(--brand-rgb),0.33)' }}>הכנס גוש וחלקה לניווט אוטומטי לחלקה</span>}
            </div>
            <GovMapWidget
              gush={d.gush}
              helka={d.helka}
              subHelka={d.subHelka}
              token={govmapToken}
              compact={true}
              C={{ purple: P, green: G, cream: TEXT }}
              isDark={true}
            />
          </div>
        ) : (
          <div style={{ marginTop: 12, padding: '10px 14px', background: 'rgba(var(--brand-rgb),0.06)', border: `1px dashed rgba(var(--brand-rgb),0.2)`, borderRadius: 8, fontSize: 11, color: 'rgba(var(--brand-rgb),0.6)', direction: 'rtl' }}>
            <BIcon name="idea" size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:5 }}/>הגדר מפתח GovMap בהגדרות המערכת כדי לראות מפת גוש/חלקה
          </div>
        )}
      </div>
    </div>
  )
}

function Step3({ d, upd }) {
  return (
    <div>
      <h3 style={{ color: TEXT, fontSize: 18, fontWeight: 800, marginBottom: 16, marginTop: 0, fontFamily: FONT }}>
        פרטי הנכס
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 4 }}>
        <Select label="מספר חדרים" req value={d.rooms} onChange={e => upd('rooms', e.target.value)}>
          <option value="" style={{ background: 'var(--pw-surface)', color: TEXT }}>בחר...</option>
          {['1','1.5','2','2.5','3','3.5','4','4.5','5','5.5','6','6.5','7','7.5','8','8.5','9','9.5','10','10+'].map(r => (
            <option key={r} value={r} style={{ background: 'var(--pw-surface)', color: TEXT }}>{r} חדרים</option>
          ))}
        </Select>
        <Counter label="חדרי מקלחת" value={d.bathrooms} min={0} max={8} onChange={v => upd('bathrooms', v)} />
        <Counter label="חניות" value={d.parking} min={0} max={5} onChange={v => upd('parking', v)} />
        <Counter label="מרפסות" value={d.balconies} min={0} max={5} onChange={v => upd('balconies', v)} />
        <Input label='גודל הנכס במ"ר' req value={d.size} placeholder="לדוג׳: 85"
          onChange={e => upd('size', e.target.value)} />
        <Input label='מ"ר בנוי' value={d.sqmBuilt} placeholder="לדוג׳: 75"
          onChange={e => upd('sqmBuilt', e.target.value)} />
      </div>
      <ToggleGroup label="מצב הנכס" options={CONDITIONS} value={d.condition} onChange={v => upd('condition', v)} />
      <ToggleGroup label="כיווני אוויר" options={DIRECTIONS} value={d.directions} onChange={v => upd('directions', v)} />
      <ToggleGroup label="נוף פתוח" options={VIEWS} value={d.view} onChange={v => upd('view', v)} />
      <div style={{ marginBottom: 12 }}>
        <label style={labelStyle}>מאפייני הנכס</label>
        <CheckGrid items={amenityListFor(d)} checked={d.amenities} onChange={a => upd('amenities', a)} />
      </div>
    </div>
  )
}

function Step4({ d, upd }) {
  // the balcony counts at half, as on the site (lib/price-sqm.js)
  const sqm = sqmPrice({ price: d.price, size: d.size || d.sqmBuilt, balconySqm: d.balconySqm }, { anyCategory: true })
  const perSqm = sqm.value ? sqm.value.toLocaleString('he-IL') : ''
  return (
    <div>
      <h3 style={{ color: TEXT, fontSize: 20, fontWeight: 800, marginBottom: 24, marginTop: 0, fontFamily: FONT }}>
        מחיר ותאריכים
      </h3>
      <Field label={d.txType === 'rent' ? 'שכר דירה חודשי (₪)' : 'מחיר (₪)'} req={!d.priceOnInquiry}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
          color: TEXT, fontSize: 14, fontFamily: FONT, marginBottom: 10 }}>
          <input type="checkbox" checked={!!d.priceOnInquiry}
            onChange={e => { upd('priceOnInquiry', e.target.checked); if (e.target.checked) upd('price', '') }}
            style={{ width: 16, height: 16, accentColor: P, cursor: 'pointer' }} />
          מחיר בפנייה (אין להציג מחיר)
        </label>
        {!d.priceOnInquiry && (
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)',
              color: MUTED, fontSize: 15, pointerEvents: 'none' }}>₪</span>
            <input value={d.price} placeholder="הכנס מחיר..."
              onChange={e => upd('price', parsePrice(e.target.value))}
              style={{ ...fieldStyle, paddingRight: 36 }} dir="ltr"
              onFocus={e => e.target.style.borderColor = P}
              onBlur={e  => e.target.style.borderColor = BORDER} />
          </div>
        )}
        {d.priceOnInquiry && (
          <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(var(--brand-rgb),0.07)',
            border: `1px solid rgba(var(--brand-rgb),0.19)`, color: 'rgba(var(--brand-rgb),0.8)', fontSize: 14, fontFamily: FONT, fontWeight: 600 }}>
            מחיר בפנייה — יוצג ללא מחיר בלוח הנכסים
          </div>
        )}
        {perSqm && !d.priceOnInquiry && (
          <div style={{ marginTop: 6, fontSize: 12.5, color: MUTED, fontFamily: FONT }}>≈ ₪{perSqm} למ"ר · {sqmBasisText({ size: d.size || d.sqmBuilt, balconySqm: d.balconySqm })}</div>
        )}
      </Field>
      {d.txType === 'sale' && (<>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
          <Input label='גודל במ"ר (בלי המרפסת)' value={d.size} placeholder="לדוג׳: 85"
            onChange={e => upd('size', e.target.value)} />
          <Input label='מ"ר בנוי' value={d.sqmBuilt} placeholder="לדוג׳: 75"
            onChange={e => upd('sqmBuilt', e.target.value)} />
          <Input label='מרפסת (מ"ר)' value={d.balconySqm} placeholder="לדוג׳: 12"
            onChange={e => upd('balconySqm', e.target.value.replace(/[^\d.]/g, ''))} />
          <Input label='שטח המגרש (מ"ר, לבתים)' value={d.plotSqm} placeholder="לדוג׳: 380"
            onChange={e => upd('plotSqm', e.target.value.replace(/[^\d.]/g, ''))} />
        </div>
        <div style={{ marginTop: -8, marginBottom: 14, fontSize: 12, color: MUTED, fontFamily: FONT }}>גודל המרפסת מופיע במודעה, ונספר בחצי במחיר למ"ר (כמו בשמאות). בבית צמוד קרקע: "גודל" = השטח הבנוי, והמגרש בשדה שלו (הוא לא נכנס למחיר למ"ר).</div>
      </>)}

      <Field label="תאריך כניסה" req>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer',
            color: TEXT, fontSize: 14, fontFamily: FONT }}>
            <input type="checkbox" checked={d.entryFlex}
              onChange={e => upd('entryFlex', e.target.checked)}
              style={{ width: 16, height: 16, accentColor: P, cursor: 'pointer' }} />
            גמיש / מיידי (ללא תאריך ספציפי)
          </label>
          {!d.entryFlex && (
            <CalendarPicker value={d.entryDate} onChange={v => upd('entryDate', v)} disabled={d.entryFlex} />
          )}
        </div>
      </Field>

      <div style={{ padding: '14px 18px', borderRadius: 12, background: 'rgba(47,138,95,0.06)',
        border: `1px solid rgba(47,138,95,0.19)`, color: 'rgba(47,138,95,0.8)', fontSize: 13.5, lineHeight: 1.7,
        display: 'flex', alignItems: 'flex-start', gap: 10, fontFamily: FONT }}>
        <FaLightbulb size={14} style={{ flexShrink: 0, marginTop: 2 }} />
        <span><strong>טיפ:</strong> נכסים עם מחירים ריאליים מקבלים יותר פניות ונמכרים מהר יותר.</span>
      </div>
    </div>
  )
}

const WIZ_API_BASE    = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')

async function callClaudeRewrite(d, _retry = 0) {
  const typeMap = { apartment:'דירה', land:'מגרש', penthouse:'פנטהאוז', villa:'וילה', office:'משרד', commercial:'נכס מסחרי', cottage:'קוטג׳', rooftop:'גג', storage:'מחסן', parking:'חנייה' }
  const condMap = { new:'חדש מקבלן', renovated:'משופץ', good:'במצב טוב', asis:'כמות שהוא' }
  const typeName = typeMap[d.category] || d.category || 'נכס'
  const cond = condMap[d.condition] || ''
  const amenities = amenityListFor(d).filter(a => d.amenities?.[a.k]).map(a => a.l).join(', ') || ''
  const prompt = `אתה מומחה שיווק נדל"ן ישראלי. כתוב תיאור שיווקי מקצועי ומשכנע בעברית לנכס הבא.

פרטי הנכס:
- סוג: ${typeName}${d.txType === 'rent' ? ' להשכרה' : ' למכירה'}
- כותרת: ${d.title || 'לא צוינה'}
- עיר: ${d.city || 'לא צוינה'}
- שכונה: ${d.neighborhood || ''}
- שטח: ${d.size ? d.size + ' מ"ר' : 'לא צוין'}
- חדרים: ${d.rooms || 'לא צוין'}
- קומה: ${d.floor || 'לא צוינה'}${d.totalFloors ? ' מתוך ' + d.totalFloors : ''}
- מצב: ${cond || 'לא צוין'}
- חניה: ${d.parking > 0 ? d.parking + ' מקומות' : 'אין'}
- מרפסות: ${d.balconies > 0 ? d.balconies : 'אין'}
- מאפיינים: ${amenities || 'לא צוינו'}
- מחיר: ${d.price ? '₪' + Number(d.price).toLocaleString('he-IL') : 'לא צוין'}
- תיאור קיים: ${d.description || '(אין)'}

דרישות:
- 3-4 משפטים שיווקיים, שפה מקצועית ומושכת
- הדגש יתרונות ייחודיים ומיקום
- אל תתחיל בביטויים כמו "הנכס הזה" — הכנס מיד לתוכן
- החזר רק את התיאור, ללא כותרות או הסברים
- מקסימום 380 תווים`

  const endpoint = WIZ_API_BASE
    ? `${WIZ_API_BASE}/api/ai/messages`
    : '/api/ai/messages'
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type':      'application/json',
      'Authorization':     `Bearer ${adminToken()}`,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 500,
      messages: [{ role: 'user', content: prompt }],
    }),
  })
  if (!res.ok) {
    let errMsg = `שגיאת שרת (${res.status})`
    try {
      const errJson = await res.json()
      if (errJson?.error?.type === 'overloaded_error' && _retry < 3) {
        await new Promise(r => setTimeout(r, 2500 * (_retry + 1)))
        return callClaudeRewrite(d, _retry + 1)
      }
      if (errJson?.error?.type === 'overloaded_error')
        throw new Error('השרת עמוס כרגע — נסה שוב בעוד דקה')
      errMsg = errJson?.error?.message || errJson?.message || JSON.stringify(errJson)
    } catch (e) {
      if (e.message.includes('עמוס') || e.message.includes('שרת')) throw e
    }
    throw new Error(errMsg)
  }
  const data = await res.json()
  const text = data.content?.[0]?.text?.trim()
  if (!text) throw new Error('תגובה ריקה מה-AI')
  return text.slice(0, 400)
}

function Step5({ d, upd }) {
  const [generating, setGenerating] = useState(false)
  const [aiError, setAiError] = useState('')

  const handleAI = async () => {
    setGenerating(true)
    setAiError('')
    try {
      const result = await callClaudeRewrite(d)
      upd('description', result)
    } catch (e) {
      setAiError('שגיאה: ' + (e.message?.slice(0, 120) || 'לא ניתן להתחבר ל-AI'))
    } finally {
      setGenerating(false)
    }
  }

  return (
    <div>
      <h3 style={{ color: TEXT, fontSize: 20, fontWeight: 800, marginBottom: 24, marginTop: 0, fontFamily: FONT }}>
        מה חשוב לדעת על הנכס?
      </h3>
      <Field>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div style={{ fontSize: 13, color: MUTED, fontFamily: FONT }}>
            תאר את הנכס, בלטי את יתרונותיו, מיקומו, קרבה לתחבורה, מוסדות חינוך וכו׳
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <SmartVoiceInput value={d.description || ''} onChange={v => upd('description', v)} contextType="property" lang="he" hint={[d.city, d.street].filter(Boolean).join(', ')}/>
          <button onClick={handleAI} disabled={generating}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '8px 16px', background: generating ? 'rgba(var(--brand-rgb),0.2)' : `var(--au-brand)`, border: 'none', borderRadius: 8, color: '#fff', fontSize: 12.5, fontWeight: 700, cursor: generating ? 'default' : 'pointer', fontFamily: FONT, whiteSpace: 'nowrap', flexShrink: 0, transition: 'opacity .2s', opacity: generating ? .7 : 1 }}>
            {generating ? <FaCircleNotch size={12} style={{ animation: 'spin 1s linear infinite' }}/> : <FaMagic size={12}/>}
            {generating ? 'כותב...' : 'AI שכתוב'}
          </button>
          </span>
        </div>
        <textarea value={d.description} onChange={e => upd('description', e.target.value)}
          placeholder="זה המקום לתאר את הפרטים הבולטים. למשל: האם נערך שיפוץ? מה שופץ? מה מצב הבניין? כיווני האוויר ברחוב? האם יש גינה / חצר? וכו׳"
          style={{ ...fieldStyle, minHeight: 180, resize: 'vertical', lineHeight: 1.7 }}
          maxLength={400}
          onFocus={e => e.target.style.borderColor = P}
          onBlur={e  => e.target.style.borderColor = BORDER} />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <button onClick={handleAI} disabled={generating}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', background: 'transparent', border: `1px solid rgba(var(--brand-rgb),0.27)`, borderRadius: 6, color: 'rgba(var(--brand-rgb),0.8)', fontSize: 12, fontWeight: 600, cursor: generating ? 'default' : 'pointer', fontFamily: FONT, transition: 'border-color .2s' }}
            onMouseEnter={e => !generating && (e.currentTarget.style.borderColor = P)}
            onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(var(--brand-rgb),0.27)'}>
            <FaSyncAlt size={11} style={{ animation: generating ? 'spin 1s linear infinite' : 'none' }}/>
            שכתוב נוסף
          </button>
          <div style={{ fontSize: 12, color: MUTED, fontFamily: FONT }}>{d.description.length} / 400</div>
        </div>
        {aiError && (
          <div style={{ marginTop: 8, padding: '8px 12px', borderRadius: 8, background: 'rgba(180,69,63,.1)', border: '1px solid rgba(180,69,63,.3)', fontSize: 12, color: '#B4453F', fontFamily: FONT }}>
            {aiError}
          </div>
        )}
      </Field>
      <div style={{ padding: '14px 18px', borderRadius: 12, background: 'rgba(var(--brand-rgb),0.06)',
        border: `1px solid rgba(var(--brand-rgb),0.15)`, fontSize: 13.5, color: 'rgba(var(--brand-rgb),0.8)', lineHeight: 1.7,
        display: 'flex', alignItems: 'flex-start', gap: 10, fontFamily: FONT }}>
        <FaExclamationTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
        <span><strong>שימו לב:</strong> אין לציין מחיר ומספר טלפון בתיאור.</span>
      </div>
    </div>
  )
}

// ─── PDF Uploader ────────────────────────────────────────────────────────────

const UPLOAD_BASE = (import.meta.env.VITE_API_URL || 'https://afik-hanahal-server.onrender.com').replace(/\/$/, '')

// ─── Direct upload: browser → Supabase Storage (signed URL minted by our own Vercel API) ──────
// The old path posted the file to the Render backend from the browser; a sleeping or
// cross-origin Render service shows up as "שגיאת רשת" before a single byte is sent.
// Now: 1) same-origin POST for a signed URL, 2) PUT the file straight to Supabase (progress
// events preserved), 3) store the public URL. If minting fails (e.g. Supabase env missing),
// we fall back to the Render route so nothing regresses.
const WIZ_UPLOAD_API = '/api/seller-form?action=wizard-upload-url'
const NETWORK_ERR = 'שגיאת רשת — בדוק חיבור אינטרנט'

const xhrSend = ({ method, url, body, headers = {}, onProgress }) => new Promise((resolve, reject) => {
  const xhr = new XMLHttpRequest()
  xhr.upload.addEventListener('progress', ev => { if (ev.lengthComputable && onProgress) onProgress(ev.loaded / ev.total) })
  xhr.addEventListener('load', () => resolve(xhr))
  xhr.addEventListener('error', () => reject(new Error(NETWORK_ERR)))
  xhr.addEventListener('abort', () => reject(new Error('ההעלאה בוטלה')))
  xhr.open(method, url)
  Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v))
  xhr.send(body)
})

const parseJson = xhr => { try { return JSON.parse(xhr.responseText) } catch { return null } }

// Legacy route (Render). kind: 'image' | 'video' | 'pdf'
async function uploadViaRender(file, kind, onProgress) {
  const fd = new FormData(); fd.append('file', file)
  const xhr = await xhrSend({ method: 'POST', url: `${UPLOAD_BASE}/api/upload/${kind}`, body: fd, headers: { Authorization: `Bearer ${adminToken()}` }, onProgress })
  const data = parseJson(xhr)
  if (!data) throw new Error('תגובת שרת לא תקינה')
  if (xhr.status === 200 && data.url) return data
  throw new Error(data.error || `שגיאה ${xhr.status}`)
}

// Preferred route: signed direct upload to Supabase Storage. Every failure is reported with its
// real reason (API status / storage status / network), and only then the legacy Render route is tried;
// if that fails too, both reasons are shown so the cause is visible in the wizard itself.
const UPLOAD_ENGINE = 'v2'
async function uploadDirect(file, kind, onProgress) {
  let directErr = null
  try {
    let r, meta
    try {
      r = await fetch(WIZ_UPLOAD_API, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken()}` }, body: JSON.stringify({ name: file.name, type: file.type, size: file.size, kind }) })
    } catch (e) { throw new Error(`ה-API לא נגיש (${e.message})`) }
    meta = await r.json().catch(() => null)
    if (r.status === 400 && meta?.error) throw Object.assign(new Error(meta.error), { fatal: true })   // our own validation (type/size) — no point retrying elsewhere
    if (!r.ok || !meta?.signedUrl) throw new Error(`API ${r.status}${meta?.error ? ': ' + meta.error : ''}`)
    let xhr
    try {
      xhr = await xhrSend({ method: 'PUT', url: meta.signedUrl, body: file, headers: { 'Content-Type': file.type || 'application/octet-stream', 'x-upsert': 'true', 'cache-control': 'max-age=31536000' }, onProgress })
    } catch (e) { throw new Error(`Supabase Storage לא נגיש (${e.message})`) }
    if (xhr.status < 200 || xhr.status >= 300) { const d = parseJson(xhr); throw new Error(`Supabase Storage ${xhr.status}${d?.message || d?.error ? ': ' + (d.message || d.error) : ''}`) }
    return { url: meta.url, path: meta.path, name: file.name }
  } catch (e) {
    if (e.fatal) throw e
    directErr = e
    console.error('[wizard] direct upload failed:', e)
  }
  try {
    return await uploadViaRender(file, kind, onProgress)
  } catch (e2) {
    console.error('[wizard] Render upload failed:', e2)
    throw new Error(`העלאה ישירה נכשלה — ${directErr.message}. גם המסלול הישן נכשל — ${e2.message} [${UPLOAD_ENGINE}]`)
  }
}

function PdfUploader({ pdfs, onUpdate, adminToken }) {
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [err, setErr] = useState('')
  const [isDragOver, setIsDragOver] = useState(false)
  const inputRef = useRef(null)

  const uploadFile = async (file) => {
    if (!file || file.type !== 'application/pdf') {
      setErr('יש לבחור קובץ PDF בלבד')
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      setErr('קובץ גדול מדי — מקסימום 25MB')
      return
    }
    setUploading(true)
    setErr('')
    setProgress(0)

    try {
      const data = await uploadDirect(file, 'pdf', p => setProgress(Math.round(p * 100)))
      onUpdate([...pdfs, { name: data.name || file.name, url: data.url }])
    } catch (err) {
      setErr(err.message || 'שגיאה בהעלאה')
    } finally {
      setUploading(false)
      setProgress(0)
    }
  }

  const handleFiles = async (files) => {
    for (const file of Array.from(files)) {
      if (pdfs.length >= 5) { setErr('מקסימום 5 קבצי PDF'); break }
      await uploadFile(file)
    }
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setIsDragOver(false)
    await handleFiles(e.dataTransfer.files)
  }

  const removePdf = (idx) => onUpdate(pdfs.filter((_, i) => i !== idx))

  return (
    <div>
      {/* Drop zone */}
      {pdfs.length < 5 && (
        <div
          onDrop={handleDrop}
          onDragOver={e => { e.preventDefault(); setIsDragOver(true) }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setIsDragOver(false) }}
          onClick={() => !uploading && inputRef.current?.click()}
          style={{
            border: `2px dashed ${isDragOver ? P : BORDER}`,
            borderRadius: 12, background: isDragOver ? 'rgba(var(--brand-rgb),0.08)' : 'transparent',
            padding: '20px 16px', display: 'flex', flexDirection: 'column',
            alignItems: 'center', gap: 8, cursor: uploading ? 'default' : 'pointer',
            transition: 'var(--tr-ui, all .2s)', marginBottom: pdfs.length ? 12 : 0,
          }}>
          <input ref={inputRef} type="file" accept=".pdf,application/pdf" multiple style={{ display: 'none' }}
            onChange={e => { handleFiles(e.target.files); e.target.value = '' }} />
          {uploading ? (
            <>
              <FaCircleNotch size={20} style={{ color: P, animation: 'pw-spin 1s linear infinite' }} />
              <div style={{ fontSize: 13, color: P, fontFamily: FONT, fontWeight: 700 }}>מעלה... {progress}%</div>
              <div style={{ width: '100%', maxWidth: 200, height: 4, background: BORDER, borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ height: '100%', background: P, width: `${progress}%`, transition: 'width .2s' }} />
              </div>
            </>
          ) : (
            <>
              <FaFileAlt size={22} style={{ color: isDragOver ? P : MUTED }} />
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: isDragOver ? P : TEXT, fontWeight: 700, fontSize: 14, fontFamily: FONT }}>
                  {isDragOver ? 'שחרר להעלאה' : 'גרור PDF לכאן'}
                </div>
                <div style={{ color: MUTED, fontSize: 12, fontFamily: FONT, marginTop: 3 }}>
                  או <span style={{ color: P, fontWeight: 600 }}>לחץ לבחירה</span> · PDF בלבד · עד 25MB
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Error */}
      {err && (
        <div style={{ padding: '8px 12px', borderRadius: 8, background: 'rgba(180,69,63,.1)', border: '1px solid rgba(180,69,63,.3)', color: '#B4453F', fontSize: 12, fontFamily: FONT, marginBottom: 8 }}>
          {err}
        </div>
      )}

      {/* PDF list */}
      {pdfs.map((pdf, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', background: 'rgba(var(--brand-rgb),0.06)', border: `1px solid rgba(var(--brand-rgb),0.19)`, borderRadius: 10, marginBottom: 7 }}>
          <FaFileAlt size={16} style={{ color: P, flexShrink: 0 }} />
          <span style={{ flex: 1, fontSize: 13, color: TEXT, fontFamily: FONT, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pdf.name}</span>
          <a href={pdf.url} target="_blank" rel="noopener noreferrer"
            style={{ fontSize: 11, color: P, fontWeight: 700, fontFamily: FONT, textDecoration: 'none', padding: '3px 8px', border: `1px solid rgba(var(--brand-rgb),0.27)`, borderRadius: 6 }}>
            תצוגה
          </a>
          <button onClick={() => removePdf(i)}
            style={{ background: 'rgba(180,69,63,.12)', border: '1px solid rgba(180,69,63,.35)', borderRadius: 6, color: '#B4453F', cursor: 'pointer', fontSize: 11, fontFamily: FONT, padding: '3px 8px' }}>
            הסר
          </button>
        </div>
      ))}
    </div>
  )
}

// ─── Step 6: Media upload (images + Cloudinary video) ─────────────────────────

function Step6({ d, upd, onUploadingChange }) {
  const imgInputRef      = useRef(null)
  const localVidRef      = useRef(null)
  const cloudVidRef      = useRef(null)
  const [uploading, setUploading] = useState(false)
  const setUploadingState = v => { setUploading(v); onUploadingChange?.(v) }
  const [progress,  setProgress]  = useState(0)
  const [uploadErr, setUploadErr] = useState('')
  const [isDragOver, setIsDragOver] = useState(false)
  const [dragIdx, setDragIdx] = useState(null)
  const [touchOverIdx, setTouchOverIdx] = useState(null)
  const itemRefs = useRef([])

  const doTouchMove = e => {
    if (dragIdx === null) return
    const touch = e.touches[0]
    let found = null
    itemRefs.current.forEach((el, i) => {
      if (!el) return
      const r = el.getBoundingClientRect()
      if (touch.clientX >= r.left && touch.clientX <= r.right && touch.clientY >= r.top && touch.clientY <= r.bottom) found = i
    })
    setTouchOverIdx(found)
  }

  const doTouchEnd = () => {
    if (dragIdx !== null && touchOverIdx !== null && touchOverIdx !== dragIdx) {
      const next = [...d.media]
      const [moved] = next.splice(dragIdx, 1)
      next.splice(touchOverIdx, 0, moved)
      upd('media', next)
    }
    setDragIdx(null)
    setTouchOverIdx(null)
  }

  const processImageFiles = async files => {
    const remaining = 20 - d.media.filter(m => m.type === 'image').length
    const toAdd = files.filter(f => f.type.startsWith('image/')).slice(0, remaining)
    if (!toAdd.length) return

    setUploadingState(true)
    setProgress(0)
    setUploadErr('')

    const uploaded = []
    for (let i = 0; i < toAdd.length; i++) {
      const file = toAdd[i]
      try {
        // Shrink the photo client-side first so Supabase Storage holds a small
        // optimised copy instead of the multi-MB original off the camera.
        const optimised = await compressForUpload(file)
        const { url } = await uploadDirect(optimised, 'image', p => setProgress(Math.round(((i + p) / toAdd.length) * 100)))
        uploaded.push({ url, name: file.name, type: 'image' })
      } catch (err) {
        setUploadErr(`שגיאה בהעלאת "${file.name}": ${err.message}`)
      }
    }

    if (uploaded.length > 0) upd('media', [...d.media, ...uploaded])
    setUploadingState(false)
    setProgress(0)
  }

  const addImages = async e => {
    await processImageFiles(Array.from(e.target.files))
    e.target.value = ''
  }

  const handleDrop = async e => {
    e.preventDefault()
    setIsDragOver(false)
    const files = Array.from(e.dataTransfer.files)
    await processImageFiles(files)
  }

  const handleDragOver = e => { e.preventDefault(); setIsDragOver(true) }
  const handleDragLeave = e => { if (!e.currentTarget.contains(e.relatedTarget)) setIsDragOver(false) }

  // Upload video to server → Supabase Storage → permanent URL
  const addServerVideos = async e => {
    const files = Array.from(e.target.files)
    if (!files.length) return
    const videoCount = d.media.filter(m => m.type === 'video').length
    const remaining  = 3 - videoCount
    const toAdd = files.filter(f => f.type.startsWith('video/')).slice(0, remaining)
    if (!toAdd.length) return

    setUploadingState(true)
    setProgress(0)
    setUploadErr('')

    const uploaded = []
    for (let i = 0; i < toAdd.length; i++) {
      const file = toAdd[i]
      try {
        const { url } = await uploadDirect(file, 'video', p => setProgress(Math.round(((i + p) / toAdd.length) * 100)))
        uploaded.push({ url, name: file.name, type: 'video', thumbnail: null })
      } catch (err) {
        setUploadErr(`שגיאה בהעלאת "${file.name}": ${err.message}`)
      }
    }

    if (uploaded.length > 0) upd('media', [...d.media, ...uploaded])
    setUploadingState(false)
    setProgress(0)
    e.target.value = ''
  }

  // Cloudinary upload → permanent hosted URL
  const addCloudinaryVideo = async e => {
    const file = e.target.files[0]
    if (!file) return
    setUploadErr('')

    if (CLOUDINARY_CLOUD === 'your-cloud-name') {
      setUploadErr('יש להגדיר את שם הענן (CLOUDINARY_CLOUD) בקוד לפני העלאת סרטונים.')
      e.target.value = ''
      return
    }

    setUploadingState(true)
    setProgress(0)
    try {
      const result = await uploadToCloudinary(file, setProgress)
      const thumbnail = result.secure_url
        .replace('/video/upload/', '/video/upload/so_0,w_800,q_auto,f_jpg/')
        .replace(/\.(mp4|mov|avi|webm|ogg)$/i, '.jpg')
      upd('media', [...d.media, {
        url: result.secure_url,
        name: file.name,
        type: 'video',
        thumbnail,
        cloudinaryId: result.public_id,
      }])
    } catch (err) {
      setUploadErr(`שגיאה בהעלאה: ${err.message}`)
    } finally {
      setUploadingState(false)
      setProgress(0)
      e.target.value = ''
    }
  }

  const remove = idx => upd('media', d.media.filter((_, i) => i !== idx))
  const imgCount   = d.media.filter(m => m.type === 'image').length
  const videoCount = d.media.filter(m => m.type === 'video').length

  return (
    <div>
      <h3 style={{ color: TEXT, fontSize: 20, fontWeight: 800, marginBottom: 8, marginTop: 0, fontFamily: FONT }}>
        תמונות וסרטונים
      </h3>
      <p style={{ color: MUTED, fontSize: 14, marginBottom: 24, lineHeight: 1.7, fontFamily: FONT }}>
        עד 20 תמונות + עד 3 סרטונים. תמונות איכותיות מגדילות משמעותית את הסיכוי למכירה מהירה.
      </p>

      {/* Hidden inputs */}
      <input ref={imgInputRef}  type="file" accept="image/*"  multiple style={{ display: 'none' }} onChange={addImages} />
      <input ref={localVidRef}  type="file" accept="video/*"  multiple style={{ display: 'none' }} onChange={addServerVideos} />
      <input ref={cloudVidRef}  type="file" accept="video/*"           style={{ display: 'none' }} onChange={addServerVideos} />

      {/* Drag & drop zone */}
      {imgCount < 20 && (
        <div
          onDrop={!uploading ? handleDrop : undefined}
          onDragOver={!uploading ? handleDragOver : undefined}
          onDragLeave={!uploading ? handleDragLeave : undefined}
          onClick={() => !uploading && imgInputRef.current?.click()}
          style={{
            border: `2px dashed ${uploading ? P : isDragOver ? P : BORDER}`,
            borderRadius: 16,
            background: uploading ? 'rgba(var(--brand-rgb),0.04)' : isDragOver ? 'rgba(var(--brand-rgb),0.08)' : DARK,
            padding: '28px 20px',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
            cursor: uploading ? 'default' : 'pointer', marginBottom: 14, transition: 'var(--tr-ui, all .2s)',
            transform: isDragOver ? 'scale(1.01)' : 'scale(1)',
          }}
        >
          {uploading ? (
            <>
              <FaCircleNotch size={26} style={{ color: P, animation: 'spin 0.8s linear infinite' }} />
              <div style={{ fontSize: 13, color: P, fontFamily: FONT, fontWeight: 700 }}>מעלה לענן... {progress}%</div>
              <div style={{ width: '80%', height: 5, background: 'rgba(var(--brand-rgb),0.13)', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ height: '100%', background: P, width: `${progress}%`, transition: 'width .2s', borderRadius: 99 }} />
              </div>
              <div style={{ fontSize: 11, color: MUTED, fontFamily: FONT }}>התמונות מועלות ל-Supabase Storage</div>
            </>
          ) : (
            <>
              <div style={{ width: 56, height: 56, borderRadius: '50%',
                background: isDragOver ? 'rgba(var(--brand-rgb),0.13)' : 'rgba(var(--brand-rgb),0.08)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'var(--tr-ui, all .2s)' }}>
                <FaCloudUploadAlt size={24} style={{ color: isDragOver ? P : MUTED, transition: 'color .2s' }} />
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: isDragOver ? P : TEXT, fontWeight: 700, fontSize: 15, fontFamily: FONT, marginBottom: 4 }}>
                  {isDragOver ? 'שחרר להוספה' : 'גרור תמונות לכאן'}
                </div>
                <div style={{ color: MUTED, fontSize: 13, fontFamily: FONT }}>
                  או <span style={{ color: P, fontWeight: 600 }}>לחץ לבחירת קבצים</span> &nbsp;·&nbsp; {imgCount}/20 תמונות
                </div>
                <div style={{ color: `${MUTED}88`, fontSize: 11, fontFamily: FONT, marginTop: 4 }}>
                  <BIcon name="cloud" size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:5 }}/>מועלה ישירות ל-Supabase Storage · {UPLOAD_ENGINE}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Video upload — up to 3 videos, stored permanently on Supabase Storage */}
      {videoCount < 3 && (
        <div style={{ marginBottom: 14 }}>
          <button onClick={() => !uploading && localVidRef.current?.click()}
            disabled={uploading}
            style={{ width: '100%', padding: '14px 16px', borderRadius: 12,
              border: `1.5px dashed ${uploading ? P : BORDER}`,
              background: uploading ? 'rgba(var(--brand-rgb),0.04)' : 'transparent',
              color: uploading ? P : MUTED, fontSize: 13,
              cursor: uploading ? 'default' : 'pointer', fontFamily: FONT,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
              transition: 'var(--tr-ui, all .2s)' }}
            onMouseEnter={e => { if (!uploading) { e.currentTarget.style.borderColor = P; e.currentTarget.style.color = P } }}
            onMouseLeave={e => { if (!uploading) { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.color = MUTED } }}>
            {uploading ? (
              <>
                <FaCircleNotch size={15} style={{ animation: 'pw-spin 1s linear infinite', flexShrink:0 }} />
                <span>מעלה סרטון... {progress}%</span>
                <div style={{ flex: 1, height: 4, background: BORDER, borderRadius: 2, overflow: 'hidden', maxWidth: 120 }}>
                  <div style={{ height: '100%', background: P, width: `${progress}%`, transition: 'width .3s' }} />
                </div>
              </>
            ) : (
              <>
                <FaVideo size={16} />
                <span>העלה סרטון מהמחשב</span>
                <span style={{ fontSize: 11, opacity: .6 }}>(עד 150MB · mp4 / mov / webm)</span>
              </>
            )}
          </button>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: MUTED, fontFamily: FONT }}>
            <span>סרטונים: {videoCount}/3</span>
            {videoCount > 0 && <span style={{ color: 'var(--au-green-text,#2A7A52)', fontWeight: 600 }}>✓ הסרטון נשמר בשרת ויוצג תמיד</span>}
          </div>
        </div>
      )}

      {uploadErr && (
        <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(180,69,63,.08)',
          border: '1px solid rgba(180,69,63,.3)', color: 'var(--au-red-text,#9E3A33)', fontSize: 13, marginBottom: 16, fontFamily: FONT }}>
          {uploadErr}
        </div>
      )}

      {/* External links: YouTube + Landing page */}
      <div style={{ marginBottom: 16, padding: '16px 18px', background: DARK, borderRadius: 12, border: `1px solid ${BORDER}` }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: P, marginBottom: 14, fontFamily: FONT, display: 'flex', alignItems: 'center', gap: 6 }}>
          <BIcon name="link" size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:5 }}/>קישורים חיצוניים
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={labelStyle}>קישור יוטיוב / סרטון</label>
            <input value={d.youtubeUrl || ''} placeholder="https://www.youtube.com/watch?v=..."
              onChange={e => upd('youtubeUrl', e.target.value)}
              style={{ ...fieldStyle, direction: 'ltr' }}
              onFocus={e => e.target.style.borderColor = P}
              onBlur={e  => e.target.style.borderColor = BORDER} />
            {d.youtubeUrl && !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)/.test(d.youtubeUrl) && (
              <div style={{ marginTop: 4, fontSize: 11.5, color: 'var(--au-amber-text,#8A5A12)', fontFamily: FONT }}>
                <BIcon name="alert" size={15} style={{ display:'inline-block', verticalAlign:'-3px', marginInlineEnd:5 }}/>אנא הכנס קישור יוטיוב תקין
              </div>
            )}
          </div>
          <div>
            <label style={labelStyle}>דף נחיתה / קישור חיצוני</label>
            <input value={d.landingPageUrl || ''} placeholder="https://..."
              onChange={e => upd('landingPageUrl', e.target.value)}
              style={{ ...fieldStyle, direction: 'ltr' }}
              onFocus={e => e.target.style.borderColor = P}
              onBlur={e  => e.target.style.borderColor = BORDER} />
          </div>
        </div>
      </div>

      {/* Project logo */}
      <div style={{ marginBottom: 16, padding: '14px 18px', background: DARK, borderRadius: 12, border: `1px solid ${BORDER}` }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: P, marginBottom: 12, fontFamily: FONT }}>
          לוגו הפרויקט <span style={{ fontWeight: 400, color: MUTED, fontSize: 12 }}>— יוצג מתחת לגלריית התמונות</span>
        </div>
        {d.logo ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            {/* Live preview — centered */}
            <div style={{ width: '100%', display: 'flex', justifyContent: 'center', padding: '12px 0', background: 'rgba(var(--ov),.03)', borderRadius: 10, border: `1px dashed ${BORDER}` }}>
              <img src={d.logo} alt="לוגו" style={{ height: d.logoSize || 72, maxWidth: '90%', objectFit: 'contain' }} />
            </div>
            {/* Size slider */}
            <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12 }}>
              <span style={{ fontSize: 12, color: MUTED, fontFamily: FONT, flexShrink: 0 }}>גודל: {d.logoSize || 72}px</span>
              <input type="range" min={36} max={240} step={4} value={d.logoSize || 72}
                onChange={e => upd('logoSize', Number(e.target.value))}
                style={{ flex: 1, accentColor: P }} />
              <span style={{ fontSize: 11, color: MUTED, fontFamily: FONT, flexShrink: 0 }}>קטן ← → גדול</span>
            </div>
            <button onClick={() => upd('logo', '')}
              style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid rgba(180,69,63,.4)',
                background: 'rgba(180,69,63,.1)', color: '#B4453F', cursor: 'pointer', fontSize: 12, fontFamily: FONT }}>
              הסר לוגו
            </button>
          </div>
        ) : (
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '9px 16px',
            borderRadius: 10, border: `1.5px dashed ${BORDER}`, cursor: 'pointer',
            color: MUTED, fontSize: 13, fontFamily: FONT, transition: 'var(--tr-ui, all .2s)' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = P; e.currentTarget.style.color = P }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = BORDER; e.currentTarget.style.color = MUTED }}>
            <FaCloudUploadAlt size={14} />
            העלה לוגו — PNG / SVG / JPEG
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={async e => {
              const f = e.target.files[0]
              if (!f) return
              // Upload the logo like any photo (never inline base64 — it would ride along in every list response)
              let url
              try { url = (await uploadDirect(await compressForUpload(f, { max: 600 }), 'image')).url } catch { url = await compressImage(f) }
              upd('logo', url)
              e.target.value = ''
            }} />
          </label>
        )}
      </div>

      {/* Media grid — drag to reorder images */}
      {d.media.length > 0 && (
        <>
          <MediaDownloadBar dark asset={assetFromProperty({ id: 'wizard', title: d.title || 'נכס', images: d.media.filter(m => m.type === 'image').map(m => m.url), videos: d.media.filter(m => m.type === 'video').map(m => ({ url: m.url })), pdfs: d.pdfs || [] })}/>
          <div style={{ fontSize: 12, color: MUTED, fontFamily: FONT, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ opacity: .6 }}>↕</span> גרור תמונות לשינוי סדר · תמונה ראשונה = תמונה ראשית
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px,1fr))', gap: 10 }}>
            {d.media.map((item, i) => (
              <div
                key={i}
                ref={el => itemRefs.current[i] = el}
                draggable={item.type === 'image'}
                onDragStart={() => setDragIdx(i)}
                onDragOver={e => { e.preventDefault() }}
                onDrop={e => {
                  e.preventDefault()
                  if (dragIdx === null || dragIdx === i) return
                  const next = [...d.media]
                  const [moved] = next.splice(dragIdx, 1)
                  next.splice(i, 0, moved)
                  upd('media', next)
                  setDragIdx(null)
                }}
                onDragEnd={() => setDragIdx(null)}
                onTouchStart={item.type === 'image' ? () => setDragIdx(i) : undefined}
                onTouchMove={item.type === 'image' ? doTouchMove : undefined}
                onTouchEnd={item.type === 'image' ? doTouchEnd : undefined}
                style={{
                  position: 'relative', aspectRatio: '4/3',
                  borderRadius: 12, overflow: 'hidden',
                  border: (dragIdx === i || touchOverIdx === i) ? `2px solid ${P}` : `1px solid ${BORDER}`,
                  cursor: item.type === 'image' ? 'grab' : 'default',
                  opacity: dragIdx === i ? 0.5 : 1,
                  touchAction: item.type === 'image' ? 'none' : 'auto',
                  transition: 'opacity .15s, border-color .15s',
                }}>
                {item.type === 'video' ? (
                  <>
                    {item.thumbnail
                      ? <img src={item.thumbnail} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <video src={item.url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted preload="metadata" />
                    }
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                      justifyContent: 'center', background: 'rgba(0,0,0,0.35)' }}>
                      <div style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(var(--ov),.2)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' }}>
                        <FaPlay size={14} style={{ color: '#fff', marginRight: -2 }} />
                      </div>
                    </div>
                    <div style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(var(--brand-rgb),0.93)',
                      color: '#fff', fontSize: 10, fontWeight: 700, padding: '2px 7px',
                      borderRadius: 5, fontFamily: FONT, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <FaVideo size={9} /> וידאו
                    </div>
                  </>
                ) : (
                  <img src={item.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} />
                )}
                {i === 0 && item.type === 'image' && (
                  <div style={{ position: 'absolute', top: 6, right: 6, background: P,
                    color: '#fff', fontSize: 10.5, fontWeight: 700, padding: '3px 8px',
                    borderRadius: 6, fontFamily: FONT }}>ראשית</div>
                )}
                <button onClick={() => remove(i)}
                  style={{ position: 'absolute', top: 6, left: 6, width: 24, height: 24,
                    borderRadius: '50%', background: 'rgba(0,0,0,0.7)', border: 'none',
                    color: '#fff', cursor: 'pointer', fontSize: 12,
                    display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ marginTop: 20, padding: '14px 18px', borderRadius: 12,
        background: 'rgba(47,138,95,0.06)', border: `1px solid rgba(47,138,95,0.15)`, color: 'rgba(47,138,95,0.8)', fontSize: 13.5,
        lineHeight: 1.7, fontFamily: FONT, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
        <FaCamera size={14} style={{ flexShrink: 0, marginTop: 2 }} />
        <span><strong>המלצות:</strong> אור טבעי, חדרים מסודרים, מבט רחב. תמונת הכניסה / סלון כתמונה ראשית.</span>
      </div>

      {/* PDF documents & project plans */}
      <div style={{ marginTop: 24, borderTop: `1px solid ${BORDER}`, paddingTop: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: TEXT, fontFamily: FONT, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
          <FaFileAlt size={15} style={{ color: P }} /> מסמכי PDF ותוכניות פרויקט
        </div>
        <div style={{ fontSize: 13, color: MUTED, fontFamily: FONT, marginBottom: 14 }}>
          העלה קבצי מידע, תוכניות, נספחים — הלקוח יצטרך להשאיר פרטים לפני ההורדה.
        </div>
        <PdfUploader pdfs={d.pdfs} onUpdate={pdfs => upd('pdfs', pdfs)} adminToken={adminToken()} />
      </div>
    </div>
  )
}

// ─── Step 7: Summary ──────────────────────────────────────────────────────────

const SUMMARY_ROWS = [
  { key: 'txType',      Icon: FaTag,          label: 'סוג עסקה',  fmt: (v)    => v === 'sale' ? 'מכירה' : 'השכרה' },
  { key: 'propType',    Icon: FaHome,          label: 'סוג נכס',   fmt: (v)    => v },
  { key: '_address',    Icon: FaMapMarkerAlt,  label: 'כתובת',     fmt: (_,d)  => [d.street, d.houseNum, d.city, d.neighborhood].filter(Boolean).join(', ') },
  { key: '_floor',      Icon: FaLayerGroup,    label: 'קומה',      fmt: (_,d)  => d.floor ? `${d.floor}${d.totalFloors ? ` / ${d.totalFloors}` : ''}` : '' },
  { key: 'rooms',       Icon: FaBed,           label: 'חדרים',     fmt: (v)    => v ? `${v} חדרים` : '' },
  { key: 'size',        Icon: FaRulerCombined, label: 'שטח',       fmt: (v)    => v ? `${v} מ"ר` : '' },
  { key: '_condition',  Icon: FaCheck,         label: 'מצב',       fmt: (_,d)  => CONDITIONS.find(c => c.v === d.condition)?.l || '' },
  { key: 'price',       Icon: FaMoneyBill,     label: 'מחיר',      fmt: (v)    => v ? `₪${v}` : '' },
  { key: '_entry',      Icon: FaCalendarAlt,   label: 'כניסה',     fmt: (_,d)  => d.entryFlex ? 'גמיש / מיידי' : d.entryDate },
  { key: '_amenities',  Icon: FaCog,           label: 'מאפיינים',  fmt: (_,d)  => amenityListFor(d).filter(a => d.amenities[a.k]).map(a => a.l).join(' • ') },
  { key: 'description', Icon: FaFileAlt,       label: 'תיאור',     fmt: (v)    => v },
  { key: '_contact',    Icon: FaPhone,         label: 'איש קשר',   fmt: (_,d)  => `${d.contactName} | ${d.contactPhone}` },
]

function Step7({ d }) {
  const summaryText = [
    `סוג עסקה: ${d.txType === 'sale' ? 'מכירה' : 'השכרה'}`,
    `סוג נכס: ${d.propType}`,
    `כתובת: ${d.street} ${d.houseNum}, ${d.city}`,
    d.rooms     ? `חדרים: ${d.rooms}` : '',
    d.size      ? `שטח: ${d.size} מ"ר` : '',
    d.price     ? `מחיר: ₪${d.price}` : '',
    d.entryDate ? `כניסה: ${d.entryFlex ? 'גמיש' : d.entryDate}` : '',
    d.description ? `תיאור: ${d.description}` : '',
    `איש קשר: ${d.contactName} | ${d.contactPhone}`,
    '',
    'פורסם דרך מערכת אפיק הנחל נדל"ן',
  ].filter(Boolean).join('\n')

  const [copied, setCopied] = useState(false)
  const copy = useCallback(() => {
    navigator.clipboard.writeText(summaryText).then(() => {
      setCopied(true); setTimeout(() => setCopied(false), 2000)
    })
  }, [summaryText])

  return (
    <div>
      <h3 style={{ color: TEXT, fontSize: 20, fontWeight: 800, marginBottom: 24, marginTop: 0, fontFamily: FONT }}>
        סיכום הנכס
      </h3>
      <div style={{ background: BG_CARD, borderRadius: 18, padding: '20px 22px',
        border: `1.5px solid ${BORDER}`, marginBottom: 24, lineHeight: 1.85 }}>
        {SUMMARY_ROWS.map(row => {
          const val = row.fmt(d[row.key], d)
          if (!val) return null
          return (
            <div key={row.label} style={{ display: 'flex', gap: 10, marginBottom: 8, alignItems: 'flex-start' }}>
              <row.Icon size={13} style={{ flexShrink: 0, color: P, marginTop: 3 }} />
              <span style={{ color: MUTED, minWidth: 80, flexShrink: 0, fontSize: 13.5, fontFamily: FONT }}>{row.label}:</span>
              <span style={{ color: TEXT, fontSize: 14, fontWeight: 600, fontFamily: FONT }}>{val}</span>
            </div>
          )
        })}
      </div>
      {d.media.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(90px,1fr))', gap: 8, marginBottom: 24 }}>
          {d.media.map((item, i) => (
            <div key={i} style={{ aspectRatio: '4/3', borderRadius: 10, overflow: 'hidden',
              border: `1px solid ${BORDER}`, position: 'relative' }}>
              <img src={item.thumbnail || item.url} alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              {item.type === 'video' && (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
                  justifyContent: 'center', background: 'rgba(0,0,0,.4)' }}>
                  <FaPlay size={12} style={{ color: '#fff' }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <button onClick={copy}
          style={{ padding: '14px', borderRadius: 14, border: `1.5px solid ${P}`,
            background: copied ? P : 'rgba(var(--brand-rgb),.13)', color: copied ? '#fff' : P,
            fontSize: 15, fontWeight: 700, cursor: 'pointer', transition: 'var(--tr-ui, all .22s)', fontFamily: FONT,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <FaCopy size={14} /> {copied ? 'הועתק!' : 'העתק פרטים'}
        </button>
        <button onClick={() => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(summaryText)}`, '_blank')}
          style={{ padding: '14px', borderRadius: 14, border: `1.5px solid ${G}`,
            background: 'rgba(47,138,95,0.13)', color: G, fontSize: 15, fontWeight: 700,
            cursor: 'pointer', transition: 'var(--tr-ui, all .22s)', fontFamily: FONT,
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
          onMouseEnter={e => { e.currentTarget.style.background = G; e.currentTarget.style.color = '#fff' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'rgba(47,138,95,0.13)'; e.currentTarget.style.color = G }}>
          <FaWhatsapp size={16} /> שלח בוואטסאפ
        </button>
      </div>
    </div>
  )
}

// ─── Main Wizard ──────────────────────────────────────────────────────────────

const STEP_COMPONENTS = [Step1, Step2, Step3, Step4, Step5, Step6, Step7]

const WIZARD_DRAFT_KEY = 'afik_wizard_draft'

export default function PropertyWizard({ onClose, onPublish, initialData, editId, govmapToken }) {
  const [step, setStep]             = useState(1)
  const [data, setData]             = useState(() => {
    if (initialData) return { ...INIT, ...initialData }
    try {
      const saved = localStorage.getItem(WIZARD_DRAFT_KEY)
      return saved ? { ...INIT, ...JSON.parse(saved) } : INIT
    } catch { return INIT }
  })
  const [showPublishModal, setShowPublishModal] = useState(false)
  const [draftSaved, setDraftSaved] = useState(false)
  const [mediaUploading, setMediaUploading] = useState(false)
  const glowRef = useRef(null)

  // Auto-save on every change
  useEffect(() => {
    try { localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(data)) } catch {}
  }, [data])

  const handleSaveDraft = () => {
    try { localStorage.setItem(WIZARD_DRAFT_KEY, JSON.stringify(data)) } catch {}
    setDraftSaved(true)
    setTimeout(() => setDraftSaved(false), 2500)
  }

  const upd = useCallback((key, val) => setData(prev => ({ ...prev, [key]: val })), [])

  const handleMouseMove = useCallback(e => {
    if (!glowRef.current) return
    const rect  = glowRef.current.getBoundingClientRect()
    const angle = Math.atan2(e.clientY - (rect.top + rect.height/2), e.clientX - (rect.left + rect.width/2))
    glowRef.current.style.setProperty('--bh-rot', `${angle}rad`)
  }, [])

  const canNext = () => {
    if (step === 1) return data.txType && data.propType && data.contactName && data.contactPhone
    if (step === 2) return !!(data.city || data.gush)
    if (step === 3) return data.rooms && data.size && data.condition
    return true
  }

  const handleFinish = () => {
    // If user chose draft in Step 1, skip the modal and save directly
    if (data.publishMode === 'draft') { handlePublish(true); return }
    setShowPublishModal(true)
  }

  const handlePublish = (isDraft) => {
    setShowPublishModal(false)
    if (!isDraft && !editId) {
      try { localStorage.removeItem(WIZARD_DRAFT_KEY) } catch {}
    }
    if (onPublish) {
      const prop = wizardToProperty(data, isDraft)
      onPublish(editId ? { ...prop, id: editId } : prop, isDraft)
    } else {
      onClose()
    }
  }

  const StepComp = STEP_COMPONENTS[step - 1]
  // the current step stays in view in the phone's strip, and each step opens at its top
  useEffect(() => {
    try { document.querySelector('.pw-step.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const b = document.querySelector('.pw-body'); if (b) b.scrollTop = 0 } catch {}
  }, [step])

  return (
    <div className="pw-root" onMouseDown={e => { if (e.target === e.currentTarget) { /* a click outside never closes: the form keeps its work */ } }}>
      <style>{PW_CSS}</style>
      <div className="pw-dlg" role="dialog" aria-modal="true" aria-labelledby="pw-title" onClick={e => e.stopPropagation()}>

        {/* ── Header ── */}
        <div className="pw-head">
          <div style={{ minWidth: 0 }}>
            <div className="pw-title" id="pw-title">{editId ? 'עריכת נכס' : 'פרסום נכס חדש'}{data.title ? <span className="pw-title-sub"> · {data.title}</span> : null}</div>
            <div className="pw-sub">שלב {step} מתוך {STEPS.length} · {STEPS[step - 1].title}</div>
          </div>
          <button className="pw-x" onClick={onClose} aria-label="סגירה" title="סגירה (הטיוטה נשמרת)"><FaTimes /></button>
          <div className="pw-prog" aria-hidden="true"><span style={{ width: `${(step / STEPS.length) * 100}%` }}/></div>
        </div>

        <div className="pw-main">
          {/* ── Steps: a rail on a wide screen, a strip on a narrow one ── */}
          <nav className="pw-steps" aria-label="שלבי האשף">
            {STEPS.map(s => {
              const done = step > s.id, current = step === s.id
              return (
                <button key={s.id} type="button" className={`pw-step${current ? ' on' : ''}${done ? ' done' : ''}`}
                  aria-current={current ? 'step' : undefined} onClick={() => setStep(s.id)}>
                  <span className="pw-step-n">{done ? <FaCheck size={10}/> : s.id}</span>
                  <span className="pw-step-t">{s.title}</span>
                </button>
              )
            })}
          </nav>

          {/* ── Step content ── */}
          <div className="pw-body">
            <div className="pw-inner">
              <StepComp d={data} upd={upd} govmapToken={govmapToken} onUploadingChange={setMediaUploading} />
            </div>
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="pw-foot">
          {step > 1
            ? <button className="pw-b2" onClick={() => setStep(s => Math.max(1, s - 1))}><FaChevronRight size={11} /> חזרה</button>
            : <span className="pw-foot-sp"/>}
          <span className="pw-foot-gap"/>
          <button className={`pw-b3${draftSaved ? ' ok' : ''}`} onClick={handleSaveDraft}>
            {draftSaved ? <><FaCheck size={11} /> נשמר בטיוטות</> : <><FaSave size={11} /> שמירת טיוטה</>}
          </button>
          {step < STEPS.length ? (
            <button onClick={() => !mediaUploading && canNext() && setStep(s => s + 1)} className="pw-b1"
              disabled={!canNext() || mediaUploading}>
              {mediaUploading ? <><FaCircleNotch size={13} style={{ animation: 'pw-spin 1s linear infinite' }} /> מעלה...</> : <>המשך <FaChevronLeft size={12} /></>}
            </button>
          ) : (
            <button onClick={!mediaUploading ? handleFinish : undefined} className="pw-b1 go" disabled={mediaUploading}>
              {mediaUploading ? <><FaCircleNotch size={13} style={{ animation: 'pw-spin 1s linear infinite' }} /> מעלה...</> : <><FaCheck size={13} /> סיום ופרסום</>}
            </button>
          )}
        </div>
      </div>

      {/* Publish / Draft decision modal */}
      {showPublishModal && (
        <PublishModal
          onPublish={() => handlePublish(false)}
          onDraft={() => handlePublish(true)}
          onCancel={() => setShowPublishModal(false)}
        />
      )}
    </div>
  )
}
