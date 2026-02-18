'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { PlusIcon, LinkIcon } from 'lucide-react'

export default function AddBookmarkForm() {
    const [title, setTitle] = useState('')
    const [url, setUrl] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const supabase = createClient()

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setError(null)

        // Basic URL validation
        try {
            new URL(url)
        } catch {
            setError('Please enter a valid URL (e.g. https://example.com)')
            return
        }

        setLoading(true)

        // Get the current user so we can pass user_id explicitly (required by RLS)
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) {
            setError('You must be signed in to add bookmarks.')
            setLoading(false)
            return
        }

        const { error: insertError } = await supabase.from('bookmarks').insert({
            title: title.trim(),
            url: url.trim(),
            user_id: user.id,
        })

        setLoading(false)

        if (insertError) {
            setError(insertError.message)
        } else {
            setTitle('')
            setUrl('')
        }
    }

    return (
        <div className="bg-gray-900/60 backdrop-blur border border-gray-800 rounded-2xl p-6 mb-8 shadow-xl">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-4">
                Add Bookmark
            </h2>
            <form onSubmit={handleSubmit} className="space-y-3">
                <div className="relative">
                    <input
                        type="text"
                        placeholder="Title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                        className="w-full bg-gray-800/80 border border-gray-700 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none transition-all duration-200 text-sm"
                    />
                </div>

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

                {error && (
                    <p className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
                        {error}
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
    )
}
