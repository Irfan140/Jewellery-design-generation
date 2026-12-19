# JDG — Jewellery Design Generation

Run the [backend](../backend/README.md) on localhost port 4100 with PostgreSQL online. For local testing use mock inference on port 8000 and set the backend's INFERENCE_MODE and INFERENCE_URL accordingly. A live backend spends Modal credits when generating designs.

From this folder run

```sh
bun install --frozen-lockfile
bun run dev
```

Open http://localhost:5173. Use localhost consistently across the browser and both auth origins. Set VITE_API_URL only when overriding the default backend origin. Never place inference keys, Google secrets or database credentials in Vite variables.

The public home and gallery lead into a protected studio. Sample links carry the evaluation prompt and seed through authentication. The studio sends one request per generation. Each optional style, metal or stone choice is appended to the prompt. The backend owns image storage and access control. In History choose Compare designs and select two entries, including across pages. Profile provides sign-out.

The carousel uses generated campaign artwork. The gallery uses 12 sample PNGs from the project's original 1,200-step evaluation at strength 0.8. Prompt and seed metadata are in ../shared/gallery.json. Generated images are concepts and do not guarantee manufacturing feasibility.

Run `bun run lint` and `bun run build` for checks. Serve dist with a fallback to index.html for client routes. For production use HTTPS, same-site web and API origins, matching backend FRONTEND_ORIGIN and BETTER_AUTH_URL, and the corresponding Google callback URL.

Vite reads the local `.env.development` for `bun run dev` and `.env.production` for `bun run build`. Set `VITE_API_URL` to the HTTPS API origin for a split deployment. An empty production value uses the browser origin, which requires a same-origin API proxy.
