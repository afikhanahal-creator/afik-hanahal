// The generic icon libraries the admin used (Font Awesome through react-icons, Lucide) drawn with Afik Hanahal's own icons.
// A screen imports the same names from here, so `<FaPhone size={12}/>` / `<Phone size={16}/>` keep working and look like the
// brand. Channel logos (WhatsApp, Facebook, Instagram…), spinners, drag grips and the property amenity pictograms stay the
// originals — they are not mapped here. Font Awesome's glyphs fill their box, so a line icon is drawn 1.3× bigger to match.
import { BIcon } from './brandIcons.jsx'

const make = (name, scale, label) => {
  const C = ({ size, style, className, color, title, strokeWidth }) => {
    const n = typeof size === 'number' ? size : parseFloat(size) || (scale > 1 ? 14 : 18)
    return <BIcon name={name} size={Math.round(n * scale)} sw={strokeWidth ? Math.max(1.2, Number(strokeWidth) * 0.8) : 1.6} className={className} title={title}
      style={color ? { color, ...style } : style}/>
  }
  C.displayName = label
  return C
}
const FA = {
  FaArrowDown: 'arrowDown', FaArrowLeft: 'arrowLeft', FaArrowRight: 'arrowRight', FaArrowUp: 'arrowUp', FaBan: 'ban', FaBell: 'bell', FaBolt: 'bolt',
  FaBuilding: 'building', FaBullhorn: 'megaphone', FaBullseye: 'target', FaCalendarAlt: 'calendar', FaCalendarCheck: 'calendar', FaCamera: 'camera',
  FaChartBar: 'bars', FaChartLine: 'trend', FaCheck: 'check', FaCheckCircle: 'checkCircle', FaChevronDown: 'chevronDown', FaChevronLeft: 'chevronLeft',
  FaChevronRight: 'chevronRight', FaClipboardList: 'intake', FaClock: 'clock', FaClone: 'copy', FaCloudUploadAlt: 'cloud', FaCog: 'sliders',
  FaCommentAlt: 'chat', FaCommentDots: 'chat', FaComments: 'chat', FaCopy: 'copy', FaDownload: 'download', FaEdit: 'pencil', FaPen: 'pencil',
  FaPencilAlt: 'pencil', FaEllipsisV: 'more', FaEnvelope: 'mail', FaExclamationTriangle: 'alert', FaExternalLinkAlt: 'external', FaEye: 'eye',
  FaEyeSlash: 'eyeOff', FaFileAlt: 'doc', FaFileSignature: 'sign', FaFire: 'hot', FaFlag: 'flag', FaGlobe: 'globe', FaHistory: 'clock', FaHome: 'home',
  FaHourglassHalf: 'waiting', FaImage: 'image', FaInbox: 'inbox', FaInfoCircle: 'info', FaKey: 'key', FaLayerGroup: 'layers', FaLightbulb: 'idea',
  FaLink: 'link', FaListAlt: 'form', FaLock: 'lock', FaMagic: 'spark', FaMapMarkerAlt: 'pin', FaMicrophone: 'mic', FaMinus: 'minus', FaPaperPlane: 'send',
  FaPhone: 'phone', FaPhoneAlt: 'phone', FaPlay: 'play', FaPlus: 'plus', FaPowerOff: 'power', FaProjectDiagram: 'flow', FaQuestionCircle: 'question',
  FaRedo: 'refresh', FaSync: 'refresh', FaSyncAlt: 'refresh', FaUndo: 'undo', FaRegSmile: 'smile', FaRobot: 'robot', FaRulerCombined: 'ruler', FaSave: 'save',
  FaSearch: 'search', FaShareAlt: 'share', FaShieldAlt: 'shield', FaSnowflake: 'cold', FaStar: 'star', FaStickyNote: 'note', FaSun: 'sun', FaMoon: 'moon',
  FaTag: 'tag', FaTasks: 'form', FaTimes: 'x', FaTimesCircle: 'xCircle', FaTools: 'sliders', FaTrash: 'trash', FaUser: 'person', FaUserCheck: 'personCheck',
  FaUserPlus: 'personPlus', FaUsers: 'people', FaVideo: 'film', FaDesktop: 'monitor', FaDatabase: 'server', FaHandshake: 'people', FaRoute: 'flow',
  FaBullseyeArrow: 'target', FaMinusCircle: 'minus', FaUserShield: 'shield', FaLevelDownAlt: 'arrowDown', FaRandom: 'refresh', FaRocket: 'spark',
}
const LU = {
  AlertCircle: 'alert', AlertTriangle: 'alert', Archive: 'archive', BarChart3: 'bars', Bell: 'bell', Building2: 'building', Calendar: 'calendar',
  CalendarClock: 'calendar', Check: 'check', CheckCircle2: 'checkCircle', ChevronDown: 'chevronDown', ChevronLeft: 'chevronLeft', ChevronRight: 'chevronRight',
  Clock: 'clock', Cloud: 'cloud', Copy: 'copy', Download: 'download', ExternalLink: 'external', Eye: 'eye', EyeOff: 'eyeOff', FileSignature: 'sign',
  FileText: 'doc', Filter: 'funnel', FolderKanban: 'folder', Forward: 'forward', Hash: 'hash', Inbox: 'inbox', Layers: 'layers', LayoutTemplate: 'layout',
  Link2: 'link', Mail: 'mail', MessageCircle: 'chat', MessageSquare: 'chat', Minus: 'minus', MoreHorizontal: 'moreH', MoreVertical: 'more', PenLine: 'pencil',
  Pencil: 'pencil', Phone: 'phone', Plus: 'plus', RefreshCw: 'refresh', Save: 'save', Search: 'search', Send: 'send', Settings: 'sliders', Settings2: 'sliders',
  Smile: 'smile', Star: 'star', StickyNote: 'note', Table2: 'table', Tag: 'tag', Trash2: 'trash', Undo2: 'undo', Upload: 'upload', User: 'person',
  UserRound: 'person', UserPlus: 'personPlus', Users: 'people', X: 'x', XCircle: 'xCircle', Zap: 'bolt', ZoomIn: 'zoomIn', ZoomOut: 'zoomOut', Wand2: 'spark',
}

// Font Awesome names
export const FaArrowDown = make('arrowDown', 1.3, 'FaArrowDown')
export const FaArrowLeft = make('arrowLeft', 1.3, 'FaArrowLeft')
export const FaArrowRight = make('arrowRight', 1.3, 'FaArrowRight')
export const FaArrowUp = make('arrowUp', 1.3, 'FaArrowUp')
export const FaBan = make('ban', 1.3, 'FaBan')
export const FaBell = make('bell', 1.3, 'FaBell')
export const FaBolt = make('bolt', 1.3, 'FaBolt')
export const FaBuilding = make('building', 1.3, 'FaBuilding')
export const FaBullhorn = make('megaphone', 1.3, 'FaBullhorn')
export const FaBullseye = make('target', 1.3, 'FaBullseye')
export const FaCalendarAlt = make('calendar', 1.3, 'FaCalendarAlt')
export const FaCalendarCheck = make('calendar', 1.3, 'FaCalendarCheck')
export const FaCamera = make('camera', 1.3, 'FaCamera')
export const FaChartBar = make('bars', 1.3, 'FaChartBar')
export const FaChartLine = make('trend', 1.3, 'FaChartLine')
export const FaCheck = make('check', 1.3, 'FaCheck')
export const FaCheckCircle = make('checkCircle', 1.3, 'FaCheckCircle')
export const FaChevronDown = make('chevronDown', 1.3, 'FaChevronDown')
export const FaChevronLeft = make('chevronLeft', 1.3, 'FaChevronLeft')
export const FaChevronRight = make('chevronRight', 1.3, 'FaChevronRight')
export const FaClipboardList = make('intake', 1.3, 'FaClipboardList')
export const FaClock = make('clock', 1.3, 'FaClock')
export const FaClone = make('copy', 1.3, 'FaClone')
export const FaCloudUploadAlt = make('cloud', 1.3, 'FaCloudUploadAlt')
export const FaCog = make('sliders', 1.3, 'FaCog')
export const FaCommentAlt = make('chat', 1.3, 'FaCommentAlt')
export const FaCommentDots = make('chat', 1.3, 'FaCommentDots')
export const FaComments = make('chat', 1.3, 'FaComments')
export const FaCopy = make('copy', 1.3, 'FaCopy')
export const FaDownload = make('download', 1.3, 'FaDownload')
export const FaEdit = make('pencil', 1.3, 'FaEdit')
export const FaPen = make('pencil', 1.3, 'FaPen')
export const FaPencilAlt = make('pencil', 1.3, 'FaPencilAlt')
export const FaEllipsisV = make('more', 1.3, 'FaEllipsisV')
export const FaEnvelope = make('mail', 1.3, 'FaEnvelope')
export const FaExclamationTriangle = make('alert', 1.3, 'FaExclamationTriangle')
export const FaExternalLinkAlt = make('external', 1.3, 'FaExternalLinkAlt')
export const FaEye = make('eye', 1.3, 'FaEye')
export const FaEyeSlash = make('eyeOff', 1.3, 'FaEyeSlash')
export const FaFileAlt = make('doc', 1.3, 'FaFileAlt')
export const FaFileSignature = make('sign', 1.3, 'FaFileSignature')
export const FaFire = make('hot', 1.3, 'FaFire')
export const FaFlag = make('flag', 1.3, 'FaFlag')
export const FaGlobe = make('globe', 1.3, 'FaGlobe')
export const FaHistory = make('clock', 1.3, 'FaHistory')
export const FaHome = make('home', 1.3, 'FaHome')
export const FaHourglassHalf = make('waiting', 1.3, 'FaHourglassHalf')
export const FaImage = make('image', 1.3, 'FaImage')
export const FaInbox = make('inbox', 1.3, 'FaInbox')
export const FaInfoCircle = make('info', 1.3, 'FaInfoCircle')
export const FaKey = make('key', 1.3, 'FaKey')
export const FaLayerGroup = make('layers', 1.3, 'FaLayerGroup')
export const FaLightbulb = make('idea', 1.3, 'FaLightbulb')
export const FaLink = make('link', 1.3, 'FaLink')
export const FaListAlt = make('form', 1.3, 'FaListAlt')
export const FaLock = make('lock', 1.3, 'FaLock')
export const FaMagic = make('spark', 1.3, 'FaMagic')
export const FaMapMarkerAlt = make('pin', 1.3, 'FaMapMarkerAlt')
export const FaMicrophone = make('mic', 1.3, 'FaMicrophone')
export const FaMinus = make('minus', 1.3, 'FaMinus')
export const FaPaperPlane = make('send', 1.3, 'FaPaperPlane')
export const FaPhone = make('phone', 1.3, 'FaPhone')
export const FaPhoneAlt = make('phone', 1.3, 'FaPhoneAlt')
export const FaPlay = make('play', 1.3, 'FaPlay')
export const FaPlus = make('plus', 1.3, 'FaPlus')
export const FaPowerOff = make('power', 1.3, 'FaPowerOff')
export const FaProjectDiagram = make('flow', 1.3, 'FaProjectDiagram')
export const FaQuestionCircle = make('question', 1.3, 'FaQuestionCircle')
export const FaRedo = make('refresh', 1.3, 'FaRedo')
export const FaSync = make('refresh', 1.3, 'FaSync')
export const FaSyncAlt = make('refresh', 1.3, 'FaSyncAlt')
export const FaUndo = make('undo', 1.3, 'FaUndo')
export const FaRegSmile = make('smile', 1.3, 'FaRegSmile')
export const FaRobot = make('robot', 1.3, 'FaRobot')
export const FaRulerCombined = make('ruler', 1.3, 'FaRulerCombined')
export const FaSave = make('save', 1.3, 'FaSave')
export const FaSearch = make('search', 1.3, 'FaSearch')
export const FaShareAlt = make('share', 1.3, 'FaShareAlt')
export const FaShieldAlt = make('shield', 1.3, 'FaShieldAlt')
export const FaSnowflake = make('cold', 1.3, 'FaSnowflake')
export const FaStar = make('star', 1.3, 'FaStar')
export const FaStickyNote = make('note', 1.3, 'FaStickyNote')
export const FaSun = make('sun', 1.3, 'FaSun')
export const FaMoon = make('moon', 1.3, 'FaMoon')
export const FaTag = make('tag', 1.3, 'FaTag')
export const FaTasks = make('form', 1.3, 'FaTasks')
export const FaTimes = make('x', 1.3, 'FaTimes')
export const FaTimesCircle = make('xCircle', 1.3, 'FaTimesCircle')
export const FaTools = make('sliders', 1.3, 'FaTools')
export const FaTrash = make('trash', 1.3, 'FaTrash')
export const FaUser = make('person', 1.3, 'FaUser')
export const FaUserCheck = make('personCheck', 1.3, 'FaUserCheck')
export const FaUserPlus = make('personPlus', 1.3, 'FaUserPlus')
export const FaUsers = make('people', 1.3, 'FaUsers')
export const FaVideo = make('film', 1.3, 'FaVideo')
export const FaDesktop = make('monitor', 1.3, 'FaDesktop')
export const FaDatabase = make('server', 1.3, 'FaDatabase')
export const FaHandshake = make('people', 1.3, 'FaHandshake')
export const FaRoute = make('flow', 1.3, 'FaRoute')
export const FaBullseyeArrow = make('target', 1.3, 'FaBullseyeArrow')
export const FaMinusCircle = make('minus', 1.3, 'FaMinusCircle')
export const FaUserShield = make('shield', 1.3, 'FaUserShield')
export const FaLevelDownAlt = make('arrowDown', 1.3, 'FaLevelDownAlt')
export const FaRandom = make('refresh', 1.3, 'FaRandom')
export const FaRocket = make('spark', 1.3, 'FaRocket')
// Lucide names
export const AlertCircle = make('alert', 1, 'AlertCircle')
export const AlertTriangle = make('alert', 1, 'AlertTriangle')
export const Archive = make('archive', 1, 'Archive')
export const BarChart3 = make('bars', 1, 'BarChart3')
export const Bell = make('bell', 1, 'Bell')
export const Building2 = make('building', 1, 'Building2')
export const Calendar = make('calendar', 1, 'Calendar')
export const CalendarClock = make('calendar', 1, 'CalendarClock')
export const Check = make('check', 1, 'Check')
export const CheckCircle2 = make('checkCircle', 1, 'CheckCircle2')
export const ChevronDown = make('chevronDown', 1, 'ChevronDown')
export const ChevronLeft = make('chevronLeft', 1, 'ChevronLeft')
export const ChevronRight = make('chevronRight', 1, 'ChevronRight')
export const Clock = make('clock', 1, 'Clock')
export const Cloud = make('cloud', 1, 'Cloud')
export const Copy = make('copy', 1, 'Copy')
export const Download = make('download', 1, 'Download')
export const ExternalLink = make('external', 1, 'ExternalLink')
export const Eye = make('eye', 1, 'Eye')
export const EyeOff = make('eyeOff', 1, 'EyeOff')
export const FileSignature = make('sign', 1, 'FileSignature')
export const FileText = make('doc', 1, 'FileText')
export const Filter = make('funnel', 1, 'Filter')
export const FolderKanban = make('folder', 1, 'FolderKanban')
export const Forward = make('forward', 1, 'Forward')
export const Hash = make('hash', 1, 'Hash')
export const Inbox = make('inbox', 1, 'Inbox')
export const Layers = make('layers', 1, 'Layers')
export const LayoutTemplate = make('layout', 1, 'LayoutTemplate')
export const Link2 = make('link', 1, 'Link2')
export const Mail = make('mail', 1, 'Mail')
export const MessageCircle = make('chat', 1, 'MessageCircle')
export const MessageSquare = make('chat', 1, 'MessageSquare')
export const Minus = make('minus', 1, 'Minus')
export const MoreHorizontal = make('moreH', 1, 'MoreHorizontal')
export const MoreVertical = make('more', 1, 'MoreVertical')
export const PenLine = make('pencil', 1, 'PenLine')
export const Pencil = make('pencil', 1, 'Pencil')
export const Phone = make('phone', 1, 'Phone')
export const Plus = make('plus', 1, 'Plus')
export const RefreshCw = make('refresh', 1, 'RefreshCw')
export const Save = make('save', 1, 'Save')
export const Search = make('search', 1, 'Search')
export const Send = make('send', 1, 'Send')
export const Settings = make('sliders', 1, 'Settings')
export const Settings2 = make('sliders', 1, 'Settings2')
export const Smile = make('smile', 1, 'Smile')
export const Star = make('star', 1, 'Star')
export const StickyNote = make('note', 1, 'StickyNote')
export const Table2 = make('table', 1, 'Table2')
export const Tag = make('tag', 1, 'Tag')
export const Trash2 = make('trash', 1, 'Trash2')
export const Undo2 = make('undo', 1, 'Undo2')
export const Upload = make('upload', 1, 'Upload')
export const User = make('person', 1, 'User')
export const UserRound = make('person', 1, 'UserRound')
export const UserPlus = make('personPlus', 1, 'UserPlus')
export const Users = make('people', 1, 'Users')
export const X = make('x', 1, 'X')
export const XCircle = make('xCircle', 1, 'XCircle')
export const Zap = make('bolt', 1, 'Zap')
export const ZoomIn = make('zoomIn', 1, 'ZoomIn')
export const ZoomOut = make('zoomOut', 1, 'ZoomOut')
export const Wand2 = make('spark', 1, 'Wand2')
