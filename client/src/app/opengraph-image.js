import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "FixMyArea — Report local issues. Track community fixes.";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          color: "#f8fafc",
          background:
            "radial-gradient(circle at 88% 12%, rgba(14,165,233,.34), transparent 34%), radial-gradient(circle at 8% 92%, rgba(249,115,22,.30), transparent 38%), linear-gradient(135deg, #07111f 0%, #101b2d 55%, #172033 100%)",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 18,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(145deg, #fb923c, #ea580c)",
              boxShadow: "0 12px 30px rgba(234,88,12,.28)",
              fontSize: 34,
              fontWeight: 800,
            }}
          >
            F
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.5px" }}>
              FixMyArea
            </span>
            <span style={{ marginTop: 4, color: "#a9b8cc", fontSize: 17 }}>
              Community issue reporting platform
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 920 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "#fdba74",
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "2px",
              textTransform: "uppercase",
            }}
          >
            <div style={{ width: 8, height: 8, borderRadius: 99, background: "#fb923c" }} />
            Your community. Your voice.
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginTop: 20,
              fontSize: 66,
              lineHeight: 1.08,
              letterSpacing: "-2.5px",
              fontWeight: 800,
            }}
          >
            <span>Your street.</span>
            <span style={{ color: "#fb923c" }}>Your fix.</span>
          </div>
          <p
            style={{
              marginTop: 24,
              color: "#c5d0df",
              fontSize: 25,
              lineHeight: 1.4,
              maxWidth: 850,
            }}
          >
            Report potholes, broken streetlights, garbage and water issues.
            Track progress and help improve your neighbourhood.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(203,213,225,.22)",
            paddingTop: 22,
            color: "#a9b8cc",
            fontSize: 17,
          }}
        >
          <span>Report local issues. Follow every fix.</span>
          <span style={{ color: "#fdba74", fontWeight: 700 }}>fixmyarea-pk.vercel.app</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
