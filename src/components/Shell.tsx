import type { ReactNode } from 'react';
import { Flame, Gamepad2, Gift, Home, Users } from 'lucide-react';
import type { Profile, Progress, View } from '../types';
import { levelInfo, missionStates } from '../lib/progress';
import { Avatar, Brand } from './ui';

const NAV_ITEMS: { id: View; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'games', label: 'Games', icon: Gamepad2 },
  { id: 'squad', label: 'Squad', icon: Users },
  { id: 'rewards', label: 'Rewards', icon: Gift },
];

export function Shell({
  view,
  onNavigate,
  profile,
  progress,
  children,
}: {
  view: View;
  onNavigate: (view: View) => void;
  profile: Profile;
  progress: Progress;
  children: ReactNode;
}) {
  const level = levelInfo(progress.xp);
  const claimable = missionStates(progress).filter((mission) => mission.claimable).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="brand-button" onClick={() => onNavigate('home')} aria-label="BrainBrigade home">
            <Brand />
          </button>

          <nav className="desktop-nav" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-item ${view === item.id ? 'is-active' : ''}`}
                  aria-current={view === item.id ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                >
                  <Icon size={17} strokeWidth={2.2} />
                  {item.label}
                  {item.id === 'rewards' && claimable > 0 && <span className="nav-dot" aria-label={`${claimable} rewards ready to claim`} />}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            className="profile-chip"
            onClick={() => onNavigate('rewards')}
            aria-label={`${profile.name}, level ${level.level}. Open rewards.`}
          >
            <Avatar id={profile.avatar} size="sm" />
            <span className="profile-chip-text">
              <strong>{profile.name}</strong>
              <small>
                Level {level.level} · {level.title}
              </small>
            </span>
            <span className="profile-streak" title={`${progress.streak}-day streak`}>
              <Flame size={14} strokeWidth={2.4} />
              {progress.streak}
            </span>
          </button>
        </div>
      </header>

      <div className="page-wrap">{children}</div>

      <nav className="mobile-nav" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-nav-item ${view === item.id ? 'is-active' : ''}`}
              aria-current={view === item.id ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <span className="mobile-nav-icon">
                <Icon size={21} strokeWidth={2.2} />
                {item.id === 'rewards' && claimable > 0 && <span className="nav-dot" />}
              </span>
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
