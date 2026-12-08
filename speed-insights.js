// Only the production host serves the Vercel collector. GitHub Pages and local previews share this HTML.
if (window.location.hostname === "chinamap.bbing.xyz") {
  // Queue any Speed Insights calls until Vercel's script takes over.
  window.si ||= (...args) => {
    window.siq ||= [];
    window.siq.push(args);
  };

  const script = document.createElement("script");
  script.src = "/_vercel/speed-insights/script.js";
  document.head.appendChild(script);
}
