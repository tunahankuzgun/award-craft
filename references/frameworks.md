# Frameworks and Routers

The recipes are vanilla ES modules. Most `init` functions return a cleanup function. Some return an object or a promise that leads to one: `initSmoothScroll` returns `{ lenis, destroy }`, `lockScroll` returns a release function, and `initGLImages` is async. Check each recipe's header. That shape ports to any component framework. This file covers the porting rules, client-side routing, and keeping the dev setup intact. React and Next.js App Router are the worked case. Other frameworks follow the same lifecycle rule.

## The lifecycle rule

- **Call `init` when the component mounts, and call its cleanup when it unmounts.** Never call `init` at module load in a component file.
- **Setup must be idempotent.** Running setup, cleanup, then setup again must leave exactly one listener, one loop, and one set of triggers. Cleanup cancels `requestAnimationFrame`, removes every listener, disconnects observers, and reverts GSAP work.
- **Pass elements, not selectors.** Use the framework's ref to hand the recipe its element. A selector can match an element from the page that is leaving, or one inside another component.
- **One instance for site-wide systems.** Smooth scroll, a persistent canvas, and the motion preference are module-level singletons. A component may start one once and read it later, but it never creates a second. `recipes/lenis-gsap.js` already keeps a single Lenis instance.
- **Browser-only code runs on the client.** Anything that reads `window`, `document`, or `matchMedia` runs inside the mount effect, never during server rendering.

## React

- Run recipes in `useEffect`, or `useLayoutEffect` when a start state must be set before paint, and return the cleanup.
- React Strict Mode mounts, unmounts, and remounts effects in development. A recipe that leaks shows up here as doubled listeners or two canvases. Fix the cleanup. Do not turn Strict Mode off.
- Wrap GSAP work in `gsap.context()` and call `ctx.revert()` in the cleanup, or use `useGSAP` from `@gsap/react`, which does this for you. Scope selectors to the component's ref.

```js
useEffect(() => {
  const cleanup = initPressGestures(areaRef.current, { onHoldStart, onHoldEnd });
  return cleanup;
}, []);
```

Recipes that take an element, such as `initPressGestures`, `initMarquee`, and `initHorizontalPin`, can be passed a ref directly. Recipes that query the whole document from a selector, such as `initLineReveals`, `initMagnetic`, and `initGLImages`, need adapting first: change them to accept an element or a list of elements, so they only touch the component's own markup.

### React Three Fiber

R3F's defaults suit a demo, not a page with a concept. Check each one. The current docs describe them; check again after a major version.

- **Tone mapping is on.** `<Canvas>` sets ACES Filmic, which shifts brand colors away from the CSS tokens. Choose on purpose (`references/3d-look.md`, "Color pipeline"). `flat` turns tone mapping off.
- **The default camera is a demo camera.** It has a 75° vertical field of view. Set the lens from the concept.
- **`shadows` asks for a removed shadow type.** `shadows={true}` requests `PCFSoftShadowMap`, which current three.js has removed. It logs a warning and falls back to `PCFShadowMap`. So does `shadows="soft"`. Pass `shadows="percentage"` (PCF, softened by the light's `shadow.radius`) or `"variance"`, or fake the shadow.
- **Pixel ratio.** The default `dpr` is `[1, 2]`, which already caps it. Lower it from measured frame time. drei's `PerformanceMonitor` reports a falling or rising frame rate. Change `dpr` in steps, with a gap between the down and up thresholds, so quality doesn't flip back and forth.
- **Render on demand.** With `frameloop="demand"`, R3F renders when React props change. Code that mutates the camera or objects directly must call `invalidate()`. A scene that animates in `useFrame` never rests: end the animation, then stop requesting frames.
- **Never store scroll or pointer values in React state.** A state update per frame re-renders the tree. Keep them in a ref, read them in `useFrame`, and call `invalidate()`.
- **Canvas behind the page.** When DOM content sits on top of a fixed canvas, the canvas gets no pointer events. Set `eventSource` to an element that holds both, such as the root, and `eventPrefix="client"`, so pointer positions are read from the viewport.
- **Fallbacks.** The `fallback` prop renders DOM content when WebGL is missing. Make it the same content as the scene, as for any 3D (`references/3d.md`). An error boundary catches thrown errors only. A lost context is an event: listen for `webglcontextlost` on the canvas and show the fallback.
- **Cleanup.** R3F disposes what it creates in JSX. It does not dispose objects you create yourself and pass in with `primitive` or `args`. Dispose those in the effect cleanup.

## Client-side routing

A router that swaps pages without a full load takes over three things the browser normally handles: the scroll position, setup per page, and which elements survive a page change.

### Scroll on navigation

- **Push navigation without a hash:** scroll to the top at once. With smooth scroll active, the new page can open at the old position. Call the smooth-scroll library's immediate scroll to the top as well as `window.scrollTo(0, 0)`. `resetScroll()` in `recipes/lenis-gsap.js` does both.
- **Back and forward:** leave them to the browser, which restores the saved position. Set a flag in a `popstate` listener and skip the reset while it is set.
- **Hash links:** scroll to the target, not the top.
- **Modals and menus:** stop the smooth-scroll instance while they are open and start it again on close. See `recipes/scroll-lock.js`.
- Refresh scroll-linked triggers after the new page has painted, so their positions match the new layout. With GSAP, call `ScrollTrigger.refresh()` on the next frame.
- Check every route pair with `scripts/route-check.mjs`. It reports the scroll position after each navigation and after going back.
- A refresh opens at the top, not at the old position. See the refresh rule under Repeat visits in `references/loaders.md`.

### Per-page setup

- Reveals, triggers, and page-specific listeners belong to the page. Start them when the page mounts and clean them up when it leaves. A reveal that ran on the first page loaded will not run on the next one unless that page starts it.
- Site-wide systems (smooth scroll, the persistent canvas, the motion preference) start once in the root layout and stay.

### Persistent elements across routes

- A canvas, player, or concept object that should survive navigation lives in the root layout, outside the part of the tree that changes per page.
- Pages tell it what to do through a small registry. A page mounts an anchor element and registers it with a mode ("form the mark here", "stay quiet"), and unregisters on unmount. The persistent element reads the current anchor's position on resize and scroll, or each frame while it animates.
- With no anchor registered, the element falls back to its quiet state. It never disappears and comes back between pages.

## Next.js App Router

- The current docs make components server components by default. Put recipes in a small client component (`"use client"`), so the rest of the page can still render on the server.
- `<Link>` scrolls to the new page when its top is not visible. `scroll={false}` turns that off. With a smooth-scroll library active, a navigation can still keep the old position, so apply the push-navigation reset above.
- Load licensed font files with `next/font/local` from a folder outside `public/`, which the current docs describe as served as static files at their own URL.
- Put site-wide systems and persistent elements in the root layout, which stays mounted across navigations in the current docs. Check the current Next.js docs if this changes.

### Static export

- `output: "export"` writes a static site. `distDir` changes where it is written. The default is `out`.
- `next start` does not serve a static export. Preview the export folder with a static file server.
- `app/opengraph-image.tsx` exports to a file named `opengraph-image`, with no extension. Check that the host serves it as `image/png`. Hosts differ in how they type files without an extension.
- Pin the Node version the build needs (`.nvmrc`, and `engines` in `package.json`). Hosts often default to an older Node.
- Ship host config from `public/`, so it lands in the build output. A `_headers` file, which hosts such as Cloudflare Pages or Netlify read, sets long caching for hashed assets.
- `og:image`, `twitter:image`, `og:url`, and the canonical link need the absolute production URL. Set them when the domain is known, and list them in the handover until then.

## Astro, Vue, and Svelte

- **Astro with `<ClientRouter />`:** re-run page scripts on `astro:page-load`, and keep persistent elements with `transition:persist`. See `references/transitions.md`.
- **Vue:** start recipes in `onMounted` and call the cleanup in `onUnmounted`. Use template refs for elements.
- **Svelte:** start recipes in `onMount` and return the cleanup from it. Use `bind:this` for elements. An action (`use:`) fits too, with its `destroy` calling the cleanup.
- The scroll and persistence rules above apply to any client-side router.

## Dev-server hygiene

- Never run a production build into the output folder that a running dev server uses. The dev server breaks with missing-file errors, and the owner's preview goes down.
- To run a second server or a build next to the owner's dev server, give it its own output folder. The framework may rewrite config files when you do. Next.js adds a custom `distDir` to `tsconfig.json` `include`. Revert those changes afterwards.
- Ask before stopping or restarting a server you did not start.
- Each agent or parallel task uses its own port. Never reuse a port someone else is serving on.
- Stop every server you start when your task ends. If the owner stops a server, it stays stopped: do not restart it.
- To test on a phone on the same network, start the dev server with `--host`. On Windows, a network marked Public blocks inbound connections. Allow Node in the firewall, or mark the network Private.

## Checks

- Each component that uses a recipe calls its cleanup on unmount. Strict Mode in development shows no doubled listeners, loops, or canvases.
- With R3F, tone mapping, the camera lens, and the shadow type are set on purpose, not left at their defaults. Scroll and pointer values live in refs, not state.
- Every push navigation opens at the top. Back and forward restore the previous position.
- Reveals run on every page, not only the first one loaded.
- Persistent elements stay mounted across routes and never flash out and back.
- The owner's dev server still runs after your builds.
