import { useState } from "react";

const mintAccent = "#4edea3";
const primaryColor = "#000000";
const surfaceColor = "#f7f9fb";
const onSurfaceVariant = "#45464d";
const surfaceContainerHigh = "#e6e8ea";
const slateBorder = "#e2e8f0";

function CircularProgress({ value = 98 }) {
  const radius = 15.9155;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  return (
    <div className="relative w-20 h-20 flex items-center justify-center">
      <svg className="w-full h-full" style={{ transform: "rotate(-90deg)" }} viewBox="0 0 36 36">
        <path
          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          fill="none"
          stroke={surfaceContainerHigh}
          strokeWidth="3"
        />
        <path
          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          fill="none"
          stroke={mintAccent}
          strokeWidth="3"
          strokeDasharray={`${value}, 100`}
        />
      </svg>
      <span
        className="absolute font-bold"
        style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 14, color: primaryColor }}
      >
        {value}
      </span>
    </div>
  );
}

const barHeights = [40, 50, 30, 70, 60, 100];

function MiniBarChart() {
  return (
    <div className="flex items-end gap-1 h-12 w-full mt-4 opacity-80">
      {barHeights.map((h, i) => (
        <div
          key={i}
          style={{
            width: `${100 / barHeights.length}%`,
            height: `${h}%`,
            backgroundColor: mintAccent,
            borderRadius: "2px 2px 0 0",
          }}
        />
      ))}
    </div>
  );
}

function Label({ children, style }) {
  return (
    <span
      style={{
        fontFamily: "JetBrains Mono, monospace",
        fontSize: 12,
        letterSpacing: "0.05em",
        fontWeight: 500,
        lineHeight: "16px",
        color: onSurfaceVariant,
        textTransform: "uppercase",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

function BentoCard({ children, style, className = "" }) {
  return (
    <div
      className={className}
      style={{
        background: "white",
        border: `1px solid ${slateBoard}`,
        borderRadius: 8,
        padding: 16,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// Fix typo
const slateBoard = slateBoard2();
function slateBoard2() { return slateBorder; }

const navItems = [
  { icon: "dashboard", label: "Home", active: true },
  { icon: "shopping_bag", label: "Orders" },
  { icon: "inventory_2", label: "Inventory" },
  { icon: "insights", label: "Analytics" },
  { icon: "person", label: "Profile" },
];

const sideNavItems = [
  { icon: "analytics", label: "Sales Dashboard", active: true },
  { icon: "pending_actions", label: "Order Queue" },
  { icon: "list_alt", label: "Stock Manager" },
  { icon: "payments", label: "Financials" },
  { icon: "settings", label: "Store Settings" },
];

export default function ShopkeeperDashboard() {
  const [activeNav, setActiveNav] = useState("Home");

  return (
    <div
      style={{
        fontFamily: "Inter, sans-serif",
        background: "#F8FAFC",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Google Fonts */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@500&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=swap');
        .material-symbols-outlined { font-family: 'Material Symbols Outlined'; font-style: normal; font-size: 24px; line-height: 1; letter-spacing: normal; text-transform: none; display: inline-block; white-space: nowrap; word-wrap: normal; direction: ltr; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { -webkit-font-smoothing: antialiased; }
      `}</style>

      {/* Header */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 50,
          background: surfaceColor,
          borderBottom: `1px solid ${slateBoard}`,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "4px 16px",
        }}
      >
        <button style={{ background: "none", border: "none", cursor: "pointer", padding: 8, borderRadius: "50%" }}>
          <span className="material-symbols-outlined" style={{ color: primaryColor }}>menu</span>
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button style={{ background: "none", border: "none", cursor: "pointer", padding: 8, borderRadius: "50%" }}>
            <span className="material-symbols-outlined" style={{ color: primaryColor, fontVariationSettings: "'FILL' 1" }}>storefront</span>
          </button>
          <h1
            style={{
              fontFamily: "Hanken Grotesk, sans-serif",
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: primaryColor,
            }}
          >
            ShopKeeper
          </h1>
        </div>
        <button style={{ background: "none", border: "none", cursor: "pointer", padding: 8, borderRadius: "50%" }}>
          <span className="material-symbols-outlined" style={{ color: primaryColor }}>notifications</span>
        </button>
      </header>

      {/* Layout wrapper */}
      <div style={{ display: "flex", flex: 1 }}>
        {/* Side Nav (hidden on mobile via media query workaround) */}
        <aside
          id="side-nav"
          style={{
            display: "none",
            flexDirection: "column",
            width: 256,
            background: surfaceColor,
            borderRight: `1px solid ${slateBoard}`,
            padding: 24,
            position: "fixed",
            left: 0,
            top: 60,
            height: "calc(100vh - 60px)",
          }}
        >
          <nav style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
            {sideNavItems.map((item) => (
              <a
                key={item.label}
                href="#"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px",
                  borderRadius: 8,
                  background: item.active ? "#131b2e" : "transparent",
                  color: item.active ? "#7c839b" : onSurfaceVariant,
                  textDecoration: "none",
                  fontFamily: "Inter, sans-serif",
                  fontSize: 16,
                  fontWeight: item.active ? 700 : 500,
                  transition: "background 0.15s",
                }}
              >
                <span className="material-symbols-outlined" style={{ fontVariationSettings: item.active ? "'FILL' 1" : "normal" }}>
                  {item.icon}
                </span>
                {item.label}
              </a>
            ))}
          </nav>
        </aside>

        {/* Main */}
        <main
          style={{
            flex: 1,
            padding: "24px 16px 96px",
            maxWidth: 896,
            margin: "0 auto",
            width: "100%",
          }}
        >
          {/* Welcome */}
          <div style={{ marginBottom: 24 }}>
            <p style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: onSurfaceVariant }}>
              Hello, Merchant Name
            </p>
            <h2
              style={{
                fontFamily: "Hanken Grotesk, sans-serif",
                fontSize: 24,
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: primaryColor,
              }}
            >
              Welcome back
            </h2>
          </div>

          {/* Bento Grid */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 12,
            }}
          >
            {/* Daily Revenue — spans full width */}
            <div
              style={{
                background: "white",
                border: `1px solid ${slateBoard}`,
                borderRadius: 8,
                padding: 16,
                gridColumn: "1 / -1",
                minHeight: 160,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <Label>Daily Revenue</Label>
                <span
                  style={{
                    background: `${mintAccent}33`,
                    color: "#009668",
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: 12,
                    letterSpacing: "0.05em",
                    fontWeight: 500,
                    padding: "4px 8px",
                    borderRadius: 4,
                  }}
                >
                  +12% vs yesterday
                </span>
              </div>
              <div>
                <div
                  style={{
                    fontFamily: "Hanken Grotesk, sans-serif",
                    fontSize: 24,
                    fontWeight: 700,
                    letterSpacing: "-0.02em",
                    color: primaryColor,
                  }}
                >
                  ₹1,240.00
                </div>
                <MiniBarChart />
              </div>
            </div>

            {/* Store Health */}
            <div
              style={{
                background: "white",
                border: `1px solid ${slateBoard}`,
                borderRadius: 8,
                padding: 16,
                minHeight: 160,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
              }}
            >
              <Label style={{ marginBottom: 8 }}>Store Health</Label>
              <CircularProgress value={98} />
              <span style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: mintAccent, marginTop: 8 }}>
                Excellent
              </span>
            </div>

            {/* Today's Profit */}
            <div
              style={{
                background: "white",
                border: `1px solid ${slateBoard}`,
                borderRadius: 8,
                padding: 16,
                minHeight: 160,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <Label>Today's Profit</Label>
              <div>
                <div
                  style={{
                    fontFamily: "Hanken Grotesk, sans-serif",
                    fontSize: 20,
                    fontWeight: 700,
                    color: primaryColor,
                    lineHeight: "28px",
                  }}
                >
                  ₹842.00
                </div>
                <div style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: mintAccent, marginTop: 4 }}>
                  68% Margin
                </div>
              </div>
            </div>

            {/* Store Visitors — spans full width */}
            <div
              style={{
                background: "white",
                border: `1px solid ${slateBoard}`,
                borderRadius: 8,
                padding: 16,
                gridColumn: "1 / -1",
                minHeight: 140,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <Label>Store Visitors</Label>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 32, marginTop: 16 }}>
                {/* Online */}
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontFamily: "Inter, sans-serif", fontSize: 14 }}>Online</span>
                    <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 14, fontWeight: 500 }}>428</span>
                  </div>
                  <div style={{ width: "100%", background: surfaceContainerHigh, height: 8, borderRadius: 9999, overflow: "hidden" }}>
                    <div style={{ width: "75%", background: primaryColor, height: "100%", borderRadius: 9999 }} />
                  </div>
                </div>
                {/* Offline */}
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                    <span style={{ fontFamily: "Inter, sans-serif", fontSize: 14 }}>Offline</span>
                    <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 14, fontWeight: 500 }}>142</span>
                  </div>
                  <div style={{ width: "100%", background: surfaceContainerHigh, height: 8, borderRadius: 9999, overflow: "hidden" }}>
                    <div style={{ width: "25%", background: mintAccent, height: "100%", borderRadius: 9999 }} />
                  </div>
                </div>
              </div>
            </div>

            {/* Top Customer Today — spans full width */}
            <div
              style={{
                background: "white",
                border: `1px solid ${slateBoard}`,
                borderRadius: 8,
                padding: 16,
                gridColumn: "1 / -1",
              }}
            >
              <Label style={{ marginBottom: 16, display: "block" }}>Top Customer Today</Label>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    background: "#131b2e",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#7c839b",
                    fontWeight: 700,
                    fontSize: 14,
                    flexShrink: 0,
                  }}
                >
                  AS
                </div>
                <div>
                  <div style={{ fontFamily: "Inter, sans-serif", fontSize: 16, fontWeight: 600, color: primaryColor }}>
                    Ananya Sharma
                  </div>
                  <div style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: onSurfaceVariant }}>
                    3 orders today
                  </div>
                </div>
                <div style={{ marginLeft: "auto", textAlign: "right" }}>
                  <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 14, fontWeight: 500, color: primaryColor }}>
                    ₹2,450.00
                  </div>
                  <Label>Spent</Label>
                </div>
              </div>
            </div>

            {/* Top Selling Products — spans full width */}
            <div
              style={{
                background: "white",
                border: `1px solid ${slateBoard}`,
                borderRadius: 8,
                padding: 16,
                gridColumn: "1 / -1",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <Label>Top Selling Products</Label>
                <button
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    fontFamily: "Inter, sans-serif",
                    fontSize: 14,
                    color: primaryColor,
                    textDecoration: "underline",
                  }}
                >
                  View All
                </button>
              </div>

              {/* Product 1 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  height: 56,
                  borderBottom: `1px solid ${surfaceContainerHigh}`,
                  paddingBottom: 8,
                  marginBottom: 12,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <img
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuDc8OpQ4xGexpnmV5xWtZCsBAGGxoCQuUDa2yITh6PCfpU97242F17LyayohIJMFWdel0I9m4NzgZYCYxWvmLttJ8V1a7ImRARz9QPBTHPhRgeDJMsYhQzbnOaRxbCfHWc3_1aLmu2MMSM7O_UuZEKz37Ow9x-T9ZPJkBPTpcSCaxpTnk5-cG2rmG6sp3MUZ73R05jLjKtrdfo-ECE50NOMQ0tylLFHyg7RR6txyN5BqeoSsFpmFUlJfUMoElKvIn5wLn2f4AlkVow"
                    alt="Smart Watch"
                    style={{ width: 40, height: 40, borderRadius: 4, objectFit: "cover" }}
                  />
                  <div>
                    <div style={{ fontFamily: "Inter, sans-serif", fontSize: 14, fontWeight: 500, color: primaryColor }}>
                      Minimalist Watch
                    </div>
                    <Label>Stock: 42</Label>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 14, fontWeight: 500, color: primaryColor }}>
                    ₹450.00
                  </div>
                  <div style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: mintAccent }}>12 Sold</div>
                </div>
              </div>

              {/* Product 2 */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  height: 56,
                  borderBottom: `1px solid ${surfaceContainerHigh}`,
                  paddingBottom: 8,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <img
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuAAzlVbMmqUg9q1Gy5enGVUk80DevDuimhGJRJl1eqZMXYj13Y6cohdQ9VTyrKfbmJMOxj0IqTqJupHeDXFoi0XaN2QWtrULf6MiBXg9gaUHBpk4jjX4iwEi3HhAUggu8DrtjWhSqxzM10FhwgW0HeKqEYlLk-ksdEfPjtW9gBjpQW-ab9GJis8QodJDOCe45Q_n67rmsc93cuvIbMwXntYLsqbw6MszFAQnMlBiepZT3aXxzWMti6xO25-Ju36Ikqs36537gNxqCE"
                    alt="Headphones"
                    style={{ width: 40, height: 40, borderRadius: 4, objectFit: "cover" }}
                  />
                  <div>
                    <div style={{ fontFamily: "Inter, sans-serif", fontSize: 14, fontWeight: 500, color: primaryColor }}>
                      Noise-Cancelling Headphones
                    </div>
                    <Label>Stock: 18</Label>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: "JetBrains Mono, monospace", fontSize: 14, fontWeight: 500, color: primaryColor }}>
                    ₹890.00
                  </div>
                  <div style={{ fontFamily: "Inter, sans-serif", fontSize: 14, color: mintAccent }}>8 Sold</div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Bottom Nav (mobile) */}
      <nav
        style={{
          position: "fixed",
          bottom: 0,
          width: "100%",
          zIndex: 50,
          background: "rgba(255,255,255,0.7)",
          backdropFilter: "blur(20px)",
          boxShadow: "0 -1px 0 rgba(198,198,205,0.3)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-around",
            alignItems: "center",
            height: 64,
            padding: "0 16px",
          }}
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              onClick={() => setActiveNav(item.label)}
              style={{
                background: activeNav === item.label ? "rgba(208,225,251,0.5)" : "transparent",
                border: "none",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "4px 12px",
                borderRadius: 12,
                color: activeNav === item.label ? primaryColor : onSurfaceVariant,
                transition: "transform 0.2s",
              }}
            >
              <span
                className="material-symbols-outlined"
                style={{
                  fontSize: 24,
                  marginBottom: 2,
                  fontVariationSettings: activeNav === item.label ? "'FILL' 1" : "normal",
                }}
              >
                {item.icon}
              </span>
              <span
                style={{
                  fontFamily: "JetBrains Mono, monospace",
                  fontSize: 12,
                  letterSpacing: "0.05em",
                  fontWeight: 500,
                }}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}