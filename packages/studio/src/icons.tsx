/**
 * Outline icons (Lucide, ISC licence), imported by name so only these are bundled.
 * Icons are decorative by default (aria-hidden); the adjacent text carries the meaning.
 */
import {
  Accessibility,
  ArrowLeftRight,
  ArrowRight,
  Ban,
  Blocks,
  BookOpen,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  CircleX,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileText,
  Filter,
  Heading,
  History,
  House,
  Image,
  Info,
  Keyboard,
  Layers,
  LayoutGrid,
  Link2Off,
  ListChecks,
  Lock,
  LockOpen,
  Maximize2,
  Menu,
  Minus,
  Monitor,
  Palette,
  Play,
  Plus,
  RefreshCw,
  ScanSearch,
  Search,
  Settings,
  Shield,
  Shuffle,
  Square,
  Star,
  TriangleAlert,
  Type,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
  type IconNode,
} from 'lucide';
import { createElement } from 'react';

export const ICONS = {
  accessibility: Accessibility,
  swap: ArrowLeftRight,
  arrowRight: ArrowRight,
  ban: Ban,
  blocks: Blocks,
  book: BookOpen,
  chevronDown: ChevronDown,
  alert: CircleAlert,
  check: CircleCheck,
  help: CircleHelp,
  fail: CircleX,
  clock: Clock,
  copy: Copy,
  download: Download,
  external: ExternalLink,
  eye: Eye,
  code: FileCode2,
  file: FileText,
  filter: Filter,
  heading: Heading,
  history: History,
  home: House,
  image: Image,
  info: Info,
  keyboard: Keyboard,
  layers: Layers,
  layout: LayoutGrid,
  linkOff: Link2Off,
  checklist: ListChecks,
  lock: Lock,
  unlock: LockOpen,
  fit: Maximize2,
  menu: Menu,
  minus: Minus,
  monitor: Monitor,
  palette: Palette,
  play: Play,
  plus: Plus,
  refresh: RefreshCw,
  scan: ScanSearch,
  search: Search,
  settings: Settings,
  shield: Shield,
  shuffle: Shuffle,
  stop: Square,
  star: Star,
  warn: TriangleAlert,
  type: Type,
  wrench: Wrench,
  close: X,
  zoomIn: ZoomIn,
  zoomOut: ZoomOut,
} satisfies Record<string, IconNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size, label, className }: { name: IconName; size?: 'sm' | 'lg'; label?: string; className?: string }) {
  const node = ICONS[name];
  return (
    <svg
      className={['ap-icon', size, className].filter(Boolean).join(' ')}
      viewBox="0 0 24 24"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      focusable="false"
    >
      {node.map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}
