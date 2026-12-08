/** «أ · احترافي غامق» (276): the studio rails draw clean line icons instead of emoji, one shared set for every video studio.
 *  Keyed by the emoji each rail already names; an emoji with no drawing here is shown as it is. */
const P: Record<string, string> = {
  text: "M4 7V4h16v3M9 20h6M12 4v16",
  plus: "M12 5v14M5 12h14",
  palette: "M12 22a10 10 0 1 1 10-10c0 2-1.5 3-3.5 3H16a2 2 0 0 0-1.5 3.3A2 2 0 0 1 12 22zM7.5 11.5h.01M10.5 7.5h.01M15.5 8.5h.01",
  music: "M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  sliders: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  star: "M12 3l1.9 5.8L20 10l-5 3.6L16.5 20 12 16.5 7.5 20 9 13.6 4 10l6.1-1.2z",
  tag: "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01",
  hand: "M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-3a2 2 0 0 0-4 0",
  pen: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  chat: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  speaker: "M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14",
  image: "M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15.5 9.5h.01",
  film: "M4 4h16v16H4zM4 9h16M4 15h16M9 4v5M15 4v5M9 15v5M15 15v5",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  scene: "M3 5h18v14H3zM3 15l4-4 3 3 5-5 6 6",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};
const OF: Record<string, keyof typeof P> = {
  "✍️": "text", "✏️": "pen", "➕": "plus", "🎨": "palette", "🎵": "music", "🎚️": "sliders", "✨": "star", "🪄": "star",
  "🏷️": "tag", "🖐️": "hand", "💬": "chat", "🔊": "speaker", "🖼️": "image", "🎬": "film", "📖": "book", "🌄": "scene",
};
export function StudioIcon({ e }: { e: string }) {
  const k = OF[e];
  if (!k) return <span className="text-[18px]" aria-hidden>{e}</span>;
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[k]} />
    </svg>
  );
}
