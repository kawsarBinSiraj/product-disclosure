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
  viewer/             ProductViewer (canvas), Watermelon, Hotspot, ViewerToolbar (dock),
                      StatusRail, RotateHint, Loader
  bottom/             HarvestInfo, OriginInfo (map modal), ProductionType, Tile
  ui/                 Dialog, RollText, CountUp, format helpers
data/product.ts       All page content
types/product.ts      Data types
public/               Avatars, farm image, no-WebGL fallback image
```

## Changing content

All content lives in `data/product.ts`: the producer, product, inspectors, harvest time, origin, production type and hotspots.

- **Harvest date:** `harvestedAt` sets the date and time. For the demo, `harvestedDaysAgo: 1` makes the shown date roll to yesterday (Bangladesh time), keeping the time of day from `harvestedAt`, so it always reads "1 day ago · fresh". Remove `harvestedDaysAgo` to show `harvestedAt` as is.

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
- **Stage size:** mobile is 4:5, tablet 5:4, and md+ is 4:3 clamped between 520px and 85vh. The section keeps `w-full` so the height cap never shrinks its width.
- **Framing:** the canvas fills the whole stage (so the contact shadow is never cut off), and `ViewLift` shifts the render up by half the dock strip with `camera.setViewOffset`, so the melon sits centred above the controls. Hotspot projection uses the same matrix, so pins stay aligned. The default camera distance is `DEFAULT_CAMERA` in `ProductViewer.tsx`.
- **Controls dock:** reset, auto-rotate, fullscreen and Slice float at the bottom centre. A highlight pill follows the mouse, icon buttons have tooltips, and icons morph on state change. Tooltips only follow mouse hover and keyboard focus, never touch.
- **Rails and hints:** on md+, `StatusRail` shows the mode ("Interactive 3D" / "Inside view") vertically on the right, in a fixed-length slot so swapping the text never shifts it. `RotateHint` ("360° · drag to rotate") sits under the melon and fades after the first drag.
- **Cursor:** the canvas shows a grab cursor, and a grabbing cursor while dragging.

## UI details

- **Title hover:** the producer and origin titles roll letter by letter on hover (`components/ui/RollText.tsx`). It takes a plain `text` string and needs a `group` ancestor.
- **Dividers:** the vertical dividers in the top and bottom bars fade out at both ends (`.divide-x-fade` in `globals.css`).
- **Dialogs:** `Dialog` locks page scroll and pads the body by the scrollbar's width so the page doesn't jump. The lock is released only after the exit animation finishes; releasing it earlier nudges the closing panel sideways.

## Gotchas

- Next 16 has `cacheComponents` turned on. Don't call `Date.now()` during render, because it breaks prerendering. `HarvestInfo` reads the current time through `useSyncExternalStore` instead, so the rolling harvest date only appears in the browser (an invisible placeholder holds its space until then).
- Dates are formatted in the `Asia/Dhaka` time zone (`components/ui/format.ts`).
