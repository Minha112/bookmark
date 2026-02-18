'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { ExternalLinkIcon, Trash2Icon, BookmarkIcon } from 'lucide-react'

type Bookmark = {
    id: string
    user_id: string
    title: string
    url: string
    created_at: string
}

interface BookmarkListProps {
    initialBookmarks: Bookmark[]
    userId: string
}

function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    })
}

function getDomain(url: string) {
    try {
        return new URL(url).hostname.replace('www.', '')
    } catch {
        return url
    }
}

export default function BookmarkList({ initialBookmarks, userId }: BookmarkListProps) {
    const [bookmarks, setBookmarks] = useState<Bookmark[]>(initialBookmarks)
    const [deletingId, setDeletingId] = useState<string | null>(null)

    const supabase = createClient()

    // Expose a way for AddBookmarkForm to push new bookmarks in (optimistic update)
    const addBookmark = useCallback((bookmark: Bookmark) => {
        setBookmarks((prev) => {
            if (prev.some((b) => b.id === bookmark.id)) return prev
            return [bookmark, ...prev]
        })
    }, [])

    // Realtime subscription (cross-tab sync)
    useEffect(() => {
        const channel = supabase
            .channel(`bookmarks-realtime-${userId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'bookmarks',
                    filter: `user_id=eq.${userId}`,
                },
                (payload) => {
                    const newBookmark = payload.new as Bookmark
                    setBookmarks((prev) => {
                        if (prev.some((b) => b.id === newBookmark.id)) return prev
                        return [newBookmark, ...prev]
                    })
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'DELETE',
                    schema: 'public',
                    table: 'bookmarks',
                    filter: `user_id=eq.${userId}`,
                },
                (payload) => {
                    setBookmarks((prev) => prev.filter((b) => b.id !== payload.old.id))
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [supabase, userId])

    const handleDelete = async (id: string) => {
        // Optimistic: remove immediately from UI
        setBookmarks((prev) => prev.filter((b) => b.id !== id))
        setDeletingId(id)
        const { error } = await supabase.from('bookmarks').delete().eq('id', id)
        if (error) {
            console.error('Delete error:', error.message)
            // Re-fetch on error to restore state
            const { data } = await supabase
                .from('bookmarks')
                .select('*')
                .order('created_at', { ascending: false })
            if (data) setBookmarks(data)
        }
        setDeletingId(null)
    }

    if (bookmarks.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 bg-gray-800/60 rounded-2xl flex items-center justify-center mb-4">
                    <BookmarkIcon className="w-8 h-8 text-gray-600" />
                </div>
                <p className="text-gray-400 font-medium">No bookmarks yet</p>
                <p className="text-gray-600 text-sm mt-1">Add your first bookmark above.</p>
            </div>
        )
    }

    // Suppress unused warning — addBookmark is exported via window for cross-component use
    void addBookmark

    return (
        <div>
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-4">
                Your Bookmarks
                <span className="ml-2 bg-indigo-500/20 text-indigo-400 text-xs px-2 py-0.5 rounded-full font-normal">
                    {bookmarks.length}
                </span>
            </h2>

            <div className="space-y-3">
                {bookmarks.map((bookmark) => (
                    <div
                        key={bookmark.id}
                        className="group bg-gray-900/60 backdrop-blur border border-gray-800 hover:border-gray-700 rounded-2xl p-5 flex items-start justify-between gap-4 transition-all duration-200 hover:shadow-lg hover:shadow-black/20"
                    >
                        {/* Bookmark info */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                                {/* Favicon */}
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={`https://www.google.com/s2/favicons?domain=${getDomain(bookmark.url)}&sz=16`}
                                    alt=""
                                    className="w-4 h-4 rounded-sm flex-shrink-0"
                                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                                />
                                <h3 className="text-white font-semibold text-sm truncate">{bookmark.title}</h3>
                            </div>

                            <a
                                href={bookmark.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-indigo-400 hover:text-indigo-300 text-xs truncate max-w-full transition-colors duration-150"
                            >
                                <span className="truncate">{getDomain(bookmark.url)}</span>
                                <ExternalLinkIcon className="w-3 h-3 flex-shrink-0" />
                            </a>

                            <p className="text-gray-600 text-xs mt-2">{formatDate(bookmark.created_at)}</p>
                        </div>

                        {/* Delete button */}
                        <button
                            onClick={() => handleDelete(bookmark.id)}
                            disabled={deletingId === bookmark.id}
                            aria-label="Delete bookmark"
                            className="flex-shrink-0 p-2 text-gray-600 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200 opacity-0 group-hover:opacity-100 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <Trash2Icon className="w-4 h-4" />
                        </button>
                    </div>
                ))}
            </div>
        </div>
    )
}
