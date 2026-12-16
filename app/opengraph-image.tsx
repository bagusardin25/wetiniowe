import { ImageResponse } from "next/og";

export const alt = "WetinIOwe: your inflow no be your income. A 2026 Nigerian tax check from your bank statement.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#16130f";
const PAPER = "#f6f1e7";
const RECEIPT = "#fffdf8";

const LINES: [string, string, string][] = [
  ["PAYONEER PAYOUT", "INCOME", "#0e6b3f"],
  ["TRF FROM MUMMY UPKEEP", "NOT INCOME", "#b3261e"],
  ["TRF FROM MY KUDA", "NOT INCOME", "#b3261e"],
  ["GIFT FROM A BRAND", "ASK ME", "#8a4b00"],
];

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, padding: 64, gap: 48, color: INK }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 34, fontWeight: 800 }}>WetinIOwe</div>
            <div style={{ display: "flex", flexWrap: "wrap", fontSize: 84, fontWeight: 800, lineHeight: 1, marginTop: 36, letterSpacing: -3 }}>
              <span>Your inflow no be your&nbsp;</span>
              <span style={{ background: "#f2c94c", padding: "0 10px" }}>income.</span>
            </div>
          </div>
          <div style={{ fontSize: 30, color: "#4a443b" }}>Your 2026 Nigerian tax, from your own bank statement.</div>
        </div>
        <div
          style={{
            width: 400,
            display: "flex",
            flexDirection: "column",
            background: RECEIPT,
            padding: "40px 32px",
            borderRadius: 8,
            boxShadow: "0 12px 30px rgba(22,19,15,0.15)",
            fontSize: 22,
          }}
        >
          <div style={{ fontSize: 18, letterSpacing: 3, color: "#655d51" }}>CREDITS · 2026</div>
          <div style={{ borderTop: "3px dashed #d8cdb9", margin: "16px 0" }} />
          {LINES.map(([n, s, c]) => (
            <div key={n} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
              <span style={{ fontSize: 19, maxWidth: 190 }}>{n}</span>
              <span
                style={{
                  color: c,
                  border: `3px solid ${c}`,
                  borderRadius: 6,
                  padding: "2px 10px",
                  fontSize: 17,
                  fontWeight: 800,
                  transform: "rotate(-4deg)",
                }}
              >
                {s}
              </span>
            </div>
          ))}
          <div style={{ borderTop: "3px dashed #d8cdb9", margin: "8px 0 16px" }} />
          <div style={{ fontSize: 18, color: "#655d51" }}>FILE BY 31 MARCH 2027</div>
        </div>
      </div>
    ),
    { ...size },
  );
}
