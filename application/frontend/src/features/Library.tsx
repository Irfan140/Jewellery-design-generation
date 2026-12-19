import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRight, Download, Heart, Expand, Trash2, RotateCcw, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { useStudio } from '../lib/studio'
import { auth, base, failure, request, useDesigns, type Design } from '../lib/api'
import { Button, Modal } from '../components/ui'
export function DesignView({ id, close }: { id: string; close?: () => void }) {
  const cache = useQueryClient()
  const [zoom, setZoom] = useState(false)
  const { generate } = useStudio()
  const [deleting, setDeleting] = useState(false)
  const q = useQuery({ queryKey: ['designs', id], queryFn: () => request<Design>('/' + id) })
  const mutate = useMutation({
    mutationFn: async (remove: boolean) => {
      await request(
        '/' + id,
        remove ? 'DELETE' : 'PATCH',
        remove ? undefined : { favorite: !q.data?.favorite },
      )
    },
    onError: failure,
    onSuccess: (_, remove) => {
      if (remove && generate.data?.id === id) generate.reset()
      if (remove) close?.()
      toast.success(
        remove
          ? 'Design deleted'
          : q.data?.favorite
            ? 'Removed from favourites'
            : 'Saved to favourites',
      )
      void cache.invalidateQueries({ queryKey: ['designs'] })
    },
  })
  const d = q.data
  if (!d) return <p>{q.error?.message || 'Loading…'}</p>
  const img = <img loading="lazy" src={base + d.imageUrl} alt={d.prompt} />
  return (
    <div className="stack">
      <button className="photo" aria-label="Enlarge design" onClick={() => setZoom(true)}>
        {img}
        <Expand />
      </button>
      <p>{d.prompt}</p>
      <div className="meta">
        {d.mode === 'mock' ? 'Mock preview · ' : ''}Seed {d.seed} · Strength {d.strength} · Guidance{' '}
        {d.guidanceScale} · {d.steps} steps
      </div>
      <div className="tools">
        <button
          aria-label="Favourite"
          title="Favourite"
          disabled={mutate.isPending}
          aria-pressed={d.favorite}
          onClick={() => mutate.mutate(false)}
        >
          <Heart fill={d.favorite ? 'currentColor' : 'none'} />
        </button>
        <a href={base + d.imageUrl + '?download=1'} aria-label="Download PNG" title="Download PNG">
          <Download />
        </a>
        <Link to={'/studio?reuse=' + id} onClick={() => close?.()}>
          <RotateCcw />
          Reuse settings
        </Link>
        {close && (
          <button aria-label="Delete" title="Delete" onClick={() => setDeleting(true)}>
            <Trash2 />
          </button>
        )}
      </div>
      {deleting && (
        <div className="row">
          <p>Delete permanently?</p>
          <button onClick={() => setDeleting(false)}>Cancel</button>
          <button
            className="text-red-500"
            disabled={mutate.isPending}
            onClick={() => mutate.mutate(true)}
          >
            Delete
          </button>
        </div>
      )}
      {zoom && (
        <Modal title="Image preview" close={() => setZoom(false)}>
          <div className="zoom">{img}</div>
        </Modal>
      )}
    </div>
  )
}
export function Library({
  dashboard = false,
  favorite = false,
}: {
  dashboard?: boolean
  favorite?: boolean
}) {
  const [pair, compare] = useState<Design[] | null>(null)
  function choose(d: Design) {
    if (!pair) return select(d.id)
    compare(pair.some((item) => item.id === d.id) ? [] : [...pair, d])
  }
  const [page, change] = useState(1)
  const [id, select] = useState('')
  const q = useDesigns(page, favorite, dashboard ? 4 : 12)
  const name = auth.useSession().data?.user.name.split(' ')[0]
  return (
    <section className="wrap blockSpace">
      <div className="sectionHead row">
        <div>
          <div className="label">Your workspace</div>
          <h2>{dashboard ? 'Welcome, ' + name : favorite ? 'Favourites' : 'Design history'}</h2>
        </div>
        <Button asChild>
          <Link to="/studio">
            <Plus />
            New design
          </Link>
        </Button>
      </div>
      {dashboard && (
        <div className="row mb-6">
          <h3>Recent designs</h3>
          <Link className="textlink" to="/history">
            History <ArrowRight />
          </Link>
        </div>
      )}
      {!dashboard && (pair || (q.data?.items.length ?? 0) > 1 || page > 1) && (
        <div className="row mb-6">
          <button className="textlink" onClick={() => compare(pair ? null : [])}>
            {pair ? 'Cancel comparison' : 'Compare designs'}
          </button>
          {pair && <p>Select two designs ({pair.length}/2)</p>}
        </div>
      )}
      {pair?.length === 2 && (
        <Modal title="Compare designs" close={() => compare(null)}>
          <div className="compare">
            {pair.map((d) => (
              <div key={d.id} className="stack">
                <img loading="lazy" src={base + d.imageUrl} alt={d.prompt} />
                <p>{d.prompt}</p>
                <div className="meta">
                  Seed {d.seed} · Strength {d.strength}
                </div>
                <Link className="textlink" to={'/studio?reuse=' + d.id}>
                  Reuse settings
                </Link>
              </div>
            ))}
          </div>
        </Modal>
      )}
      {q.isPending ? (
        <p>Loading…</p>
      ) : q.error ? (
        <button onClick={() => q.refetch()}>Unable to load. Retry</button>
      ) : q.data.items.length ? (
        <div className="gridCards">
          {q.data.items.map((d) => (
            <button
              key={d.id}
              className="sample text-left"
              aria-pressed={pair ? pair.some((item) => item.id === d.id) : undefined}
              onClick={() => choose(d)}
            >
              <div className="relative">
                <img loading="lazy" src={base + d.imageUrl + '?view=thumbnail'} alt={d.prompt} />
                {d.favorite && (
                  <Heart className="absolute right-4 top-4 text-white" fill="currentColor" />
                )}
              </div>
              <p className="truncate mt-3">{d.prompt}</p>
              <span className="meta">
                {new Date(d.createdAt).toLocaleDateString()} · {d.mode}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="empty">
          <h3>{favorite ? 'No saved favourites here' : 'No designs here yet'}</h3>
          <Link className="textlink" to={favorite ? '/history' : '/studio'}>
            {favorite ? 'Browse your history' : 'Create a design'} <ArrowRight />
          </Link>
        </div>
      )}
      {!dashboard && (page > 1 || q.data?.hasMore) && (
        <div className="row mt-6">
          <button disabled={page === 1} onClick={() => change(page - 1)}>
            Previous
          </button>
          Page {page}
          <button disabled={!q.data?.hasMore} onClick={() => change(page + 1)}>
            Next
          </button>
        </div>
      )}
      {id && (
        <Modal title="Your design" close={() => select('')}>
          <DesignView id={id} close={() => select('')} />
        </Modal>
      )}
    </section>
  )
}
export function Profile() {
  const user = auth.useSession().data?.user
  const cache = useQueryClient()
  const go = useNavigate()
  return (
    <section className="wrap blockSpace stack">
      <div className="label">Profile</div>
      <h2>{user?.name}</h2>
      <p>{user?.email}</p>
      <Button
        className="self-start"
        onClick={async () => {
          try {
            const r = await auth.signOut()
            if (r.error) throw Error()
            cache.clear()
            go('/')
          } catch {
            toast.error('Unable to sign out. Try again.')
          }
        }}
      >
        Sign out
      </Button>
    </section>
  )
}
