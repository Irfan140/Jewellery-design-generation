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
const steps = [
  {
    Icon: PenLine,
    title: 'Describe your idea',
    text: 'Choose a style, metal and stone, or write your own prompt.',
  },
  {
    Icon: Sparkles,
    title: 'Generate a design',
    text: 'See your description take shape as a pair of AI-generated earrings.',
  },
  {
    Icon: Bookmark,
    title: 'Save your favourites',
    text: 'Revisit your history, refine a prompt or download a PNG.',
  },
]

export function Home() {
  const [position, move] = useState(0)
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
    const timer = window.setTimeout(() => move((i) => i + 1), 7000)
    return () => window.clearTimeout(timer)
  }, [position, paused, reduced])
  return (
    <>
      <section className="hero" aria-label="Jewellery collections" aria-roledescription="carousel">
        <AnimatePresence initial={false}>
          <m.img
            key={position}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { delay: reduced ? 0 : 1.25, duration: 0 } }}
            transition={{ duration: reduced ? 0 : 1.25, ease: 'easeInOut' }}
            style={{ animationPlayState: paused ? 'paused' : 'running' }}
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
              <Link className="btn heroGallery" to="/gallery">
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
              <em aria-live={paused || reduced ? 'polite' : 'off'}>
                <span key={position}>{slides[slide][0]}</span>
              </em>
              {[-1, 1].map((n) => (
                <button
                  key={n}
                  aria-label={n === 1 ? 'Next collection' : 'Previous collection'}
                  onClick={() => move((i) => i + n)}
                >
                  {n === 1 ? <ArrowRight /> : <ArrowLeft />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <Gallery preview />
      <section id="process" aria-labelledby="process-title">
        <div className="wrap blockSpace">
          <div className="label">How it works</div>
          <h2 id="process-title">From idea to <em>earrings</em></h2>
          <ol className="steps">
            {steps.map(({ Icon, title, text }, index) => (
              <m.li
                key={title}
                initial={reduced ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: reduced ? 0 : 0.7, delay: reduced ? 0 : index * 0.13, ease: 'easeOut' }}
              >
                <div className="stepIcon" aria-hidden="true">
                  <Icon />
                </div>
                <div>
                  <span className="stepNumber">Step 0{index + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </m.li>
            ))}
          </ol>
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
    <section className={preview ? 'featured blockSpace' : 'wrap blockSpace'}>
      <div className={preview ? 'wrap row sectionHead' : 'row sectionHead'}>
        <div>
          <div className="label">
            <Gem size={16} /> {preview ? 'Selected works' : 'Inspiration'}
          </div>
          <h2>
            {preview ? (
              <>Featured <em>designs</em></>
            ) : (
              'Design gallery'
            )}
          </h2>
        </div>
        {preview && (
          <Link className="btn viewDesigns" to="/gallery">
            View all designs <ArrowRight />
          </Link>
        )}
      </div>
      <div className={preview ? 'wrap gridCards' : 'gridCards'}>
        {gallery.slice(0, preview ? 4 : undefined).map((item) => (
          <button
            key={item.src}
            className={preview ? 'featuredCard' : 'sample'}
            aria-haspopup="dialog"
            onClick={() => select(item)}
            style={preview ? { backgroundImage: `url(${item.src})` } : undefined}
          >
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
