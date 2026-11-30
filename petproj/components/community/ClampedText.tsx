"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Post text cut to three lines, with "Read more" under it when there is more
 * to read; tapping it opens the rest in place (PALTU-196). The button only
 * shows when the text really is cut off, measured after layout and again
 * when the width changes (rotating a phone).
 */
export default function ClampedText({ children, className = "" }: { children: ReactNode; className?: string }) {
    const ref = useRef<HTMLParagraphElement>(null);
    const [open, setOpen] = useState(false);
    const [cut, setCut] = useState(false);

    useEffect(() => {
        const el = ref.current;
        if (!el || open) return;
        const check = () => setCut(el.scrollHeight > el.clientHeight + 1);
        check();
        const ro = new ResizeObserver(check);
        ro.observe(el);
        return () => ro.disconnect();
    }, [open]);

    return (
        <>
            <p ref={ref} className={`${className} ${open ? "" : "line-clamp-3"}`}>
                {children}
            </p>
            {cut && !open && (
                // Above the row's link, so it opens the text instead of the post.
                <button
                    type="button"
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setOpen(true);
                    }}
                    className="relative z-10 mt-0.5 text-sm font-semibold text-gray-500 hover:text-gray-800"
                >
                    Read more
                </button>
            )}
        </>
    );
}
