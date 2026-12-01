/**
 * Mengekstrak YouTube Video ID (11 karakter) dari berbagai format URL YouTube:
 * - https://www.youtube.com/watch?v=VIDEO_ID
 * - https://youtu.be/VIDEO_ID
 * - https://www.youtube.com/shorts/VIDEO_ID
 * - https://www.youtube.com/embed/VIDEO_ID
 * - https://www.youtube.com/live/VIDEO_ID
 */
export function extractYoutubeId(input?: string | null): string | null {
    if (!input) return null;
    const trimmed = input.trim();
    if (!trimmed) return null;

    // Jika user menempel langsung ID 11 karakter
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
        return trimmed;
    }

    try {
        const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
        const host = url.hostname.replace(/^www\./, '').toLowerCase();

        let id: string | null = null;
        if (host === 'youtu.be') {
            id = url.pathname.split('/').filter(Boolean)[0] || null;
        } else if (
            host === 'youtube.com' ||
            host === 'm.youtube.com' ||
            host === 'youtube-nocookie.com'
        ) {
            if (url.pathname === '/watch') {
                id = url.searchParams.get('v');
            } else {
                const match = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/);
                if (match) id = match[1];
            }
        }

        if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
            return id;
        }
    } catch {
        return null;
    }

    return null;
}

export function getYoutubeEmbedUrl(input?: string | null, autoplay = false): string | null {
    const id = extractYoutubeId(input);
    if (!id) return null;
    return `https://www.youtube-nocookie.com/embed/${id}?rel=0&enablejsapi=1${autoplay ? '&autoplay=1' : ''}`;
}

export function getYoutubeWatchUrl(input?: string | null): string | null {
    const id = extractYoutubeId(input);
    return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

export function getYoutubeThumbnailUrl(input?: string | null): string | null {
    const id = extractYoutubeId(input);
    return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}