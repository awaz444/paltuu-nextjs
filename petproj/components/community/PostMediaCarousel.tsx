"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { PostMedia } from "@/lib/community";
import { feedFrameRatio } from "@/lib/mediaFrame";
import PostVideo from "./PostVideo";

// Tallest a feed frame gets; kept in step with FRAME_MAX_H in FeedPost.
const FEED_MAX_H = 520;

/** Which slide a horizontally scrolled track is showing. */
function slideAt(track: HTMLElement): number {
    return track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0;
}

function scrollToSlide(track: HTMLElement | null, i: number, smooth = true) {
    if (!track) return;
    track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? "smooth" : "auto" });
}

/**
 * A post's photos and videos (PALTU-194). Several of them slide sideways:
 * swipe on phones (native scroll snapping), arrows on hover with a mouse, and
 * dots for where you are. Tapping a photo opens it full screen.
 *
 * "feed" fills a frame the first item's shape (4:5 to 16:9, PALTU-159), like
 * the single-photo feed card always did. "page" shows each item whole
 * (object-contain) in a frame up to 75% of the screen tall.
 */
export default function PostMediaCarousel({
    media,
    alt,
    variant,
}: {
    media: PostMedia[];
    alt: string;
    variant: "feed" | "page";
}) {
    const trackRef = useRef<HTMLDivElement>(null);
    const [index, setIndex] = useState(0);
    const [viewerAt, setViewerAt] = useState<number | null>(null);
    const many = media.length > 1;
    const first = media[0];
    const known = first ? feedFrameRatio(first.w, first.h) : null;

    const onScroll = useCallback(() => {
        if (trackRef.current) setIndex(slideAt(trackRef.current));
    }, []);

    const closeViewer = useCallback((last: number) => {
        setViewerAt(null);
        // Leave the card on the photo the visitor ended on.
        setIndex(last);
        scrollToSlide(trackRef.current, last, false);
    }, []);

    if (!first) return null;

    const altFor = (i: number) => (many ? `${alt} (photo ${i + 1})` : alt);
    const fit = variant === "feed" ? "object-cover" : "object-contain";

    // One photo whose size isn't known yet: it sets its own height, as the
    // feed card did before (clamped against the frame's width with cqw).
    if (!many && !known && first.type !== "video") {
        return (
            <>
                <div
                    className={
                        variant === "feed"
                            ? "relative z-10 mt-2.5 overflow-hidden rounded-xl border border-gray-200 bg-gray-100 [container-type:inline-size]"
                            : "mt-3 inline-block max-w-full overflow-hidden rounded-xl border border-gray-200"
                    }
                >
                    <button type="button" onClick={() => setViewerAt(0)} className="block w-full cursor-zoom-in" aria-label="Open photo full screen">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                            src={first.url}
                            alt={alt}
                            className={
                                variant === "feed"
                                    ? "block h-auto max-h-[min(125cqw,520px)] min-h-[56.25cqw] w-full object-cover"
                                    : "block max-h-[75vh] w-auto max-w-full object-contain"
                            }
                            loading={variant === "feed" ? "lazy" : "eager"}
                        />
                    </button>
                </div>
                {viewerAt !== null && <MediaViewer media={media} start={viewerAt} alt={alt} onClose={closeViewer} />}
            </>
        );
    }

    const ratio = known ?? 1;
    const frameStyle: React.CSSProperties =
        variant === "feed"
            ? { aspectRatio: String(ratio), maxWidth: Math.round(FEED_MAX_H * ratio) }
            : { aspectRatio: String(ratio), maxWidth: `calc(75vh * ${ratio})` };

    return (
        <>
            <div
                className={`group relative z-10 overflow-hidden rounded-xl border border-gray-200 ${
                    variant === "feed" ? "mt-2.5 bg-gray-100" : "mt-3 bg-gray-50"
                }`}
                style={frameStyle}
            >
                <div
                    ref={trackRef}
                    onScroll={many ? onScroll : undefined}
                    className="no-scrollbar flex h-full w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain"
                >
                    {media.map((m, i) => (
                        <div key={m.url + i} className={`relative h-full w-full shrink-0 snap-center snap-always ${m.type === "video" ? "bg-black" : ""}`}>
                            {m.type === "video" ? (
                                <PostVideo media={m} className="absolute inset-0 h-full w-full object-contain" />
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setViewerAt(i)}
                                    className="block h-full w-full cursor-zoom-in"
                                    aria-label={many ? `Open photo ${i + 1} of ${media.length} full screen` : "Open photo full screen"}
                                >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                        src={m.url}
                                        alt={altFor(i)}
                                        className={`h-full w-full ${fit}`}
                                        draggable={false}
                                        loading={i === 0 && variant === "page" ? "eager" : "lazy"}
                                    />
                                </button>
                            )}
                        </div>
                    ))}
                </div>

                {many && (
                    <>
                        <span className="pointer-events-none absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-medium text-white">
                            {index + 1}/{media.length}
                        </span>
                        {index > 0 && (
                            <button
                                type="button"
                                onClick={() => scrollToSlide(trackRef.current, index - 1)}
                                aria-label="Previous photo"
                                className="absolute left-2 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow opacity-0 transition-opacity hover:bg-white focus-visible:opacity-100 group-hover:opacity-100 sm:flex"
                            >
                                <ChevronLeft className="h-5 w-5" />
                            </button>
                        )}
                        {index < media.length - 1 && (
                            <button
                                type="button"
                                onClick={() => scrollToSlide(trackRef.current, index + 1)}
                                aria-label="Next photo"
                                className="absolute right-2 top-1/2 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow opacity-0 transition-opacity hover:bg-white focus-visible:opacity-100 group-hover:opacity-100 sm:flex"
                            >
                                <ChevronRight className="h-5 w-5" />
                            </button>
                        )}
                        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
                            {media.map((m, i) => (
                                <span
                                    key={m.url + i}
                                    className={`h-1.5 w-1.5 rounded-full shadow transition-colors ${i === index ? "bg-white" : "bg-white/50"}`}
                                />
                            ))}
                        </div>
                    </>
                )}
            </div>
            {viewerAt !== null && <MediaViewer media={media} start={viewerAt} alt={alt} onClose={closeViewer} />}
        </>
    );
}

/**
 * Full-screen viewer: each item shown whole on black. Swipe or arrow keys to
 * move, Esc, the close button or a tap outside the photo to leave.
 */
function MediaViewer({
    media,
    start,
    alt,
    onClose,
}: {
    media: PostMedia[];
    start: number;
    alt: string;
    onClose: (last: number) => void;
}) {
    const trackRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef<HTMLButtonElement>(null);
    const [index, setIndex] = useState(start);
    const indexRef = useRef(start);
    indexRef.current = index;
    const many = media.length > 1;

    // Open on the photo that was tapped, without animating there.
    useLayoutEffect(() => {
        scrollToSlide(trackRef.current, start, false);
    }, [start]);

    const close = useCallback(() => onClose(indexRef.current), [onClose]);

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        closeRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") close();
            else if (e.key === "ArrowRight") scrollToSlide(trackRef.current, Math.min(indexRef.current + 1, media.length - 1));
            else if (e.key === "ArrowLeft") scrollToSlide(trackRef.current, Math.max(indexRef.current - 1, 0));
        };
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKey);
        };
    }, [close, media.length]);

    return createPortal(
        <div role="dialog" aria-modal="true" aria-label="Photo viewer" className="fixed inset-0 z-[9998] bg-black">
            <div
                ref={trackRef}
                onScroll={() => trackRef.current && setIndex(slideAt(trackRef.current))}
                className="no-scrollbar flex h-full w-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-contain"
            >
                {media.map((m, i) => (
                    <div
                        key={m.url + i}
                        onClick={close}
                        className="flex h-full w-full shrink-0 snap-center snap-always items-center justify-center p-2 sm:p-12"
                    >
                        {m.type === "video" ? (
                            <div onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full">
                                <PostVideo media={m} className="block max-h-[90vh] max-w-full" />
                            </div>
                        ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={m.url}
                                alt={many ? `${alt} (photo ${i + 1})` : alt}
                                onClick={(e) => e.stopPropagation()}
                                draggable={false}
                                className="max-h-full max-w-full select-none object-contain"
                                loading={Math.abs(i - start) <= 1 ? "eager" : "lazy"}
                            />
                        )}
                    </div>
                ))}
            </div>

            <button
                ref={closeRef}
                type="button"
                onClick={close}
                aria-label="Close"
                className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
                <X className="h-6 w-6" />
            </button>

            {many && (
                <>
                    <span className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-white">
                        {index + 1} / {media.length}
                    </span>
                    {index > 0 && (
                        <button
                            type="button"
                            onClick={() => scrollToSlide(trackRef.current, index - 1)}
                            aria-label="Previous photo"
                            className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex"
                        >
                            <ChevronLeft className="h-7 w-7" />
                        </button>
                    )}
                    {index < media.length - 1 && (
                        <button
                            type="button"
                            onClick={() => scrollToSlide(trackRef.current, index + 1)}
                            aria-label="Next photo"
                            className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:flex"
                        >
                            <ChevronRight className="h-7 w-7" />
                        </button>
                    )}
                </>
            )}
        </div>,
        document.body
    );
}
