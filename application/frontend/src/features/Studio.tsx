import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient, useMutation, useQuery } from '@tanstack/react-query'
import { Sparkles, SlidersHorizontal, LoaderCircle, ArrowUpRight } from 'lucide-react'
import { toast } from 'sonner'
import gallery from '../lib/gallery.json'
import { request, type Design, type Settings } from '../lib/api'
import { Button } from '../components/ui'
import { DesignView } from './Library'

export function Studio() {
  const [params] = useSearchParams()
  const reuse = params.get('reuse')
  const id = reuse && /^[a-f0-9-]{36}$/i.test(reuse) ? reuse : null
  const sample = gallery[Number(params.get('sample') ?? -1)]
  const q = useQuery({
    queryKey: ['designs', id],
    queryFn: () => request<Design>('/' + id),
    enabled: !!id,
  })
  if (id && !q.data)
    return <p className="wrap blockSpace">{q.error?.message || 'Loading settings…'}</p>
  return (
    <Editor
      key={params.toString()}
      initial={
        q.data ?? {
          prompt: sample?.prompt ?? '',
          seed: sample?.seed,
          negativePrompt: '',
          strength: 0.8,
          steps: 25,
          guidanceScale: 7,
        }
      }
    />
  )
}
function Editor({ initial }: { initial: Settings }) {
  const cache = useQueryClient()
  const [prompt, set] = useState(initial.prompt)
  const [example, cycle] = useState(0)
  const generate = useMutation({
    mutationFn: (settings: Settings) => request<Design>('', 'POST', settings),
    onSuccess: (d) => {
      void cache.invalidateQueries({ queryKey: ['designs'] })
      cache.setQueryData(['designs', d.id], d)
      toast.success('Your design is ready')
    },
  })
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = new FormData(e.currentTarget)
    const text = [prompt.trim(), ...['Style', 'Metal', 'Stone'].map((k) => values.get(k))]
      .filter(Boolean)
      .join(', ')
    if (!prompt.trim() || generate.isPending) return
    if (text.length > 500)
      return toast.error(
        'Shorten your prompt. The description and options together must fit 500 characters.',
      )
    generate.mutate({
      prompt: text,
      negativePrompt: String(values.get('negativePrompt')),
      strength: Number(values.get('strength')),
      steps: Number(values.get('steps')),
      guidanceScale: Number(values.get('guidanceScale')),
      seed: values.get('seed') ? Number(values.get('seed')) : undefined,
    })
  }
  return (
    <section className="wrap blockSpace">
      <h2>Design studio</h2>
      <div className="workspace">
        <form className="stack" onSubmit={submit}>
          <div className="row">
            <label htmlFor="idea">Describe your earrings</label>
            <button
              type="button"
              className="textlink"
              onClick={() => {
                set(gallery[example].prompt)
                cycle((example + 1) % gallery.length)
              }}
            >
              Try a prompt <Sparkles />
            </button>
          </div>
          <textarea
            id="idea"
            rows={4}
            required
            maxLength={500}
            value={prompt}
            onChange={(e) => set(e.target.value)}
            placeholder="A pair of delicate gold hoops with tiny emerald drops…"
          />
          <div className="grid grid-cols-3 gap-3">
            {Object.entries({
              Style: ['Hoops', 'Jhumka', 'Studs', 'Chandelier', 'Drops'],
              Metal: ['Yellow gold', 'Silver', 'Rose gold', 'Platinum'],
              Stone: ['Emerald', 'Ruby', 'Pearl', 'Diamond', 'Sapphire'],
            }).map(([key, list]) => (
              <label key={key}>
                {key}
                <select name={key}>
                  <option value="">Any</option>
                  {list.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <details>
            <summary>
              <SlidersHorizontal />
              Advanced settings
            </summary>
            <div className="grid grid-cols-2 gap-4 mt-5">
              <label className="col-span-2">
                Negative prompt
                <input
                  name="negativePrompt"
                  maxLength={500}
                  defaultValue={initial.negativePrompt}
                  placeholder="What to avoid"
                />
              </label>
              {(
                [
                  ['seed', 'Seed', 0, 4294967295, 1],
                  ['strength', 'LoRA strength', 0, 1.2, 0.05],
                  ['guidanceScale', 'Guidance', 1, 15, 0.1],
                  ['steps', 'Steps', 5, 50, 1],
                ] as const
              ).map(([k, label, min, max, step]) => (
                <label key={k}>
                  {label}
                  <input
                    name={k}
                    type="number"
                    required={k !== 'seed'}
                    placeholder="Random"
                    min={min}
                    max={max}
                    step={step}
                    defaultValue={initial[k]}
                  />
                </label>
              ))}
            </div>
          </details>
          <Button disabled={!prompt.trim() || generate.isPending}>
            <Sparkles />
            {generate.isPending ? 'Generating…' : 'Generate design'}
          </Button>
          {generate.error && <small role="alert">{generate.error.message}</small>}
          <p>
            Each generation is saved in your{' '}
            <Link className="underline" to="/history">
              history
            </Link>
            .
          </p>
        </form>
        <div className="canvas" aria-live="polite">
          {generate.data ? (
            <DesignView id={generate.data.id} />
          ) : generate.isPending ? (
            <div className="empty">
              <LoaderCircle className="animate-spin" />
              <h3>Creating your earrings…</h3>
              <p>The first generation can take up to three minutes.</p>
            </div>
          ) : (
            <div className="empty">
              <img width="54" src="/mark.svg" alt="" />
              <h3>Your preview will appear here</h3>
              <Link className="textlink" to="/gallery">
                Find inspiration <ArrowUpRight />
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
