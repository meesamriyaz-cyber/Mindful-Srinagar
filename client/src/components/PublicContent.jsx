import { ArrowLeft, ArrowRight, CalendarDays, Headphones, Image as ImageIcon, LoaderCircle, MapPin, Newspaper, Play, Pause, Volume2, VolumeX, Maximize2, RotateCcw, X, ZoomIn, ZoomOut, Sparkles } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { apiRequest } from "../lib/api.js";

const tabs = [
  { id: "news", label: "News", type: "news", icon: Newspaper },
  { id: "articles", label: "Articles", type: "article", icon: Newspaper },
  { id: "events", label: "Events", type: "event", icon: CalendarDays },
  { id: "gallery", label: "Gallery", type: "gallery", icon: ImageIcon }
];
const PAGE_SIZE = 9;

function formatDate(value, options = {}) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", ...options }).format(date);
}

function getCloudinaryImageUrl(url, { width = 2400, quality = "best" } = {}) {
  if (typeof url !== "string" || !url.includes("/image/upload/")) return url;
  try {
    const parsed = new URL(url);
    const marker = "/image/upload/";
    const index = parsed.pathname.indexOf(marker);
    if (index < 0) return url;
    const prefix = parsed.pathname.slice(0, index + marker.length);
    const remainder = parsed.pathname.slice(index + marker.length);
    const segments = remainder.split("/");
    const first = segments[0] || "";
    const looksLikeTransformation = /^(?:[a-z]_[^/]+)(?:,(?:[a-z]_[^/]+))*$/.test(first);
    if (looksLikeTransformation) segments.shift();
    const transformation = `f_auto,q_auto:${quality},c_limit,w_${width},h_${width}`;
    parsed.pathname = prefix + transformation + "/" + segments.join("/");
    return parsed.toString();
  } catch {
    return url;
  }
}

function MediaPreview({ media, className = "", quality = "best", width = 2400, style, fallbackTitle = "Mindful stories", fallbackCategory = "From our centre" }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [media?.secureUrl]);
  if (!media?.secureUrl || failed) return <div className={`public-content-placeholder public-content-branded-fallback ${className}`} role="img" aria-label={`${fallbackCategory}: ${fallbackTitle}`}><span className="public-fallback-mark"><Sparkles size={22}/></span><span className="public-fallback-category">{fallbackCategory}</span><strong>{fallbackTitle}</strong><span className="public-fallback-brand">MINDFUL · SRINAGAR</span></div>;
  if (media.resourceType === "audio") return <div className={`public-content-audio-preview ${className}`} aria-label={media.title || "Audio media"}><Headphones size={30}/><span>Audio</span></div>;
  if (media.resourceType === "video") {
    return <div className={`public-content-video ${className}`}><video src={media.secureUrl} muted playsInline preload="metadata" aria-label={media.title || "Gallery video"} onError={() => setFailed(true)} /><span><Play size={16} fill="currentColor" /> Video</span></div>;
  }
  return <img className={className} style={style} src={media.secureUrl} alt={media.altText || media.title || "Mindful Centre"} loading="lazy" onError={() => setFailed(true)} />;
}

function formatMediaTime(value) {
  if (!Number.isFinite(value) || value < 0) return "0:00";
  const minutes = Math.floor(value / 60);
  const seconds = Math.floor(value % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function VideoMediaPlayer({ media, className = "" }) {
  const videoRef = useRef(null);
  const shellRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackRate(1);
  }, [media?.secureUrl]);

  const togglePlayback = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      try { await video.play(); } catch { setPlaying(false); }
    } else video.pause();
  };

  const seek = (value) => {
    const video = videoRef.current;
    if (!video) return;
    const next = Number(value);
    video.currentTime = next;
    setCurrentTime(next);
  };

  const changeVolume = (value) => {
    const next = Number(value);
    setVolume(next);
    setMuted(next === 0);
    if (videoRef.current) videoRef.current.volume = next;
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  };

  useEffect(() => {
    const syncFullscreenState = () => {
      setIsFullscreen(document.fullscreenElement === shellRef.current);
    };
    document.addEventListener("fullscreenchange", syncFullscreenState);
    document.addEventListener("webkitfullscreenchange", syncFullscreenState);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
      document.removeEventListener("webkitfullscreenchange", syncFullscreenState);
    };
  }, []);

  const toggleFullscreen = async () => {
    const shell = shellRef.current;
    if (!shell) return;
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shell.requestFullscreen?.();
    } catch { /* Fullscreen may be unavailable in embedded browsers. */ }
  };

  return (
    <div ref={shellRef} className={`public-content-video-player ${className}${isFullscreen ? " is-fullscreen" : ""}`}>
      <video
        ref={videoRef}
        src={media.secureUrl}
        playsInline
        preload="metadata"
        aria-label={media.title || "Video playback"}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onDurationChange={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
        onEnded={() => setPlaying(false)}
        onClick={togglePlayback}
      />
      <div className="mindful-video-controls" aria-label="Video controls">
        <button type="button" className="mindful-video-play" onClick={togglePlayback} aria-label={playing ? "Pause video" : "Play video"}>
          {playing ? <Pause size={19} fill="currentColor"/> : <Play size={19} fill="currentColor"/>}
        </button>
        <span className="mindful-video-time">{formatMediaTime(currentTime)}</span>
        <input className="mindful-video-seek" type="range" min="0" max={duration || 0} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={(event) => seek(event.target.value)} aria-label="Seek video" style={{ "--video-progress": duration ? `${(currentTime / duration) * 100}%` : "0%" }}/>
        <span className="mindful-video-time">{formatMediaTime(duration)}</span>
        <button type="button" className="mindful-video-icon" onClick={toggleMute} aria-label={muted ? "Unmute video" : "Mute video"}>{muted || volume === 0 ? <VolumeX size={18}/> : <Volume2 size={18}/>}</button>
        <input className="mindful-video-volume" type="range" min="0" max="1" step="0.05" value={muted ? 0 : volume} onChange={(event) => changeVolume(event.target.value)} aria-label="Volume"/>
        <select className="mindful-video-speed" value={playbackRate} onChange={(event) => { const rate = Number(event.target.value); setPlaybackRate(rate); if (videoRef.current) videoRef.current.playbackRate = rate; }} aria-label="Playback speed">
          <option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1">1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option>
        </select>
        <button type="button" className="mindful-video-icon" onClick={toggleFullscreen} aria-label="Toggle fullscreen"><Maximize2 size={18}/></button>
      </div>
    </div>
  );
}

function MediaPlayer({ media, className = "" }) {
  if (!media?.secureUrl) return <div className={`public-content-placeholder ${className}`} role="img" aria-label="Media unavailable"><ImageIcon size={28}/><span>Media unavailable</span></div>;
  if (media.resourceType === "audio") return <div className={`public-content-audio-player ${className}`}><div className="public-content-audio-label"><Headphones size={20}/><span>{media.title || "Audio recording"}</span></div><audio src={media.secureUrl} controls preload="metadata" aria-label={media.title || "Audio playback"} /></div>;
  if (media.resourceType === "video") return <VideoMediaPlayer media={media} className={className}/>;
  return <img className={className} src={getCloudinaryImageUrl(media.secureUrl)} alt={media.altText || media.title || "Mindful Centre"} loading="lazy"/>;
}

function renderBody(node, key = "root") {
  if (!node) return null;
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map((child, index) => renderBody(child, `${key}-${index}`));
  if (node.type === "text") return node.text || "";
  const children = renderBody(node.content || [], key);
  if (node.type === "heading") {
    const level = Math.min(Math.max(Number(node.attrs?.level) || 2, 2), 4);
    return React.createElement(`h${level}`, { key }, children);
  }
  if (node.type === "paragraph") return <p key={key}>{children}</p>;
  if (node.type === "bulletList" || node.type === "orderedList") {
    const Tag = node.type === "orderedList" ? "ol" : "ul";
    return <Tag key={key}>{children}</Tag>;
  }
  if (node.type === "listItem") return <li key={key}>{children}</li>;
  if (node.type === "hardBreak") return <br key={key} />;
  if (node.type === "doc") return <div key={key} className="public-story-body">{children}</div>;
  return <React.Fragment key={key}>{children}</React.Fragment>;
}

function ContentCard({ item, onOpen, gallery = false }) {
  const media = item.coverMedia?.secureUrl ? item.coverMedia : item.mediaItems?.find((asset) => asset?.resourceType === "image" && asset?.secureUrl) || item.mediaItems?.find((asset) => asset?.secureUrl) || null;
  return (
    <article className={gallery ? "public-gallery-card" : "public-story-card"}>
      <button type="button" className="public-content-card-media" onClick={() => onOpen(item)} aria-label={`Open ${item.title}`}>
        <MediaPreview media={media} width={900} quality="good" fallbackTitle={item.title} fallbackCategory={gallery ? item.category || "Gallery" : item.type || "Centre update"} />
        {gallery && <span className="public-gallery-count">{item.mediaItems?.length || 0} items</span>}
      </button>
      <div className="public-content-card-copy">
        <div className="public-content-meta">
          <span>{gallery ? item.category || "Gallery" : item.type}</span>
          <time>{formatDate(item.eventDate || item.publishedAt)}</time>
        </div>
        <h3><button type="button" onClick={() => onOpen(item)}>{item.title}</button></h3>
        <p>{gallery ? item.description : item.summary}</p>
        {!gallery && <button type="button" className="public-read-link" onClick={() => onOpen(item)}>Read more <ArrowRight size={15} /></button>}
        {gallery && <button type="button" className="public-read-link" onClick={() => onOpen(item)}>Explore gallery <ArrowRight size={15} /></button>}
      </div>
    </article>
  );
}

export function PublicContent() {
  const [activeTab, setActiveTab] = useState("gallery");
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const carouselRef = useRef(null);
  const carouselLoadLockRef = useRef(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [selectedMediaIndex, setSelectedMediaIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxPan, setLightboxPan] = useState({ x: 0, y: 0 });
  const [lightboxDragging, setLightboxDragging] = useState(false);
  const lightboxMediaRef = useRef(null);
  const lightboxDragRef = useRef(null);
  useEffect(() => {
    if (!lightboxOpen) {
      setLightboxZoom(1);
      setLightboxPan({ x: 0, y: 0 });
      lightboxDragRef.current = null;
    }
  }, [lightboxOpen]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const listRequestId = useRef(0);
  const detailRequestId = useRef(0);

  const currentTab = tabs.find((tab) => tab.id === activeTab) || tabs[0];
  const loadPage = useCallback(async (nextPage, append = false) => {
    const requestId = ++listRequestId.current;
    if (append) setLoadingMore(true);
    else { setLoading(true); setError(""); }
    try {
      const path = activeTab === "gallery" ? "/public/galleries" : "/public/media";
      const params = activeTab === "gallery" ? { page: nextPage, limit: PAGE_SIZE } : { page: nextPage, limit: PAGE_SIZE, type: currentTab.type };
      const result = await apiRequest(path, { params });
      if (requestId !== listRequestId.current) return;
      const nextItems = Array.isArray(result.items) ? result.items : [];
      setItems((previous) => append ? [...previous, ...nextItems] : nextItems);
      setPage(Number(result.page) || nextPage);
      setPages(Math.max(Number(result.pages) || 1, 1));
      return nextItems.length > 0;
    } catch (requestError) {
      if (requestId !== listRequestId.current) return;
      if (!append) setItems([]);
      setError(requestError.message || "Published content could not be loaded.");
      return false;
    } finally {
      if (requestId === listRequestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [activeTab, currentTab.type]);

  useEffect(() => {
    detailRequestId.current += 1;
    setSelected(null);
    setDetailError("");
    setItems([]);
    setPage(1);
    setPages(1);
    loadPage(1);
  }, [loadPage]);

  useEffect(() => {
    const viewport = carouselRef.current;
    if (!viewport || loading || carouselPaused || selected || items.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      const firstCard = viewport.querySelector(".public-carousel-card");
      if (!firstCard) return;
      const styles = window.getComputedStyle(viewport);
      const gap = Number.parseFloat(styles.columnGap || styles.gap) || 20;
      const step = firstCard.getBoundingClientRect().width + gap;
      const atEnd = viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - step * 0.55;
      if (atEnd) {
        if (page < pages && !carouselLoadLockRef.current) {
          carouselLoadLockRef.current = true;
          loadPage(page + 1, true).finally(() => { carouselLoadLockRef.current = false; });
        } else if (page >= pages) {
          viewport.scrollTo({ left: 0, behavior: "smooth" });
        }
        return;
      }
      viewport.scrollBy({ left: step, behavior: "smooth" });
    }, 5200);
    return () => window.clearInterval(interval);
  }, [activeTab, carouselPaused, items.length, loading, loadPage, page, pages, selected]);

  const moveCarousel = (direction) => {
    const viewport = carouselRef.current;
    if (!viewport) return;
    const firstCard = viewport.querySelector(".public-carousel-card");
    if (!firstCard) return;
    const styles = window.getComputedStyle(viewport);
    const gap = Number.parseFloat(styles.columnGap || styles.gap) || 20;
    const step = firstCard.getBoundingClientRect().width + gap;
    const atEnd = direction > 0 && viewport.scrollLeft + viewport.clientWidth >= viewport.scrollWidth - step * 0.55;
    if (atEnd && page < pages && !carouselLoadLockRef.current) {
      carouselLoadLockRef.current = true;
      loadPage(page + 1, true).finally(() => { carouselLoadLockRef.current = false; });
    }
    if (direction < 0 && viewport.scrollLeft <= 2) viewport.scrollTo({ left: viewport.scrollWidth, behavior: "smooth" });
    else if (direction > 0 && atEnd && page >= pages) viewport.scrollTo({ left: 0, behavior: "smooth" });
    else viewport.scrollBy({ left: step * direction, behavior: "smooth" });
  };

  useEffect(() => {
    setCarouselPaused(false);
    if (carouselRef.current) carouselRef.current.scrollTo({ left: 0, behavior: "auto" });
  }, [activeTab]);

  useEffect(() => {
    const onTabRequest = (event) => {
      const requestedTab = event.detail?.tab;
      if (tabs.some((tab) => tab.id === requestedTab)) setActiveTab(requestedTab);
    };
    window.addEventListener("mindful:public-content-tab", onTabRequest);
    return () => window.removeEventListener("mindful:public-content-tab", onTabRequest);
  }, []);

  useEffect(() => {
    if (!selected) return undefined;
    const onKeyDown = (event) => { if (event.key === "Escape") { if (lightboxOpen) setLightboxOpen(false); else { detailRequestId.current += 1; setSelected(null); } } };
    document.addEventListener("keydown", onKeyDown);
    document.body.classList.add("public-content-modal-open");
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.classList.remove("public-content-modal-open");
    };
  }, [selected, lightboxOpen]);

  async function openItem(item) {
    const requestId = ++detailRequestId.current;
    const galleryRequest = activeTab === "gallery";
    setSelected(item);
    setSelectedMediaIndex(0);
    setLightboxOpen(false);
    setDetailError("");
    setDetailLoading(true);
    try {
      const path = galleryRequest ? `/public/galleries/${encodeURIComponent(item.slug)}` : `/public/media/${encodeURIComponent(item.slug)}`;
      const detail = await apiRequest(path);
      if (requestId === detailRequestId.current) setSelected(detail);
    } catch (requestError) {
      if (requestId === detailRequestId.current) setDetailError(requestError.message || "This content could not be opened.");
    } finally {
      if (requestId === detailRequestId.current) setDetailLoading(false);
    }
  }

  const isGallery = activeTab === "gallery";
  const selectedHeroMedia = selected
    ? (selected.coverMedia?.secureUrl ? selected.coverMedia : selected.mediaItems?.find((asset) => asset?.secureUrl) || null)
    : null;
  const selectedRelatedMedia = selected?.mediaItems?.filter((media) => media?.secureUrl && (!selectedHeroMedia || (media._id !== selectedHeroMedia._id && media.secureUrl !== selectedHeroMedia.secureUrl))) || [];
  const galleryMedia = selected && isGallery
    ? (() => {
        const media = selected.mediaItems?.filter((asset) => asset?.secureUrl) || [];
        const cover = selected.coverMedia?.secureUrl ? selected.coverMedia : null;
        return cover && !media.some((asset) => asset._id === cover._id || asset.secureUrl === cover.secureUrl)
          ? [cover, ...media]
          : media.length ? media : cover ? [cover] : [];
      })()
    : [];
  const activeGalleryMedia = galleryMedia[Math.min(selectedMediaIndex, Math.max(galleryMedia.length - 1, 0))] || null;
  const resetLightboxView = () => {
    setLightboxZoom(1);
    setLightboxPan({ x: 0, y: 0 });
    lightboxDragRef.current = null;
    setLightboxDragging(false);
  };
  const changeLightboxZoom = (amount) => {
    setLightboxZoom((current) => {
      const next = Math.min(5, Math.max(1, Number((current + amount).toFixed(2))));
      if (next === 1) setLightboxPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleLightboxWheel = (event) => {
    event.preventDefault();
    changeLightboxZoom(event.deltaY < 0 ? 0.25 : -0.25);
  };
  const handleLightboxPointerDown = (event) => {
    if (lightboxZoom <= 1 || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    lightboxDragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, panX: lightboxPan.x, panY: lightboxPan.y };
    setLightboxDragging(true);
  };
  const handleLightboxPointerMove = (event) => {
    const drag = lightboxDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !lightboxMediaRef.current) return;
    const bounds = lightboxMediaRef.current.getBoundingClientRect();
    const maxX = (bounds.width * (lightboxZoom - 1)) / 2;
    const maxY = (bounds.height * (lightboxZoom - 1)) / 2;
    const x = drag.panX + event.clientX - drag.x;
    const y = drag.panY + event.clientY - drag.y;
    setLightboxPan({ x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) });
  };
  const handleLightboxPointerUp = (event) => {
    if (lightboxDragRef.current?.pointerId === event.pointerId) {
      lightboxDragRef.current = null;
      setLightboxDragging(false);
    }
  };
  const moveGallerySlide = (direction) => {
    if (!galleryMedia.length) return;
    setSelectedMediaIndex((current) => (current + direction + galleryMedia.length) % galleryMedia.length);
  };

  return (
    <section className="section public-content-section" id="stories">
      <div className="public-content-inner">
      <div className="public-content-tabs" role="tablist" aria-label="Explore Mindful updates">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} className={activeTab === tab.id ? "active" : ""} onClick={() => setActiveTab(tab.id)}><Icon size={17} />{tab.label}</button>;
        })}
      </div>

      {loading ? (
        <div className="public-content-state" role="status"><LoaderCircle className="public-content-spinner" size={24} /><span>Loading {currentTab.label.toLowerCase()}…</span></div>
      ) : error ? (
        <div className="public-content-state public-content-error" role="alert"><strong>Unable to load {currentTab.label.toLowerCase()}</strong><span>{error}</span><button className="secondary-button" type="button" onClick={() => loadPage(1)}>Try again</button></div>
      ) : items.length ? (
        <section
          className={`public-media-carousel ${isGallery ? "is-gallery" : `is-${activeTab}`}`}
          onMouseEnter={() => setCarouselPaused(true)}
          onMouseLeave={() => setCarouselPaused(false)}
          onFocusCapture={() => setCarouselPaused(true)}
          onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setCarouselPaused(false); }}
          aria-label={`${currentTab.label} carousel`}
        >
          <div className="public-media-carousel-toolbar">
            <div className="public-media-carousel-caption">
              <span className="eyebrow">{isGallery ? "Moments at Mindful" : `Latest ${currentTab.label.toLowerCase()}`}</span>
              <span>{items.length}{pages > page ? "+" : ""} {items.length === 1 ? "story" : "stories"}</span>
            </div>
            <div className="public-media-carousel-actions">
              <span className="public-media-carousel-status">{carouselPaused ? "Paused" : "Auto-playing"}</span>
              <button type="button" onClick={() => setCarouselPaused((value) => !value)} aria-label={carouselPaused ? "Resume carousel" : "Pause carousel"}>{carouselPaused ? <Play size={16}/> : <Pause size={16}/>}</button>
              <button type="button" onClick={() => moveCarousel(-1)} aria-label="Previous items"><ArrowLeft size={17}/></button>
              <button type="button" onClick={() => moveCarousel(1)} aria-label="Next items"><ArrowRight size={17}/></button>
            </div>
          </div>
          <div className="public-media-carousel-viewport" ref={carouselRef} onScroll={(event) => {
            const node = event.currentTarget;
            const remaining = node.scrollWidth - node.clientWidth - node.scrollLeft;
            if (remaining < node.clientWidth * 0.65 && page < pages && !loadingMore && !carouselLoadLockRef.current) {
              carouselLoadLockRef.current = true;
              loadPage(page + 1, true).finally(() => { carouselLoadLockRef.current = false; });
            }
          }}>
            <div className="public-media-carousel-track">
              {items.map((item, index) => (
                <motion.div
                  key={item._id}
                  className="public-carousel-card"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, delay: Math.min(index % 4, 3) * 0.055, ease: [0.22, 1, 0.36, 1] }}
                >
                  <ContentCard item={item} gallery={isGallery} onOpen={openItem} />
                </motion.div>
              ))}
            </div>
          </div>
          <div className="public-media-carousel-footer">
            <span>{loadingMore ? "Loading more stories…" : page < pages ? "More stories load as you explore" : "You're all caught up"}</span>
            <div className="public-media-carousel-progress"><span style={{ width: `${Math.min(100, (items.length / Math.max(items.length, PAGE_SIZE)) * 100)}%` }}/></div>
          </div>
        </section>
      ) : (
        <div className="public-content-state"><ImageIcon size={27} /><strong>No {currentTab.label.toLowerCase()} published yet</strong><span>New updates will appear here when they are ready to share.</span></div>
      )}

      </div>

      {selected && (
        <div className="public-content-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { detailRequestId.current += 1; setSelected(null); } }}>
          <section className="public-content-dialog" role="dialog" aria-modal="true" aria-label={selected.title}>
            <button type="button" className="public-content-close" onClick={() => { detailRequestId.current += 1; setSelected(null); }} aria-label="Close"><X size={21} /></button>
            {detailLoading ? <div className="public-content-state"><LoaderCircle className="public-content-spinner" size={24} /><span>Opening…</span></div> : detailError ? <div className="public-content-state public-content-error">{detailError}</div> : (
              <>
                {isGallery ? (
                  <>
                    <div className="public-gallery-viewer">
                      <div className="public-gallery-stage">
                        {activeGalleryMedia ? (activeGalleryMedia.resourceType === "image" ? <button type="button" className="public-gallery-image-trigger" onClick={() => setLightboxOpen(true)} aria-label="Enlarge selected photo"><MediaPreview media={activeGalleryMedia} className="public-gallery-stage-media" width={2400} quality="best" /><span className="public-gallery-zoom-hint">Click to enlarge</span></button> : <MediaPlayer media={activeGalleryMedia} className="public-gallery-stage-player"/>) : <div className="public-content-placeholder"><ImageIcon size={30}/><span>No approved media in this gallery</span></div>}
                        {galleryMedia.length > 1 && <>
                          <button type="button" className="public-gallery-arrow previous" onClick={() => moveGallerySlide(-1)} aria-label="Previous photo"><ArrowLeft size={21}/></button>
                          <button type="button" className="public-gallery-arrow next" onClick={() => moveGallerySlide(1)} aria-label="Next photo"><ArrowRight size={21}/></button>
                          <span className="public-gallery-position">{selectedMediaIndex + 1} / {galleryMedia.length}</span>
                        </>}
                      </div>
                      {galleryMedia.length > 1 && <div className="public-gallery-thumbnails" aria-label="Gallery photos">
                        {galleryMedia.map((media, index) => <button type="button" key={media._id || media.secureUrl} className={index === selectedMediaIndex ? "active" : ""} onClick={() => setSelectedMediaIndex(index)} aria-label={`Show photo ${index + 1}`} aria-pressed={index === selectedMediaIndex}>
                          <MediaPreview media={media}/>
                        </button>)}
                      </div>}
                    </div>
                  </>
                ) : (
                  <div className="public-detail-hero">{selectedHeroMedia?.resourceType === "image" ? <MediaPreview media={selectedHeroMedia}/> : <MediaPlayer media={selectedHeroMedia}/>}</div>
                )}
                <div className="public-detail-copy">
                  <div className="public-content-meta"><span>{isGallery ? selected.category || "Gallery" : selected.type}</span><time>{formatDate(selected.eventDate || selected.publishedAt)}</time></div>
                  <h2>{selected.title}</h2>
                  {selected.summary && <p className="public-detail-summary">{selected.summary}</p>}
                  {selected.eventDate && <p className="public-detail-venue"><CalendarDays size={17} />{formatDate(selected.eventDate, { weekday: "long" })}{selected.venue ? <><span aria-hidden="true">·</span><MapPin size={16} />{selected.venue}</> : null}</p>}
                  {isGallery ? <p>{selected.description}</p> : renderBody(selected.body)}
                  {!isGallery && selectedRelatedMedia.length > 0 && <div className="public-detail-media-grid">{selectedRelatedMedia.map((media) => media.resourceType === "image" ? <a key={media._id || media.secureUrl} href={media.secureUrl} target="_blank" rel="noreferrer" aria-label={media.title || "Open image in a new tab"}><MediaPreview media={media} /></a> : <MediaPlayer key={media._id || media.secureUrl} media={media} className="public-detail-media-player"/>)}</div>}
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {lightboxOpen && activeGalleryMedia?.resourceType === "image" && (
        <div className="public-gallery-lightbox" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setLightboxOpen(false); }}>
          <section className="public-gallery-lightbox-panel" role="dialog" aria-modal="true" aria-label="Enlarged gallery image">
            <button type="button" className="public-gallery-lightbox-close" onClick={() => setLightboxOpen(false)} aria-label="Close enlarged image"><X size={23}/></button>
            <div className="public-gallery-lightbox-controls" aria-label="Image zoom controls">
              <button type="button" onClick={() => changeLightboxZoom(-0.25)} disabled={lightboxZoom <= 1} aria-label="Zoom out"><ZoomOut size={19}/></button>
              <span>{Math.round(lightboxZoom * 100)}%</span>
              <button type="button" onClick={() => changeLightboxZoom(0.25)} disabled={lightboxZoom >= 5} aria-label="Zoom in"><ZoomIn size={19}/></button>
              <button type="button" onClick={resetLightboxView} disabled={lightboxZoom === 1 && lightboxPan.x === 0 && lightboxPan.y === 0} aria-label="Reset zoom"><RotateCcw size={18}/></button>
            </div>
            <div
              ref={lightboxMediaRef}
              className={lightboxZoom > 1 ? "public-gallery-lightbox-media is-zoomed" : "public-gallery-lightbox-media"}
              onWheel={handleLightboxWheel}
              onPointerDown={handleLightboxPointerDown}
              onPointerMove={handleLightboxPointerMove}
              onPointerUp={handleLightboxPointerUp}
              onPointerCancel={handleLightboxPointerUp}
              onDoubleClick={() => lightboxZoom > 1 ? resetLightboxView() : changeLightboxZoom(1)}
            >
              <MediaPreview media={activeGalleryMedia} width={2400} quality="best" style={{ transform: `translate3d(${lightboxPan.x}px, ${lightboxPan.y}px, 0) scale(${lightboxZoom})`, transformOrigin: "center center", transition: lightboxDragging ? "none" : "transform 240ms cubic-bezier(0.2, 0.75, 0.25, 1)", backfaceVisibility: "hidden" }} />
            </div>
            <div className="public-gallery-lightbox-caption">{activeGalleryMedia.altText || activeGalleryMedia.title || selected?.title}</div>
            {galleryMedia.length > 1 && <>
              <button type="button" className="public-gallery-lightbox-arrow previous" onClick={() => moveGallerySlide(-1)} aria-label="Previous photo"><ArrowLeft size={22}/></button>
              <button type="button" className="public-gallery-lightbox-arrow next" onClick={() => moveGallerySlide(1)} aria-label="Next photo"><ArrowRight size={22}/></button>
            </>}
          </section>
        </div>
      )}
    </section>
  );
}
