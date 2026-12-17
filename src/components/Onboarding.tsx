import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Users } from 'lucide-react';
import type { AvatarId } from '../types';
import { AVATARS, GAMES } from '../data/games';
import { Brand, Eyebrow, GameIcon } from './ui';

export function Onboarding({ onDone }: { onDone: (name: string, avatar: AvatarId) => void }) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarId>('fox');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onDone(name.trim() || 'Guest', avatar);
  };

  return (
    <div className="onboarding">
      <section className="onboarding-art">
        <div className="onboarding-top">
          <Brand />
        </div>

        <div className="onboarding-art-copy">
          <Eyebrow light>Brain training, with your people</Eyebrow>
          <h1>
            Sharpen your mind.
            <br />
            <em>Together.</em>
          </h1>
          <p>
            Six quick games for memory, speed, focus, logic, reactions and word recall. Team up with friends, earn rewards and share your wins.
          </p>
        </div>

        <div className="onboarding-orbit" aria-hidden="true">
          <div className="orbit-disc" />
          <span className="orbit-chip chip-a">
            <GameIcon id="memory" size={18} /> Memory
          </span>
          <span className="orbit-chip chip-b">
            <GameIcon id="math" size={18} /> Speed
          </span>
          <span className="orbit-chip chip-c">
            <GameIcon id="focus" size={18} /> Focus
          </span>
          <span className="orbit-chip chip-d">
            <GameIcon id="sequence" size={18} /> Logic
          </span>
          <span className="orbit-center">🧠</span>
          <span className="orbit-badge">
            <Users size={16} /> Live squads
          </span>
        </div>

        <div className="onboarding-games" aria-label="Included games">
          {GAMES.map((game) => (
            <span key={game.id} className="onboarding-game-pill" style={{ background: game.accent }}>
              <GameIcon id={game.id} size={16} /> {game.name}
            </span>
          ))}
        </div>
        <p className="onboarding-foot">No account needed. Your progress stays on this device.</p>
      </section>

      <section className="onboarding-panel">
        <form className="onboarding-form" onSubmit={submit}>
          <span className="step-tag">Quick setup</span>
          <h2>Make it yours.</h2>
          <p className="form-intro">Pick a name and an avatar. They appear on squad boards and share cards.</p>

          <label className="field-label" htmlFor="onboard-name">
            Display name
          </label>
          <input
            id="onboard-name"
            className="text-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={18}
            placeholder="e.g. Maya"
            autoComplete="nickname"
            autoFocus
          />
          <span className="field-hint">{name.trim() ? 'Looking good. You can change this later.' : 'Leave it blank and we will call you Guest.'}</span>

          <span className="field-label avatar-label">Pick your avatar</span>
          <div className="avatar-picker" role="radiogroup" aria-label="Pick an avatar">
            {AVATARS.map((option) => {
              const selected = avatar === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={option.label}
                  className={`avatar-choice ${selected ? 'is-selected' : ''}`}
                  style={{ background: option.bg }}
                  onClick={() => setAvatar(option.id)}
                >
                  <span aria-hidden="true">{option.emoji}</span>
                  {selected && (
                    <span className="avatar-check" aria-hidden="true">
                      <Check size={12} strokeWidth={3.4} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-full onboarding-submit">
            {name.trim() ? `Let’s go, ${name.trim().split(' ')[0]}` : 'Start training'} <ArrowRight size={20} />
          </button>
          <button type="button" className="skip-link" onClick={() => onDone('Guest', avatar)}>
            Skip and play as Guest
          </button>
        </form>
      </section>
    </div>
  );
}
