import type { ReactNode } from 'react';
import {
  BadgeCheck,
  BookOpen,
  Brain,
  Calculator,
  Crown,
  Eye,
  Flame,
  LayoutGrid,
  Sigma,
  Sparkles,
  Star,
  Users,
  Zap,
} from 'lucide-react';
import type { AvatarId, GameId } from '../types';
import { AVATAR_BY_ID } from '../data/games';
import type { BadgeDef } from '../data/games';

export function Avatar({
  id,
  size = 'md',
  className = '',
  ring = false,
}: {
  id: AvatarId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  ring?: boolean;
}) {
  const avatar = AVATAR_BY_ID[id] ?? AVATAR_BY_ID.fox;
  return (
    <span
      className={`avatar avatar-${size} ${ring ? 'avatar-ring' : ''} ${className}`}
      style={{ background: avatar.bg }}
      role="img"
      aria-label={`${avatar.label} avatar`}
      title={avatar.label}
    >
      {avatar.emoji}
    </span>
  );
}

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`brand ${compact ? 'brand-compact' : ''}`}>
      <span className="brand-mark" aria-hidden="true">
        <Brain size={compact ? 18 : 22} strokeWidth={2.4} />
      </span>
      <span className="brand-word">
        Brain<em>Brigade</em>
      </span>
    </span>
  );
}

const BADGE_ICONS = {
  spark: Sparkles,
  grid: LayoutGrid,
  calc: Calculator,
  eye: Eye,
  sigma: Sigma,
  bolt: Zap,
  book: BookOpen,
  users: Users,
  check: BadgeCheck,
  flame: Flame,
  crown: Crown,
  star: Star,
} as const;

export function BadgeIcon({ icon, size = 22 }: { icon: BadgeDef['icon']; size?: number }) {
  const Icon = BADGE_ICONS[icon] ?? Sparkles;
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}

export function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return <span className={`eyebrow ${light ? 'eyebrow-light' : ''}`}>{children}</span>;
}

const GAME_ICONS = {
  memory: LayoutGrid,
  math: Calculator,
  focus: Eye,
  sequence: Sigma,
  reaction: Zap,
  words: BookOpen,
} as const;

export function GameIcon({ id, size = 22 }: { id: GameId; size?: number }) {
  const Icon = GAME_ICONS[id] ?? LayoutGrid;
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}
