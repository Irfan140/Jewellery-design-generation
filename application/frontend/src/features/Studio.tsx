import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQueryClient, useMutation, useMutationState, useQuery } from '@tanstack/react-query'
import { Sparkles, SlidersHorizontal, ArrowUpRight } from 'lucide-react'
import { toast } from 'sonner'
import gallery from '../../../shared/gallery.json'
import { generationStatus, variation, buildPrompt, defaults, options, type Choices } from '../../../shared/studio'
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
          ...defaults,
          prompt: sample?.prompt ?? '',
          seed: sample?.seed,
        }
      }
    />
  )
}
function Progress({ started }: { started: number }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const { elapsed, message } = generationStatus(started, now)
  return (
    <div className="stack text-center w-full">
      <div className="generation-skeleton motion-safe:animate-pulse">
        <img src="/mark.svg" width="64" alt="" />
      </div>
      <h3>Creating your earrings…</h3>
      <span role="timer" className="tabular-nums">{elapsed}</span>
      <p role="status">{message}</p>
      <Link className="textlink self-center" to="/history">Continue in background <ArrowUpRight /></Link>
    </div>
  )
}

function Editor({ initial }: { initial: Settings }) {
  const cache = useQueryClient()
  const [prompt, set] = useState(initial.prompt)
  const [choices, choose] = useState<Choices>({})
  const text = buildPrompt(prompt, choices)
  const [example, cycle] = useState(0)
  const [started] = useMutationState({
    filters: { mutationKey: ['generate-design'], status: 'pending' },
    select: (mutation) => mutation.state.submittedAt,
  })
  const generate = useMutation({
    mutationKey: ['generate-design'],
    retry: false,
    mutationFn: (settings: Settings) => request<Design>('', 'POST', settings),
    onSuccess: (d) => {
      void cache.invalidateQueries({ queryKey: ['designs'] })
      cache.setQueryData(['designs', d.id], d)
      toast.success('Your design is ready')
    },
  })
  const busy = generate.isPending || started !== undefined
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = new FormData(e.currentTarget)
    if (!prompt.trim() || busy) return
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
            {Object.entries(options).map(([key, list]) => (
              <label key={key}>
                {key}
                <select name={key} onChange={(e) => choose({ ...choices, [key]: e.target.value })}>
                  <option value="">Any</option>
                  {list.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {prompt.trim() && text !== prompt.trim() && (
            <p className="meta"><strong>Generation prompt</strong> · {text}</p>
          )}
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
          <Button disabled={!prompt.trim() || busy}>
            <Sparkles />
            {busy ? 'Generating…' : 'Generate design'}
          </Button>
          {!busy && generate.error && (
            <div className="stack">
              <small role="alert">{generate.error.message} Check History before retrying.</small>
              <button className="textlink" type="button" onClick={() => generate.mutate(generate.variables)}>Retry generation</button>
            </div>
          )}
          <p>
            Each generation is saved in your{' '}
            <Link className="underline" to="/history">
              history
            </Link>
            .
          </p>
        </form>
        <div className="canvas">
          {busy ? (
            <Progress started={started ?? generate.submittedAt} />
          ) : generate.data ? (
            <div className="stack">
              <DesignView id={generate.data.id} />
              <Button onClick={() => generate.mutate(variation(generate.data))}>
                <Sparkles /> Generate variation
              </Button>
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
