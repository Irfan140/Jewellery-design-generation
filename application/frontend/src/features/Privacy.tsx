import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { Button } from '../components/ui'

const email = 'irfanmehmud140@gmail.com'
const subject = 'Delete my JDG account'
const body =
  'Please delete my JDG account and associated data. I am writing from the email address linked to my account.'
const requestUrl = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

export function Privacy() {
  return (
    <article className="wrap blockSpace policy">
      <title>Privacy policy | JDG</title>
      <div className="label">JDG · Updated 20 December 2026</div>
      <h1>Privacy policy</h1>
      <p>
        Irfan Mehmud operates JDG (Jewellery Design Generation). This policy covers our mobile app
        and website. For privacy questions or help with your data, email{' '}
        <a href={`mailto:${email}`}>{email}</a>.
      </p>
      <h2>What we collect and why</h2>
      <p>
        <strong>Account and sign-in.</strong> We use your name, email address and account ID to
        identify you and keep your designs private. For password sign-in we store a password hash.
        Google sign-in may provide your profile photo, Google account identifier and authentication
        tokens.
      </p>
      <p>
        <strong>Designs.</strong> We process your prompts, generation settings and seeds to create
        images. We save these with the images, previews, favourites and timestamps so you can
        revisit your work. We count generation attempts to enforce usage limits. Avoid putting
        personal information in prompts.
      </p>
      <p>
        <strong>Sessions and diagnostics.</strong> Session records may include your IP address,
        browser or device information and sign-in times. We use request logs, timing data and error
        reports to troubleshoot problems and prevent misuse. We use browser cookies or secure mobile
        storage for sign-in and local storage for preferences such as theme.
      </p>
      <h2>Who processes your data</h2>
      <p>
        Vercel serves the website. AWS Lightsail hosts our API, Neon stores account and design
        records, and Cloudflare R2 stores private images. Modal processes prompts and settings for
        live generation. Google handles optional Google sign-in. Expo delivers app updates and
        processes device, app version and startup performance information.
      </p>
      <p>
        We use HTTPS in transit and check account access before serving private designs. Anyone with
        a temporary signed image link can view that image until the link expires. Copies you
        download or share are under your control.
      </p>
      <h2>Retention and your choices</h2>
      <p>
        We keep your profile while your account exists. Designs remain in History until you delete
        them or your account. Deleting a design removes its record and queues its image and preview
        for removal. Failed removals are retried.
      </p>
      <p>
        You can <Link to="/delete-account">request account deletion</Link> without installing the
        app. Backups and operational logs may retain limited data until they rotate. We may retain
        records needed to resolve a support request or meet legal obligations. Contact us to request
        access or corrections.
      </p>
    </article>
  )
}

export function DeleteAccount() {
  return (
    <article className="wrap blockSpace policy">
      <title>Delete your account | JDG</title>
      <div className="label">JDG · Jewellery Design Generation</div>
      <h1>Delete your account</h1>
      <p>
        Request permanent deletion of your JDG account and its data by email. You can do this
        without signing in or reinstalling the app.
      </p>
      <section className="requestBox">
        <h2>Send a deletion request</h2>
        <ol>
          <li>Download any designs you want to keep.</li>
          <li>
            Use the email address you registered with, including your Google address if you used
            Google sign-in.
          </li>
          <li>
            Send the email to <a href={`mailto:${email}`}>{email}</a> with the subject{' '}
            <strong>{subject}</strong>. Never include passwords or verification codes.
          </li>
        </ol>
        <Button asChild>
          <a href={requestUrl}>
            <Mail />
            Email deletion request
          </a>
        </Button>
        <p>
          This opens a draft. Send it to submit your request. If you no longer have access to your
          registered email, contact us for help verifying ownership.
        </p>
      </section>
      <h2>What happens next</h2>
      <p>
        We verify ownership before deleting your JDG profile, sign-in records, sessions, personal
        usage counters, prompts, settings, history and favourites. We queue your images and previews
        for removal from private storage. This action is permanent.
      </p>
      <h2>What remains</h2>
      <p>
        Your Google account and copies you downloaded or shared are unaffected. Aggregate daily
        usage totals remain. Limited records may persist in rotating backups or logs, in support
        correspondence or where required by law.
      </p>
      <p>
        To remove just one design, open <Link to="/history">History</Link> and delete the design.
        For more information, read the <Link to="/privacy">privacy policy</Link>.
      </p>
    </article>
  )
}
