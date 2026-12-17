/** MathJax is a large script, so it is fetched only when a state is first shown. */
type MathJaxApi = { startup: { promise: Promise<unknown> }; tex2svgPromise: (latex: string, options?: object) => Promise<Node> }

let loading: Promise<MathJaxApi | null> | null = null

function load(): Promise<MathJaxApi | null> {
  loading ??= Promise.resolve()
    .then(() => {
      // We only typeset formulas we hand it: no page scan, and no speech or explorer extras (they fetch more scripts).
      ;(globalThis as unknown as { MathJax: object }).MathJax = {
        startup: { typeset: false },
        options: {
          enableMenu: false, enableSpeech: false, enableBraille: false, enableExplorer: false, enableEnrichment: false,
          menuOptions: { settings: { enrich: false, speech: false, braille: false, collapsible: false, assistiveMml: false } },
        },
        svg: { fontCache: 'none' },
      }
      return import('mathjax/tex-svg.js')
    })
    .then(async () => {
      const api = (globalThis as unknown as { MathJax?: MathJaxApi }).MathJax
      if (!api) return null
      await api.startup.promise
      return api
    })
    .catch(() => {
      loading = null // try again next time, in case the network comes back
      return null
    })
  return loading
}

/** The formula as an SVG node (inline when `display` is false), or null when MathJax cannot be loaded (the caller then shows plain text). */
export async function typeset(latex: string, display = true): Promise<Node | null> {
  const api = await load()
  if (!api) return null
  try {
    return await api.tex2svgPromise(latex, { display })
  } catch {
    return null
  }
}
