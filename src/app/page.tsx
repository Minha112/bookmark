import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BookmarksClient from '@/components/BookmarksClient'

export default async function HomePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch initial bookmarks server-side for fast first paint
  const { data: bookmarks } = await supabase
    .from('bookmarks')
    .select('*')
    .order('created_at', { ascending: false })

  return (
    <BookmarksClient
      initialBookmarks={bookmarks ?? []}
      userId={user.id}
      userEmail={user.email ?? ''}
    />
  )
}
