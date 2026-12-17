import { useEffect, useState, type CSSProperties } from 'react';
import { Check, Copy, Download, Loader2, Share2, Target, X } from 'lucide-react';
import type { SharePayload } from '../types';
import { accentTextColor, appUrl, copyText, downloadShareImage, shareText } from '../lib/share';
import { Eyebrow } from './ui';

export function ShareModal({ payload, onClose }: { payload: SharePayload; onClose: () => void }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const textColor = accentTextColor(payload.accent);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const url = payload.url ?? appUrl();

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const handleCopy = async () => {
    const ok = await copyText(shareText(payload));
    setMessage(ok ? 'Caption and link copied. Paste it anywhere.' : 'Copy did not work in this browser. Select the caption above and copy it.');
  };

  const handleCopyChallenge = async () => {
    if (!payload.challengeUrl) return;
    const ok = await copyText(`${payload.caption}\n${payload.challengeUrl}`);
    setMessage(ok ? 'Challenge link copied. Send it to a friend.' : 'Copy did not work in this browser. Select the caption above and copy it.');
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) {
      await handleCopy();
      return;
    }
    try {
      await navigator.share({ title: `${payload.title} · BrainBrigade`, text: payload.caption, url });
      setMessage('Shared!');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setMessage('Sharing is not available right now. Try copying the caption instead.');
    }
  };

  const handleDownload = async () => {
    setBusy(true);
    setMessage('');
    const ok = await downloadShareImage(payload);
    setBusy(false);
    setMessage(ok ? 'Image card saved to your downloads.' : 'The image could not be made in this browser.');
  };

  const previewStyle = { background: payload.accent, color: textColor } as CSSProperties;

  return (
    <div
      className="modal-backdrop share-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="share-modal" role="dialog" aria-modal="true" aria-labelledby="share-modal-title">
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Close share window">
          <X size={20} />
        </button>

        <div className="share-left">
          <div className="share-preview" style={previewStyle}>
            <div className="share-preview-brand">
              <span className="share-mark">bb</span> BrainBrigade
              <span className="share-preview-tag">Train together</span>
            </div>
            <div className="share-preview-card">
              <span className="share-preview-eyebrow">{payload.eyebrow}</span>
              <h3>{payload.title}</h3>
              <strong className="share-preview-score">{payload.score}</strong>
              <span className="share-preview-line" style={{ background: payload.accent }} />
              <p>{payload.subtitle}</p>
            </div>
            <div className="share-preview-foot">
              <span>Your brain needs a squad.</span>
              <span>6 games · 3 levels · 1 squad</span>
            </div>
          </div>
        </div>

        <div className="share-right">
          <Eyebrow>Spread the word</Eyebrow>
          <h2 id="share-modal-title">
            Share your <em>win.</em>
          </h2>
          <p className="share-lead">Send a challenge to friends, post the card, or keep it for yourself.</p>

          <div className="share-caption">
            <p>{payload.caption}</p>
            <span>{url}</span>
          </div>

          <div className="share-actions">
            {canNativeShare && (
              <button type="button" className="btn btn-primary btn-lg btn-full" onClick={handleNativeShare}>
                <Share2 size={18} /> Share via…
              </button>
            )}
            <button
              type="button"
              className={`btn btn-lg btn-full ${canNativeShare ? 'btn-outline' : 'btn-primary'}`}
              onClick={handleCopy}
            >
              <Copy size={18} /> Copy caption and link
            </button>
            {payload.challengeUrl && (
              <button type="button" className="btn btn-outline btn-lg btn-full" onClick={handleCopyChallenge}>
                <Target size={18} /> Copy challenge link
              </button>
            )}
            <button type="button" className="btn btn-outline btn-lg btn-full" onClick={handleDownload} disabled={busy}>
              {busy ? <Loader2 size={18} className="spin" /> : <Download size={18} />}
              {busy ? 'Making image…' : 'Download image card'}
            </button>
          </div>

          {message && (
            <div className="share-status" role="status">
              <Check size={16} strokeWidth={2.8} /> {message}
            </div>
          )}
          <p className="share-note">Links show a preview in chats. The image card is a square PNG. It works well on social posts and group chats.</p>
        </div>
      </div>
    </div>
  );
}
