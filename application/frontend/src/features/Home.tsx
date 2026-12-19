import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Sparkles,
  PenLine,
  Gem,
  Bookmark,
  Pause,
  Play,
} from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import gallery from '../../../shared/gallery.json'
import { Button, Modal } from '../components/ui'
const slides = [
  ['Emerald Nocturne', 'Emerald pear drops set in ornate gold and diamonds'],
  ['Pearl Reverie', 'Baroque pearl drops with sculpted gold ribbons'],
  ['Ruby Heritage', 'Ruby and gold jhumka earrings with beaded edges'],
]
export function Home() {
  const [position, move] = useState(0)
  const [direction, setDirection] = useState(1)
  const [preference] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)'))
  const [reduced, setReduced] = useState(preference.matches)
  useEffect(() => {
    const update = () => setReduced(preference.matches)
    preference.addEventListener('change', update)
    return () => preference.removeEventListener('change', update)
  }, [preference])
  const [paused, pause] = useState(false)
  const slide = ((position % slides.length) + slides.length) % slides.length
  useEffect(() => {
    if (paused || reduced) return
    const timer = window.setTimeout(() => {
      setDirection(1)
      move((i) => i + 1)
    }, 3500)
    return () => window.clearTimeout(timer)
  }, [position, paused, reduced])
  return (
    <>
      <section className="hero" aria-label="Jewellery collections" aria-roledescription="carousel">
        <AnimatePresence initial={false} custom={direction}>
          <m.img
            key={position}
            custom={direction}
            variants={{
              enter: (n: number) => ({ x: n * 100 + '%' }),
              leave: (n: number) => ({ x: -n * 100 + '%' }),
            }}
            initial="enter"
            animate={{ x: '0%' }}
            exit="leave"
            transition={{ duration: reduced ? 0 : 0.95, ease: [0.65, 0, 0.25, 1] }}
            src={'/hero' + slide + '.png'}
            alt={slides[slide][1]}
          />
        </AnimatePresence>
        <div className="wrap heroInner">
          <div className="copy">
            <div className="label">
              <span /> AI-powered design studio
            </div>
            <h1>
              Jewellery design,
              <br />
              <em>reimagined.</em>
            </h1>
            <p>Turn your ideas into bespoke earring designs with the power of generative AI.</p>
            <div className="actions">
              <Button asChild>
                <Link to="/studio">
                  <Sparkles size={18} />
                  Start designing
                </Link>
              </Button>
              <Link className="textlink" to="/gallery">
                Explore gallery <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
          <div className="slider">
            <div className="counter">
              0{slide + 1}
              <span>
                <i style={{ width: ((slide + 1) * 100) / 3 + '%' }} />
              </span>
              03
              {!reduced && (
                <button
                  className="playback"
                  aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
                  onClick={() => pause(!paused)}
                >
                  {paused ? <Play /> : <Pause />}
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <em aria-live={paused || reduced ? 'polite' : 'off'}>{slides[slide][0]}</em>
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  aria-label={n === 1 ? 'Next collection' : 'Previous collection'}
                  onClick={() => {
                    setDirection(n)
                    move((i) => i + n)
                  }}
                >
                  {n === 1 ? <ArrowRight /> : <ArrowLeft />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <Gallery preview />
      <section id="process" className="tint">
        <div className="wrap blockSpace">
          <div className="label">How it works</div>
          <h2>From idea to earrings</h2>
          <div className="steps">
            {[
              [
                PenLine,
                'Describe your idea',
                'Choose a style, metal and stone, or write your own prompt.',
              ],
              [
                Sparkles,
                'Generate a design',
                'See your description take shape as a pair of AI-generated earrings.',
              ],
              [
                Bookmark,
                'Save your favourites',
                'Revisit your history, refine a prompt or download a PNG.',
              ],
            ].map(([Icon, title, text]) => (
              <article key={String(title)}>
                <div className="stepIcon">
                  <Icon />
                </div>
                <h3>{String(title)}</h3>
                <p>{String(text)}</p>
              </article>
            ))}
          </div>
          <Button asChild>
            <Link to="/studio">
              Open the studio <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>
    </>
  )
}
export function Gallery({ preview = false }: { preview?: boolean }) {
  const [active, select] = useState<(typeof gallery)[number]>()
  return (
    <section className="wrap blockSpace">
      <div className="row sectionHead">
        <div>
          <div className="label">
            <Gem size={16} /> {preview ? 'Selected works' : 'Inspiration'}
          </div>
          <h2>{preview ? 'Featured designs' : 'Design gallery'}</h2>
        </div>
        {preview && (
          <Link className="textlink" to="/gallery">
            View all designs <ArrowRight />
          </Link>
        )}
      </div>
      <div className="gridCards">
        {gallery.slice(0, preview ? 4 : undefined).map((item) => (
          <button key={item.src} className="sample" onClick={() => select(item)}>
            <div>
              <img loading="lazy" src={item.src} alt={item.prompt} />
            </div>
            <h3>
              {item.name}
              <ArrowUpRight />
            </h3>
          </button>
        ))}
      </div>
      {active && (
        <Modal title={active.name} close={() => select(undefined)}>
          <img src={active.src} alt={active.prompt} />
          <p>{active.prompt}</p>
          <Button asChild>
            <Link to={'/studio?sample=' + gallery.indexOf(active)}>
              Try this design <ArrowRight />
            </Link>
          </Button>
        </Modal>
      )}
    </section>
  )
}
