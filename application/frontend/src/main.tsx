import { lazy, Suspense, useRef, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  NavLink,
  Outlet,
  Navigate,
  useLocation,
} from 'react-router-dom'
import { Moon, Sun, Menu, X, UserRound, ArrowUpRight } from 'lucide-react'
import { Toaster } from 'sonner'
import { LazyMotion, MotionConfig } from 'motion/react'
import { StudioContext, useStudioWorkspace } from './lib/studio'
import { auth, createCache } from './lib/api'
import { Home, Gallery } from './features/Home'
const Privacy = lazy(() => import('./features/Privacy').then((m) => ({ default: m.Privacy })))
const DeleteAccount = lazy(() => import('./features/Privacy').then((m) => ({ default: m.DeleteAccount })))
const Auth = lazy(() => import('./features/Auth').then((m) => ({ default: m.Auth })))
const Library = lazy(() => import('./features/Library').then((m) => ({ default: m.Library })))
const Profile = lazy(() => import('./features/Library').then((m) => ({ default: m.Profile })))
const Studio = lazy(() => import('./features/Studio').then((m) => ({ default: m.Studio })))
import { GlassLens } from './components/GlassLens'
import { Button } from './components/ui'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-500-italic.css'
import './style.css'

const loadAnimation = () => import('./lib/motion').then((m) => m.default)
// Each signed-in user gets a separate cache, including pending generation results.
function Workspace({ children }: { children: React.ReactNode }) {
  const [client] = useState(createCache)
  return (
    <QueryClientProvider client={client}>
      <StudioProvider>{children}</StudioProvider>
    </QueryClientProvider>
  )
}
function StudioProvider({ children }: { children: React.ReactNode }) {
  const workspace = useStudioWorkspace()
  return <StudioContext.Provider value={workspace}>{children}</StudioContext.Provider>
}
function Private() {
  const { data, isPending, error } = auth.useSession()
  const l = useLocation()
  if (isPending) return <p className="wrap blockSpace">Checking session…</p>
  if (error)
    return (
      <div className="wrap blockSpace">
        <p>Unable to reach the backend.</p>
        <button onClick={() => location.reload()}>Retry</button>
      </div>
    )
  return data ? (
    <Outlet />
  ) : (
    <Navigate replace to={'/login?next=' + encodeURIComponent(l.pathname + l.search)} />
  )
}
function Brand() {
  return (
    <Link to="/" className="brand" aria-label="JDG home">
      <img src="/mark.svg" width="36" alt="" />
      JDG
    </Link>
  )
}
function App() {
  const [dark, toggle] = useState(document.documentElement.dataset.theme === 'dark')
  const menuButton = useRef<HTMLButtonElement>(null)
  const [open, menu] = useState(false)
  const { pathname, hash, key } = useLocation()
  const user = auth.useSession().data?.user
  const links = user
    ? {
        '/dashboard': 'Dashboard',
        '/studio': 'Design studio',
        '/gallery': 'Gallery',
        '/history': 'History',
        '/favourites': 'Favourites',
      }
    : {
        '/': 'Home',
        '/studio': 'Design studio',
        '/gallery': 'Gallery',
        '/#process': 'How it works',
      }
  useEffect(() => {
    menu(false)
    if (hash === '#process') document.getElementById('process')?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [key, hash])
  useEffect(() => {
    localStorage.setItem(
      'theme',
      (document.documentElement.dataset.theme = dark ? 'dark' : 'light'),
    )
  }, [dark])
  return (
    <>
      <header
        className={pathname === '/' ? 'overHero' : undefined}
        onKeyDown={(e) => {
          if (open && e.key === 'Escape') {
            menu(false)
            menuButton.current?.focus()
          }
        }}
      >
        <div className="wrap row">
          <GlassLens />
          <Brand />
          <nav id="site-navigation" aria-label="Main" className={open ? 'open' : ''}>
            {Object.entries(links).map(([url, title]) => (
              <NavLink
                key={url}
                onClick={() => menu(false)}
                className={() => (url === pathname + hash ? 'active' : '')}
                to={url}
              >
                {title}
              </NavLink>
            ))}
          </nav>
          <div className="account">
            <button aria-pressed={dark} aria-label="Dark mode" onClick={() => toggle(!dark)}>
              {dark ? <Sun /> : <Moon />}
            </button>
            {user ? (
              <Link className="flex gap-2 items-center" to="/profile">
                <UserRound />
                Profile
              </Link>
            ) : (
              <>
                <Link to="/login">Sign in</Link>
                <Button asChild>
                  <Link to="/signup">
                    Get started <ArrowUpRight />
                  </Link>
                </Button>
              </>
            )}
            <button
              className="mobile"
              ref={menuButton}
              aria-controls="site-navigation"
              aria-expanded={open}
              aria-label="Menu"
              onClick={() => menu(!open)}
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main>
        <Workspace key={user?.id}>
          <Suspense fallback={<p className="wrap blockSpace">Loading…</p>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/login" element={<Auth key="login" />} />
              <Route path="/signup" element={<Auth key="signup" signup />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/delete-account" element={<DeleteAccount />} />
              <Route element={<Private />}>
                <Route path="/dashboard" element={<Library dashboard key="dashboard" />} />
                <Route path="/studio" element={<Studio />} />
                <Route path="/history" element={<Library key="history" />} />
                <Route path="/favourites" element={<Library key="favourites" favorite />} />
                <Route path="/profile" element={<Profile />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </Workspace>
      </main>
      <footer>
        <div className="wrap row">
          <Brand />
          <span>Imagine it. Design it. Make it yours.</span>
          <div className="flex flex-wrap gap-5">
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/delete-account">Delete account</Link>
            <Link to="/studio">Design studio ↗</Link>
          </div>
        </div>
      </footer>
      <Toaster theme={dark ? 'dark' : 'light'} />
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <LazyMotion features={loadAnimation}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </LazyMotion>
  </MotionConfig>,
)
