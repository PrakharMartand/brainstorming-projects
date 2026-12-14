import { useState } from 'react';
import type { Video } from '../types';
import { IconExternal, IconPlay } from './Icons';

/**
 * Click-to-load YouTube embed: shows the thumbnail until the reader asks to
 * play, so pages stay fast and no third-party player loads uninvited.
 */
export function VideoCard({ video }: { video: Video }) {
  const [playing, setPlaying] = useState(false);
  const watchUrl = `https://www.youtube.com/watch?v=${video.id}`;
  return (
    <article className="video">
      <div className="video-frame">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <>
            <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" />
            <button className="video-play" onClick={() => setPlaying(true)} aria-label={`Play video: ${video.title}`}>
              <span><IconPlay /></span>
            </button>
          </>
        )}
      </div>
      <div className="video-meta">
        <h4>{video.title}</h4>
        <p>
          {video.channel && <>{video.channel} · </>}
          <a href={watchUrl} target="_blank" rel="noreferrer">
            Open on YouTube <IconExternal size={11} />
          </a>
        </p>
        {video.note && <p>{video.note}</p>}
      </div>
    </article>
  );
}
