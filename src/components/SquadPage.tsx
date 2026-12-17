import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crown,
  Flag,
  Hash,
  Link2,
  Loader2,
  MessageCircle,
  PartyPopper,
  Play,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Target,
  Users,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type { Profile, Progress, SharePayload, SquadRoom, SquadRound } from '../types';
import { BADGE_BY_ID, CHEER_PRESETS, DIFFICULTIES, DIFFICULTY_LABELS, GAMES, GAME_BY_ID } from '../data/games';
import { difficultyInfo } from '../lib/gameEngine';
import type { SquadApi } from '../hooks/useSquad';
import { copyText, appUrl } from '../lib/share';
import { levelInfo } from '../lib/progress';
import { Avatar, Eyebrow, GameIcon } from './ui';

interface SquadPageProps {
  profile: Profile;
  progress: Progress;
  squad: SquadApi;
  pendingInvite: string;
  teamRewards: Record<string, { xpEarned: number; newBadges: string[] }>;
  submittedRounds: Record<string, { score: number; accuracy: number }>;
  onLeftRoom: () => void;
  onShareRound: (payload: SharePayload) => void;
}

function buildTeamShare(room: SquadRoom, round: SquadRound, myId: string): SharePayload {
  const meta = GAME_BY_ID[round.gameId];
  const difficultyLabel = DIFFICULTY_LABELS[round.difficulty];
  const total = (round.teamScore ?? 0).toLocaleString();
  const ranked = [...room.members].sort(
    (a, b) => (round.scores[b.id]?.score ?? -1) - (round.scores[a.id]?.score ?? -1),
  );
  const top = ranked[0] && round.scores[ranked[0].id] ? ranked[0] : null;
  const mine = round.scores[myId]?.score;
  const subtitleParts = [room.name, `${round.roundNumber} ${round.roundNumber === 1 ? 'round' : 'rounds'} in`];
  if (top) subtitleParts.push(`Top score: ${top.name} (${round.scores[top.id].score.toLocaleString()})`);
  return {
    eyebrow: `Squad round · ${meta.name} · ${difficultyLabel}`,
    title: 'Squad round complete!',
    score: `${total} pts`,
    subtitle: subtitleParts.join(' · '),
    caption: `Our squad ${room.name} scored ${total} points in ${meta.name} (${difficultyLabel}) on BrainBrigade!${mine !== undefined ? ` I added ${mine.toLocaleString()}.` : ''} Can your team beat us? Join with code ${room.code}.`,
    accent: '#1F6F5C',
    url: appUrl({
      room: room.code,
      result: 'squad',
      game: round.gameId,
      difficulty: round.difficulty,
      score: round.teamScore ?? 0,
      team: room.name,
    }),
  };
}

export function SquadPage({
  profile,
  progress,
  squad,
  pendingInvite,
  teamRewards,
  submittedRounds,
  onLeftRoom,
  onShareRound,
}: SquadPageProps) {
  const [teamName, setTeamName] = useState('');
  const [joinCode, setJoinCode] = useState(pendingInvite);
  const [busy, setBusy] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [cheerText, setCheerText] = useState('');
  const feedRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (pendingInvite) setJoinCode(pendingInvite);
  }, [pendingInvite]);

  useEffect(() => {
    const node = feedRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [squad.cheers.length, squad.room?.code]);

  useEffect(
    () => () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

  const errorBanner = squad.error ? (
    <div className="inline-error" role="alert">
      <span>
        <span className="error-dot">!</span> {squad.error}
      </span>
      <button type="button" onClick={squad.clearError} aria-label="Dismiss message">
        <X size={16} />
      </button>
    </div>
  ) : null;

  /* ---------------------------- Landing ---------------------------- */

  if (!squad.room) {
    const createSquad = async (event: FormEvent) => {
      event.preventDefault();
      if (busy || !squad.connected) return;
      setBusy('create');
      const fallbackName = `${profile.name}’s squad`;
      await squad.createRoom(teamName.trim() || fallbackName);
      setBusy(null);
      setTeamName('');
    };

    const joinSquad = async (event: FormEvent) => {
      event.preventDefault();
      if (busy || !squad.connected || joinCode.length < 4) return;
      setBusy('join');
      await squad.joinRoom(joinCode);
      setBusy(null);
    };

    return (
      <div className="squad-page page-enter">
        <header className="page-head">
          <div>
            <Eyebrow>Squad room</Eyebrow>
            <h1>
              Better brains, <em>together.</em>
            </h1>
            <p>Start a room with friends. Everyone plays the same challenge at the same time, and every score adds to one team total.</p>
          </div>
        </header>

        {!squad.connected && (
          <div className="inline-notice">
            <WifiOff size={17} /> Connecting to the live squad server… You can still enter a name or code.
          </div>
        )}
        {errorBanner}

        <div className="squad-landing">
          <form className="squad-panel squad-create" onSubmit={createSquad}>
            <span className="squad-panel-icon">
              <Users size={24} />
            </span>
            <h2>Start a squad</h2>
            <p>Name your team. We will make a room code and an invite link for your friends.</p>
            <label className="field-label" htmlFor="team-name">
              Squad name
            </label>
            <input
              id="team-name"
              className="text-input"
              value={teamName}
              onChange={(event) => {
                setTeamName(event.target.value);
                if (squad.error) squad.clearError();
              }}
              maxLength={26}
              placeholder="e.g. The Neuronauts"
              autoComplete="off"
            />
            <div className="squad-you-row">
              <Avatar id={profile.avatar} size="sm" />
              <span>
                You join as <strong>{profile.name}</strong> · Level {levelInfo(progress.xp).level}
              </span>
            </div>
            <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={busy !== null || !squad.connected}>
              {busy === 'create' ? <Loader2 size={18} className="spin" /> : <Plus size={19} />} Create squad
            </button>
          </form>

          <form className="squad-panel squad-join" onSubmit={joinSquad}>
            <span className="squad-panel-icon squad-panel-icon-alt">
              <Hash size={24} />
            </span>
            <h2>Join with a code</h2>
            <p>Got a code from a friend? Enter it here and jump into their room.</p>
            {pendingInvite && (
              <div className="invite-note">
                <Sparkles size={15} /> You followed an invite for squad <strong>{pendingInvite}</strong>.
              </div>
            )}
            <label className="field-label" htmlFor="join-code">
              Squad code
            </label>
            <input
              id="join-code"
              className="text-input code-input"
              value={joinCode}
              onChange={(event) => {
                setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
                if (squad.error) squad.clearError();
              }}
              maxLength={6}
              placeholder="ABCD"
              autoCapitalize="characters"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="submit"
              className="btn btn-dark btn-lg btn-full"
              disabled={busy !== null || !squad.connected || joinCode.length < 4}
            >
              {busy === 'join' ? <Loader2 size={18} className="spin" /> : <ArrowRight size={19} />} Join squad
            </button>
            <p className="squad-small-note">No code yet? Ask the host to copy the invite link from the room.</p>
          </form>
        </div>

        <section className="squad-how">
          <div className="squad-how-head">
            <Eyebrow>How squad play works</Eyebrow>
            <h2>
              Three steps to a <em>team win.</em>
            </h2>
          </div>
          <div className="squad-steps">
            <div className="squad-step">
              <span className="step-number">01</span>
              <h3>Create or join</h3>
              <p>The host creates a room. Friends join with the code or the invite link.</p>
            </div>
            <div className="squad-step">
              <span className="step-number">02</span>
              <h3>Pick a challenge</h3>
              <p>The host picks one of the six games and a difficulty level, then starts the round for everyone.</p>
            </div>
            <div className="squad-step">
              <span className="step-number">03</span>
              <h3>Add up your scores</h3>
              <p>Everyone plays the same puzzle. Scores stack up toward a 5,000-point squad goal.</p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  /* ---------------------------- In a room --------------------------- */

  const room = squad.room;
  const me = room.members.find((member) => member.id === profile.id);
  const isHost = Boolean(me?.isHost) || room.hostId === profile.id;
  const host = room.members.find((member) => member.isHost);
  const hostName = host?.name ?? 'the host';
  const round = room.round;
  const playing = round?.status === 'playing';
  const results = round?.status === 'results';
  const selectedGame = GAME_BY_ID[room.selectedGameId];
  const selectedDifficulty = room.selectedDifficulty ?? 'normal';
  const selectedDifficultyInfo = difficultyInfo(room.selectedGameId, selectedDifficulty);
  const localSubmission = round ? submittedRounds[round.id] : undefined;
  const myRoundScore = round ? (round.scores[profile.id] ?? localSubmission) : undefined;
  const onlineMembers = room.members.filter((member) => member.connected);
  const submittedCount = round
    ? Math.max(Object.keys(round.scores).length, myRoundScore && !round.scores[profile.id] ? 1 : 0)
    : 0;
  const goalPct = Math.min(100, Math.round((room.totalScore / room.goal) * 100));
  const goalLeft = Math.max(0, room.goal - room.totalScore);

  const copyInvite = async () => {
    const ok = await copyText(`Join my squad “${room.name}” on BrainBrigade with code ${room.code}: ${appUrl(room.code)}`);
    setCopied(ok);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 2400);
  };

  const leaveSquad = async () => {
    if (busy) return;
    setBusy('leave');
    await squad.leaveRoom();
    setBusy(null);
    onLeftRoom();
  };

  const startRound = async () => {
    if (busy) return;
    setBusy('start');
    await squad.startRound(room.selectedGameId, selectedDifficulty);
    setBusy(null);
  };

  const finishRound = async () => {
    if (busy) return;
    setBusy('finish');
    await squad.finishRound();
    setBusy(null);
  };

  const resetRound = async () => {
    if (busy) return;
    setBusy('reset');
    await squad.resetRound();
    setBusy(null);
  };

  const submitCheer = (event: FormEvent) => {
    event.preventDefault();
    const text = cheerText.trim();
    if (!text) return;
    squad.sendCheer(text);
    setCheerText('');
  };

  const rewardForRound = round ? teamRewards[round.id] : undefined;

  return (
    <div className="squad-page squad-room page-enter">
      <div className="room-top">
        <div className="room-top-main">
          <button type="button" className="room-back" onClick={leaveSquad} disabled={busy !== null}>
            <ArrowLeft size={16} /> {busy === 'leave' ? 'Leaving…' : 'Leave squad'}
          </button>
          <div className="room-title-row">
            <h1>{room.name}</h1>
            <span className="room-code" title="Squad code">
              Code <strong>{room.code}</strong>
            </span>
          </div>
          <p className="room-sub">
            {playing
              ? 'Round in play. Give it your best.'
              : results
                ? 'Round complete. See how the squad did.'
                : 'Lobby open. Invite your people and get ready.'}
          </p>
        </div>
        <div className="room-top-actions">
          <button type="button" className={`btn btn-outline ${copied ? 'is-copied' : ''}`} onClick={copyInvite}>
            {copied ? <Check size={17} strokeWidth={2.8} /> : <Link2 size={17} />}
            {copied ? 'Invite link copied!' : 'Copy invite link'}
          </button>
        </div>
      </div>

      {!squad.connected && (
        <div className="inline-notice">
          <WifiOff size={17} /> Connection lost. Reconnecting to the squad…
        </div>
      )}
      {errorBanner}

      <div className="goal-strip">
        <div className="goal-copy">
          <span className="goal-icon">
            <Target size={19} />
          </span>
          <div>
            <small>Squad goal</small>
            <strong>
              {room.totalScore.toLocaleString()} <span>/ {room.goal.toLocaleString()} pts</span>
            </strong>
          </div>
        </div>
        <div className="goal-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={goalPct} aria-label="Squad goal progress">
          <span style={{ width: `${goalPct}%` }} />
        </div>
        <div className="goal-meta">
          <span>
            {room.roundsPlayed} {room.roundsPlayed === 1 ? 'round' : 'rounds'} played
          </span>
          <span>{goalLeft > 0 ? `${goalLeft.toLocaleString()} pts to go` : 'Goal reached! Keep stacking points.'}</span>
        </div>
      </div>

      <div className="room-layout">
        <div className="room-main">
          {results && round ? (
            <section className="room-panel results-panel">
              <div className="results-hero">
                <span className="results-burst" style={{ background: GAME_BY_ID[round.gameId].accent }}>
                  <PartyPopper size={28} />
                </span>
                <span className="eyebrow">
                  Round {round.roundNumber} complete · {GAME_BY_ID[round.gameId].name} · {DIFFICULTY_LABELS[round.difficulty]}
                </span>
                <h2>{(round.teamScore ?? 0) > 0 ? (room.totalScore >= room.goal ? 'Squad goal smashed!' : 'Strong round, squad!') : 'Round complete.'}</h2>
                <div className="results-total">
                  <strong>{(round.teamScore ?? 0).toLocaleString()}</strong>
                  <span>team points</span>
                </div>
                {rewardForRound && (
                  <span className="results-xp-badge">
                    <Zap size={14} /> You earned +{rewardForRound.xpEarned} XP
                    {rewardForRound.newBadges.length > 0 && ` · New badge: ${rewardForRound.newBadges.map((id) => BADGE_BY_ID[id]?.name).filter(Boolean).join(', ')}`}
                  </span>
                )}
              </div>

              <div className="results-list">
                {[...room.members]
                  .sort((a, b) => (round.scores[b.id]?.score ?? -1) - (round.scores[a.id]?.score ?? -1))
                  .map((member, index) => {
                    const entry = round.scores[member.id];
                    const teamTotal = round.teamScore ?? 0;
                    const pct = teamTotal > 0 && entry ? Math.round((entry.score / teamTotal) * 100) : 0;
                    return (
                      <div key={member.id} className={`result-row ${member.id === profile.id ? 'is-me' : ''}`}>
                        <span className="result-rank">{index + 1}</span>
                        <Avatar id={member.avatar} size="sm" />
                        <div className="result-row-name">
                          <strong>
                            {member.name}
                            {member.id === profile.id ? ' (you)' : ''}
                          </strong>
                          <small>
                            {entry ? `${Math.round(entry.accuracy * 100)}% accuracy` : member.connected ? 'No score sent' : 'Offline'}
                          </small>
                        </div>
                        <div className="result-row-bar" aria-hidden="true">
                          <span style={{ width: `${pct}%`, background: GAME_BY_ID[round.gameId].accent }} />
                        </div>
                        <strong className="result-row-score">{entry ? entry.score.toLocaleString() : '—'}</strong>
                      </div>
                    );
                  })}
              </div>

              <div className="results-actions">
                <button type="button" className="btn btn-outline btn-lg" onClick={() => onShareRound(buildTeamShare(room, round, profile.id))}>
                  <Share2 size={18} /> Share squad result
                </button>
                {isHost ? (
                  <button type="button" className="btn btn-primary btn-lg" onClick={resetRound} disabled={busy !== null}>
                    {busy === 'reset' ? <Loader2 size={18} className="spin" /> : <RotateCcw size={18} />} Set up next round
                  </button>
                ) : (
                  <span className="waiting-host-note">
                    <Loader2 size={16} className="spin" /> Waiting for {hostName} to set up the next round…
                  </span>
                )}
              </div>
            </section>
          ) : playing && round && myRoundScore ? (
            <section className="room-panel waiting-panel">
              <div className="waiting-head">
                <span className="waiting-pulse">
                  <Loader2 size={26} className="spin" />
                </span>
                <span className="eyebrow">
                  {GAME_BY_ID[round.gameId].name} · Round {round.roundNumber} · {DIFFICULTY_LABELS[round.difficulty]}
                </span>
                <h2>Score sent. Waiting for your squad…</h2>
                <p>Your score is locked in. The round ends when everyone finishes.</p>
              </div>
              <div className="waiting-me">
                <div>
                  <small>Your score</small>
                  <strong>{myRoundScore.score.toLocaleString()}</strong>
                </div>
                {rewardForRound && (
                  <span className="xp-earned">
                    <Zap size={15} /> +{rewardForRound.xpEarned} XP earned
                  </span>
                )}
              </div>
              {rewardForRound && rewardForRound.newBadges.length > 0 && (
                <div className="waiting-badge">
                  <Sparkles size={16} /> New badge:{' '}
                  {rewardForRound.newBadges.map((id) => BADGE_BY_ID[id]?.name).filter(Boolean).join(', ')}
                </div>
              )}
              <div className="waiting-list">
                {onlineMembers.map((member) => {
                  const entry = round.scores[member.id] ?? (member.id === profile.id ? myRoundScore : undefined);
                  return (
                    <div key={member.id} className={`waiting-row ${entry ? 'is-done' : ''}`}>
                      <Avatar id={member.avatar} size="sm" />
                      <span className="waiting-name">
                        {member.name}
                        {member.id === profile.id ? ' (you)' : ''}
                        {member.isHost ? ' · Host' : ''}
                      </span>
                      {entry ? (
                        <span className="waiting-score">
                          <Check size={15} strokeWidth={3} /> {entry.score.toLocaleString()} pts
                        </span>
                      ) : (
                        <span className="waiting-thinking">
                          Playing
                          <span className="thinking-dots" aria-hidden="true">
                            <i />
                            <i />
                            <i />
                          </span>
                        </span>
                      )}
                    </div>
                  );
                })}
                {room.members.some((member) => !member.connected) && (
                  <p className="waiting-offline">
                    {room.members.filter((member) => !member.connected).length} offline. The round does not wait for them.
                  </p>
                )}
              </div>
              <div className="waiting-actions">
                <span className="waiting-count">
                  {submittedCount} of {onlineMembers.length} scores in
                </span>
                {isHost && (
                  <button type="button" className="btn btn-outline" onClick={finishRound} disabled={busy !== null || submittedCount === 0}>
                    {busy === 'finish' ? <Loader2 size={17} className="spin" /> : <Flag size={17} />} End round now
                  </button>
                )}
              </div>
            </section>
          ) : playing ? (
            <section className="room-panel waiting-panel">
              <div className="waiting-head">
                <span className="waiting-pulse">
                  <Loader2 size={26} className="spin" />
                </span>
                <span className="eyebrow">Round in play</span>
                <h2>Jumping into {GAME_BY_ID[round!.gameId].name}…</h2>
                <p>Your game will open in a moment.</p>
              </div>
            </section>
          ) : (
            <section className="room-panel lobby-panel">
              <div className="lobby-head">
                <div>
                  <span className="eyebrow">Squad lobby</span>
                  <h2>{isHost ? 'Pick the next challenge.' : `Waiting for ${hostName}.`}</h2>
                  <p>
                    {isHost
                      ? 'Choose a game. Everyone gets the same puzzle and plays at the same time. Every score adds to the squad total.'
                      : `${hostName} will pick a game and start the round. You will jump in automatically.`}
                  </p>
                </div>
              </div>

              <div className="squad-game-picker" role="radiogroup" aria-label="Squad game">
                {GAMES.map((game) => {
                  const selected = room.selectedGameId === game.id;
                  return (
                    <button
                      key={game.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!isHost}
                      className={`picker-game ${selected ? 'is-selected' : ''}`}
                      style={{ '--pick-accent': game.accent, '--pick-soft': game.accentSoft, '--pick-ink': game.ink } as CSSProperties}
                      onClick={() => squad.selectGame(game.id)}
                    >
                      <span className="picker-icon">
                        <GameIcon id={game.id} size={22} />
                      </span>
                      <span className="picker-copy">
                        <strong>{game.name}</strong>
                        <small>
                          {game.skill} · {game.duration}
                        </small>
                      </span>
                      <span className="picker-radio">{selected && <Check size={14} strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>

              <div className="squad-difficulty">
                <div className="squad-difficulty-head">
                  <span className="eyebrow">Difficulty</span>
                  <small>{isHost ? 'You choose for the whole squad.' : `Only ${hostName} can change the difficulty.`}</small>
                </div>
                <div className="difficulty-segment" role="radiogroup" aria-label="Squad difficulty">
                  {DIFFICULTIES.map((level) => {
                    const active = level === selectedDifficulty;
                    return (
                      <button
                        key={level}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={!isHost}
                        className={`difficulty-seg ${active ? 'is-selected' : ''}`}
                        onClick={() => squad.selectDifficulty(level)}
                      >
                        {DIFFICULTY_LABELS[level]}
                        {level === 'hard' && <em>+20 XP</em>}
                      </button>
                    );
                  })}
                </div>
                <p className="difficulty-detail-inline">
                  {selectedDifficultyInfo.summary} {selectedDifficultyInfo.specs.join(' · ')}
                </p>
              </div>

              {isHost ? (
                <div className="lobby-cta">
                  <div className="lobby-cta-copy">
                    <small>Selected game · {DIFFICULTY_LABELS[selectedDifficulty]}</small>
                    <strong>{selectedGame.name}</strong>
                    <span>{selectedGame.tagline}</span>
                  </div>
                  <button type="button" className="btn btn-primary btn-lg" onClick={startRound} disabled={busy !== null || !squad.connected}>
                    {busy === 'start' ? <Loader2 size={19} className="spin" /> : <Play size={19} fill="currentColor" />} Start round <ArrowRight size={18} />
                  </button>
                </div>
              ) : (
                <div className="lobby-waiting">
                  <Loader2 size={18} className="spin" /> Waiting for {hostName} to start {selectedGame.name}…
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="room-side">
          <section className="side-panel members-panel">
            <div className="side-head">
              <h3>
                Squad <span>{room.members.length}</span>
              </h3>
              <span className="side-tag">{onlineMembers.length} online</span>
            </div>
            <div className="members-list">
              {room.members.map((member) => (
                <div key={member.id} className={`member-row ${member.connected ? '' : 'is-offline'}`}>
                  <Avatar id={member.avatar} size="sm" />
                  <div className="member-copy">
                    <strong>
                      {member.name}
                      {member.id === profile.id ? ' (you)' : ''}
                    </strong>
                    <small>
                      Level {member.level}
                      {member.isHost ? ' · Host' : ''}
                      {member.connected ? '' : ' · Offline'}
                    </small>
                  </div>
                  {member.isHost && (
                    <span className="host-crown" title="Host">
                      <Crown size={15} />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="side-panel chat-panel">
            <div className="side-head">
              <h3>Cheer squad</h3>
              <MessageCircle size={17} />
            </div>
            <div className="cheer-feed" ref={feedRef} aria-live="polite">
              {squad.cheers.length === 0 ? (
                <p className="cheer-empty">No cheers yet. Send a little hype.</p>
              ) : (
                squad.cheers.map((cheer) => (
                  <div key={cheer.id} className={`cheer-item ${cheer.memberId === profile.id ? 'is-me' : ''}`}>
                    <Avatar id={cheer.avatar} size="xs" />
                    <div>
                      <strong>{cheer.name}</strong>
                      <span>{cheer.text}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="cheer-presets">
              {CHEER_PRESETS.map((preset) => (
                <button key={preset} type="button" className="cheer-chip" onClick={() => squad.sendCheer(preset)}>
                  {preset}
                </button>
              ))}
            </div>
            <form className="cheer-form" onSubmit={submitCheer}>
              <input
                className="cheer-input"
                value={cheerText}
                onChange={(event) => setCheerText(event.target.value)}
                placeholder="Say something nice…"
                maxLength={60}
                aria-label="Cheer message"
              />
              <button type="submit" className="cheer-send" disabled={!cheerText.trim() || !squad.connected} aria-label="Send cheer">
                <Send size={17} />
              </button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}
