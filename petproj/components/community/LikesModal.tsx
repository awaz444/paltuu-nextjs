"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "@/components/Link";
import Avatar from "./Avatar";
import Modal from "./Modal";

type Liker = {
    like_id: string;
    user_id: number;
    name: string;
    profile_image_url: string | null;
    social_username: string | null;
};

/**
 * People who liked a post, newest first (the web's version of the app's
 * LikesBottomSheet). Opened by pressing and holding the paw. Needs a signed-in
 * viewer: the likes endpoint answers 401 otherwise.
 */
export default function LikesModal({ open, onClose, postId }: { open: boolean; onClose: () => void; postId: number }) {
    const [likers, setLikers] = useState<Liker[]>([]);
    const [cursor, setCursor] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [failed, setFailed] = useState(false);
    const [started, setStarted] = useState(false);
    // Bumped on every open so a late answer from an earlier open is dropped.
    const generation = useRef(0);

    const load = useCallback(
        async (after: string | null) => {
            const gen = generation.current;
            setLoading(true);
            setFailed(false);
            try {
                const qs = new URLSearchParams({ limit: "30" });
                if (after) qs.set("cursor", after);
                const res = await fetch(`/api/v1/social/posts/${postId}/likes?${qs}`, { credentials: "include" });
                if (!res.ok) throw new Error(String(res.status));
                const body: { likes: Liker[]; next_cursor: string | null } = await res.json();
                if (gen !== generation.current) return;
                setLikers((prev) => (after ? [...prev, ...body.likes] : body.likes));
                setCursor(body.next_cursor);
            } catch {
                if (gen === generation.current) setFailed(true);
            } finally {
                if (gen === generation.current) setLoading(false);
            }
        },
        [postId]
    );

    useEffect(() => {
        if (!open) return;
        generation.current += 1;
        setLikers([]);
        setCursor(null);
        setStarted(true);
        load(null);
    }, [open, load]);

    const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        if (cursor && !loading && el.scrollTop + el.clientHeight >= el.scrollHeight - 120) load(cursor);
    };

    const empty = started && !loading && !failed && likers.length === 0;

    return (
        <Modal open={open} onClose={onClose} label="Liked by">
            <h2 className="px-6 pb-3 pt-4 text-center text-base font-bold text-gray-900">Liked by</h2>
            <div className="max-h-[60vh] overflow-y-auto border-t border-gray-100 pb-2" onScroll={onScroll}>
                {likers.map((u) => (
                    <Link
                        key={u.like_id}
                        href={`/profile/${u.user_id}`}
                        onClick={onClose}
                        className="flex items-center gap-3 px-5 py-2.5 hover:bg-gray-50"
                    >
                        <Avatar src={u.profile_image_url} name={u.social_username || u.name} size={40} />
                        <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-gray-900">{u.social_username || u.name}</span>
                            {u.social_username && <span className="block truncate text-xs text-gray-500">{u.name}</span>}
                        </span>
                    </Link>
                ))}
                {loading && (
                    <div className="flex justify-center py-5" aria-label="Loading">
                        <span className="h-5 w-5 animate-spin rounded-full border-2 border-gray-200 border-t-primary" />
                    </div>
                )}
                {failed && (
                    <div className="px-6 py-5 text-center text-sm text-gray-600">
                        Couldn&apos;t load likes.{" "}
                        <button type="button" onClick={() => load(likers.length ? cursor : null)} className="font-semibold text-primary">
                            Try again
                        </button>
                    </div>
                )}
                {empty && <p className="px-6 py-5 text-center text-sm text-gray-500">No likes yet.</p>}
            </div>
        </Modal>
    );
}
