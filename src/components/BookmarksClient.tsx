'use client'

import { useState, useCallback, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PlusIcon, LinkIcon, ExternalLinkIcon, Trash2Icon, BookmarkIcon, LogOutIcon } from 'lucide-react'

type Bookmark = {
    id: string
    user_id: string
    title: string
    url: string
    created_at: string
}

interface BookmarksClientProps {
    initialBookmarks: Bookmark[]
    userId: string
    userEmail: string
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

export default function BookmarksClient({ initialBookmarks, userId, userEmail }: BookmarksClientProps) {
    const [bookmarks, setBookmarks] = useState<Bookmark[]>(initialBookmarks)
    const [title, setTitle] = useState('')
    const [url, setUrl] = useState('')
    const [loading, setLoading] = useState(false)
    const [formError, setFormError] = useState<string | null>(null)
    const [deletingId, setDeletingId] = useState<string | null>(null)

    const supabase = createClient()

    // Realtime subscription for cross-tab sync
    useEffect(() => {
        const channel = supabase
            .channel(`bookmarks-${userId}`)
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

    const handleAdd = useCallback(async (e: React.FormEvent) => {
        e.preventDefault()
        setFormError(null)

        try {
            new URL(url)
        } catch {
            setFormError('Please enter a valid URL (e.g. https://example.com)')
            return
        }

        setLoading(true)

        const { data, error: insertError } = await supabase
            .from('bookmarks')
            .insert({ title: title.trim(), url: url.trim(), user_id: userId })
            .select()
            .single()

        setLoading(false)

        if (insertError) {
            setFormError(insertError.message)
        } else if (data) {
            // Optimistic update — add to list immediately
            setBookmarks((prev) => {
                if (prev.some((b) => b.id === data.id)) return prev
                return [data, ...prev]
            })
            setTitle('')
            setUrl('')
        }
    }, [supabase, title, url, userId])

    const handleDelete = useCallback(async (id: string) => {
        // Optimistic: remove immediately
        setBookmarks((prev) => prev.filter((b) => b.id !== id))
        setDeletingId(id)
        const { error } = await supabase.from('bookmarks').delete().eq('id', id)
        if (error) {
            console.error('Delete error:', error.message)
            // Restore on failure
            const { data } = await supabase
                .from('bookmarks')
                .select('*')
                .order('created_at', { ascending: false })
            if (data) setBookmarks(data)
        }
        setDeletingId(null)
    }, [supabase])

    const handleSignOut = async () => {
        await supabase.auth.signOut()
        window.location.href = '/login'
    }

    return (
        <div className="min-h-screen bg-gray-950">
            {/* Background gradient */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-60 -right-60 w-[500px] h-[500px] bg-indigo-600/10 rounded-full blur-3xl" />
                <div className="absolute -bottom-60 -left-60 w-[500px] h-[500px] bg-violet-600/10 rounded-full blur-3xl" />
            </div>

            <div className="relative max-w-3xl mx-auto px-4 py-8">
                {/* Header */}
                <header className="flex items-center justify-between mb-10">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-violet-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
                            <BookmarkIcon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-white leading-tight">Smart Bookmarks</h1>
                            <p className="text-xs text-gray-500 truncate max-w-[200px]">{userEmail}</p>
                        </div>
                    </div>

                    <button
                        onClick={handleSignOut}
                        className="flex items-center gap-2 text-sm text-gray-400 hover:text-white bg-gray-800/60 hover:bg-gray-700/60 border border-gray-700 hover:border-gray-600 px-4 py-2 rounded-xl transition-all duration-200"
                    >
                        <LogOutIcon className="w-4 h-4" />
                        Sign out
                    </button>
                </header>

                {/* Add Bookmark Form */}
                <div className="bg-gray-900/60 backdrop-blur border border-gray-800 rounded-2xl p-6 mb-8 shadow-xl">
                    <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-4">
                        Add Bookmark
                    </h2>
                    <form onSubmit={handleAdd} className="space-y-3">
                        <input
                            type="text"
                            placeholder="Title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            required
                            className="w-full bg-gray-800/80 border border-gray-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none transition-all duration-200 text-sm"
                        />

                        <div className="relative flex items-center">
                            <LinkIcon className="absolute left-4 w-4 h-4 text-gray-500 pointer-events-none" />
                            <input
                                type="text"
                                placeholder="https://example.com"
                                value={url}
                                onChange={(e) => setUrl(e.target.value)}
                                required
                                className="w-full bg-gray-800/80 border border-gray-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 rounded-xl pl-10 pr-4 py-3 text-white placeholder-gray-500 outline-none transition-all duration-200 text-sm"
                            />
                        </div>

                        {formError && (
                            <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                                {formError}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={loading || !title.trim() || !url.trim()}
                            className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 shadow-lg shadow-indigo-500/20 active:scale-95 text-sm"
                        >
                            <PlusIcon className="w-4 h-4" />
                            {loading ? 'Adding...' : 'Add Bookmark'}
                        </button>
                    </form>
                </div>

                {/* Bookmark List */}
                {bookmarks.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="w-16 h-16 bg-gray-800/60 rounded-2xl flex items-center justify-center mb-4">
                            <BookmarkIcon className="w-8 h-8 text-gray-600" />
                        </div>
                        <p className="text-gray-400 font-medium">No bookmarks yet</p>
                        <p className="text-gray-600 text-sm mt-1">Add your first bookmark above.</p>
                    </div>
                ) : (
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
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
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
                )}
            </div>
        </div>
    )
}
