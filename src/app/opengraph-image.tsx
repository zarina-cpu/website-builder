import { ImageResponse } from "next/og";

// Картинка для превью ссылки в соцсетях и мессенджерах (og:image), 1200×630.
// Встроенный шрифт ImageResponse не содержит кириллицы, поэтому текст — латиницей;
// название и слоган одинаковы для всех языков.
export const alt = "AI Website Builder";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 90,
        background: "linear-gradient(135deg, #60246a 0%, #8a3d9c 55%, #c07ad2 100%)",
        color: "#ecebe7",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ width: 28, height: 28, borderRadius: 14, background: "#a5b367" }} />
        <div style={{ width: 28, height: 28, borderRadius: 14, background: "#58b4e3" }} />
        <div style={{ width: 28, height: 28, borderRadius: 14, background: "#ecebe7" }} />
      </div>
      <div style={{ marginTop: 40, fontSize: 104, fontWeight: 700, lineHeight: 1.05 }}>
        AI Website Builder
      </div>
      <div style={{ marginTop: 32, fontSize: 44, opacity: 0.92 }}>
        Describe your business. Get a ready website.
      </div>
    </div>,
    { ...size },
  );
}
