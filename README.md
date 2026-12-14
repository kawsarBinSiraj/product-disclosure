# Shobuj Passport — Product Transparency Page

A single-page product "passport" for a watermelon from Rangabali, coastal Bangladesh. It shows the producer, the QC inspectors, a 3D viewer you can slice open, and the harvest, origin and production details.

**Stack:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, React Three Fiber and drei, framer-motion, and lucide-react.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
```

| Command         | What it does                      |
| --------------- | --------------------------------- |
| `npm run dev`   | Starts the dev server             |
| `npm run build` | Builds for production             |
| `npm start`     | Serves the production build       |
| `npm run lint`  | Runs ESLint                       |

## Structure

```
app/
  layout.tsx          Fonts (Bricolage Grotesque for headings, Archivo for body) and metadata
  page.tsx            Page shell: intro, card, footer
  globals.css         Theme tokens (paper, line, forest, melon)
components/
  ProductCard.tsx     The card: top bar, 3D stage, bottom bar
  top/                ProducerBadge (drawer), ProductTitle, QCInspectors (popover)
  viewer/             ProductViewer (canvas), Watermelon, Hotspot, ViewerToolbar, Loader
  bottom/             HarvestInfo, OriginInfo (map modal), ProductionType, Tile
  ui/                 Dialog, CountUp, format helpers
data/product.ts       All page content
types/product.ts      Data types
public/               Avatars, farm image, no-WebGL fallback image
```

## Changing content

All content lives in `data/product.ts`: the producer, product, inspectors, harvest time, origin, production type and hotspots.

- **Hotspots:** set `position` to a point on the melon's surface, as `[x, y, z]`. The radius is about 1.
- **Production type:** `kind` can be `"Organic"`, `"Conventional"` or `"Hydroponic"`. Each one has its own colour.
- **Your own 3D model:** set `modelUrl` to a GLB file, for example one in `public/`. It is loaded through `useGLTF`, and the Slice button is hidden because slicing only works on the built-in watermelon.

## 3D viewer notes

- The viewer loads only in the browser, through `next/dynamic` with `ssr: false`.
- The watermelon is generated in code: textures are drawn on a canvas, and the seeds are drawn as a single instanced mesh.
- **Rendering on demand:** the canvas renders only when something changes, or while auto-rotate is on.
- **Auto-rotate:** it pauses when you drag and resumes 3 seconds later. With reduced motion turned on, it starts off.
- **Hotspots:** these are page elements, not drei `<Html>`. That component left the first hotspot empty under React 19. Each frame, the 3D point is converted to a screen position, and labels on the far side of the fruit are hidden.
- **Lighting:** the `studio` environment preset loads from a CDN. If that fails, a local studio lighting setup is used instead.
- **No WebGL:** the page shows `public/watermelon-fallback.svg` in place of the viewer.

## Gotchas

- Next 16 has `cacheComponents` turned on. Don't call `Date.now()` during render, because it breaks prerendering. `HarvestInfo` reads the current time through `useSyncExternalStore` instead.
- Dates are formatted in the `Asia/Dhaka` time zone (`components/ui/format.ts`).
