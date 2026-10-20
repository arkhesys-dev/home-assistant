const { useState, useEffect, useRef } = React;

// ─────────────────────────────────────────────
//  SHARED
// ─────────────────────────────────────────────
const PRICE_FIOUL = 1.20;
const PRICE_ELEC  = 0.194;
const PRICE_ELEC_TEMPO = 0.150;
const SCOP = 3.5;
const ETA  = 0.87;
const ECS_L = 400;
const CO2_FIOUL = 2.54;
const CO2_ELEC  = 0.052;

const houses = [
  { label: "1 000 L", litresTot: 1000 },
  { label: "1 500 L", litresTot: 1500 },
  { label: "2 000 L", litresTot: 2000 },
  { label: "2 500 L", litresTot: 2500 },
  { label: "3 500 L", litresTot: 3500 },
];

function compute(h, tempo) {
  const chauffL   = h.litresTot - ECS_L;
  // PAC couvre 80% chauffage + préchauffe ECS → boiler = 20% appoint chauffage seulement
  const ecoChaufL = Math.round(chauffL * 0.80);
  const ecoL      = ecoChaufL + ECS_L;              // fioul total économisé
  const restL     = h.litresTot - ecoL;             // appoint chauffage seul (20% chauffL)
  const kwhUtiles = (ecoChaufL + ECS_L) * 10 * ETA; // thermique remplacé (chauff + ECS)
  const kwhPac    = Math.round(kwhUtiles / SCOP);
  const elecEqL   = Math.round(kwhPac / 10);
  const gainBrut  = ecoL * PRICE_FIOUL;
  const prix      = tempo ? PRICE_ELEC_TEMPO : PRICE_ELEC;
  const ecoEuros  = Math.round(gainBrut - kwhPac * prix);
  const co2Evo    = Math.round(ecoL * CO2_FIOUL - kwhPac * CO2_ELEC);
  return { ...h, restL, ecoL, elecEqL, kwhPac, ecoEuros, co2Evo,
           facture: Math.round(h.litresTot * PRICE_FIOUL) };
}

function useAnimVal(target, dur = 700) {
  const [v, setV] = useState(target);
  // Valeur courante (pas seulement la cible atteinte) pour repartir de la bonne
  // position quand une animation est interrompue par un nouveau target.
  const cur = useRef(target);
  useEffect(() => {
    const s = cur.current, e = target, t0 = performance.now();
    let raf;
    const step = (now) => {
      const t  = Math.min((now - t0) / dur, 1);
      const ea = t < 0.5 ? 2*t*t : -1+(4-2*t)*t;
      cur.current = s + (e - s) * ea;
      setV(cur.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, dur]);
  return v;
}

function Tank({ restL, elecEqL, totalRef, progress }) {
  const W = 150, H = 300;
  const px = 20, pt = 46, pb = 24;
  const tw = W - px * 2;
  const th = H - pt - pb;
  const yBot = pt + th;

  const aRest = useAnimVal(restL);
  const aElec = useAnimVal(elecEqL);
  const aP    = useAnimVal(progress);

  const fH = (aRest / totalRef) * th * (1 - aP);
  const eH = (aElec / totalRef) * th * (1 - aP);

  const yBlack = yBot - fH;       // top of black zone
  const yGreen = yBlack - eH;     // top of green zone

  const [w, setW] = useState(0);
  useEffect(() => {
    let raf;
    const tick = t => { setW(Math.sin(t / 900) * 2.5); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Wave surface filling DOWN to yBot — same bottom for both layers
  // Green drawn first, black drawn on top → zero gap guaranteed
  const waveFill = (yBase, wAmp) => {
    const x0 = px, x1 = px + tw;
    const y0  = yBase + w * wAmp;
    const y1r = yBase + w * wAmp * 0.3;
    return `M ${x0} ${y0}
      C ${x0+tw*0.28} ${y0-wAmp+w*wAmp*0.7},
        ${x0+tw*0.72} ${y0+wAmp+w*wAmp*0.35},
        ${x1} ${y1r}
      L ${x1} ${yBot} L ${x0} ${yBot} Z`;
  };

  const labelIn = (yTop, yBotZ, val) => {
    const midY = (yTop + yBotZ) / 2 + 5;
    return (
      <text x={px + tw / 2} y={midY}
        textAnchor="middle" fontSize="13" fontWeight="700"
        fill="rgba(255,255,255,0.90)"
        fontFamily="-apple-system,sans-serif"
        style={{ userSelect: "none" }}>
        {Math.round(val)} L
      </text>
    );
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: "100%", height: "auto", overflow: "visible", display: "block" }}
    >
      <defs>
        <clipPath id="tankClip">
          <rect x={px} y={pt} width={tw} height={th} rx={18} />
        </clipPath>
        <linearGradient id="gBlack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3a3a3a"/>
          <stop offset="100%" stopColor="#111"/>
        </linearGradient>
        <linearGradient id="gGreen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a3f0bf"/>
          <stop offset="100%" stopColor="#34c75a"/>
        </linearGradient>
        <linearGradient id="gEmpty" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f7f7f7"/>
          <stop offset="100%" stopColor="#ececec"/>
        </linearGradient>
      </defs>

      <rect x={px} y={pt} width={tw} height={th} rx={18}
        fill="url(#gEmpty)" stroke="#ddd" strokeWidth="1.5"/>

      <g clipPath="url(#tankClip)">
        {/* Green first — fills all the way to bottom */}
        {eH > 0.5 && <path d={waveFill(yGreen, 3)}   fill="url(#gGreen)" />}
        {/* Black on top — covers its zone, green visible above black wave */}
        {fH > 0.5 && <path d={waveFill(yBlack, 2.5)} fill="url(#gBlack)" />}
        <rect x={px+tw*0.74} y={pt} width={tw*0.07} height={th}
          fill="rgba(255,255,255,0.06)" rx={3}/>
      </g>

      {/* Labels outside clipPath so always visible even if zone is thin */}
      {fH > 0.5 && labelIn(yBlack, yBot,   aRest * (1 - aP))}
      {eH > 0.5 && labelIn(yGreen, yBlack, aElec * (1 - aP))}

      <rect x={px} y={pt} width={tw} height={th} rx={18}
        fill="none" stroke="#ccc" strokeWidth="2"/>

      <rect x={px+tw/2-10} y={pt-13} width={20} height={15} rx={5}
        fill="#e5e5ea" stroke="#d0d0d5" strokeWidth="1.5"/>
      <rect x={px+tw/2-6} y={pt-19} width={12} height={7} rx={3}
        fill="#d0d0d5"/>

      {[0, 0.25, 0.5, 0.75, 1].map(v => {
        const gy = pt + th - v * th;
        return (
          <g key={v}>
            <line x1={px+tw} y1={gy} x2={px+tw+6} y2={gy} stroke="#ccc" strokeWidth="1"/>
            <text x={px+tw+9} y={gy+4} fontSize="9" fill="#bbb"
              fontFamily="-apple-system,sans-serif">{Math.round(v*100)}%</text>
          </g>
        );
      })}
    </svg>
  );
}

function LegRow({ dot, label, qty, last }) {
  return (
    <div style={{
      display:"grid",
      gridTemplateColumns:"10px 1fr auto auto",
      columnGap:6,
      alignItems:"center",
      padding:"9px 0",
      borderBottom: last ? "none" : "1px solid #f0f0f2",
    }}>
      <div style={{ width:10, height:10, borderRadius:3, background:dot,
        border: dot === "#f0f0f0" ? "1px solid #ddd" : "none" }}/>
      <span className="legLabel" style={{
        fontSize:12,
        color:"#86868b",
        minWidth:0,
        whiteSpace:"normal",
        overflowWrap:"anywhere",
        lineHeight:1.15,
      }}>{label}</span>
      <span className="legQty" style={{ fontSize:12, fontWeight:700, color:"#1d1d1f",
        minWidth:44, textAlign:"right" }}>{qty}</span>
      <span className="legUnit" style={{ fontSize:11, color:"#aaa", width:14 }}>L</span>
    </div>
  );
}

function StatCard({ label, value, color="#1d1d1f" }) {
  return (
    <div style={{ flex:1, background:"#fff", borderRadius:16,
      padding:"14px 10px", textAlign:"center",
      boxShadow:"0 2px 8px rgba(0,0,0,0.05)" }}>
      <div style={{ fontSize:9, color:"#aaa", letterSpacing:1.5,
        marginBottom:6, textTransform:"uppercase" }}>{label}</div>
      <div style={{ fontSize:20, fontWeight:700, color,
        letterSpacing:-0.8, lineHeight:1 }}>{value}</div>
    </div>
  );
}

// Carte économies dépliable : repliée = montant net, dépliée = brut / équipement / net.
// `footer` reçoit le détail d'amortissement propre à chaque mode (optionnel).
function EurosCard({ value, amort, net, open, onToggle, footer }) {
  const eur = n => n.toLocaleString("fr-FR");
  const row = { padding:"10px 14px 6px", borderBottom:"1px solid #f5f5f7" };
  const cap = { fontSize:9, color:"#aaa", letterSpacing:1.5,
    textTransform:"uppercase", marginBottom:2 };

  return (
    <div onClick={onToggle} style={{
      flex:1, background:"#fff", borderRadius:16,
      boxShadow:"0 2px 8px rgba(0,0,0,0.05)", cursor:"pointer",
      overflow:"hidden",
    }}>
      {!open ? (
        <div style={{ padding:"14px 10px", textAlign:"center" }}>
          <div style={{ ...cap, marginBottom:6 }}>Euros</div>
          <div style={{ fontSize:20, fontWeight:700, color:"#1d1d1f",
            letterSpacing:-0.8, lineHeight:1 }}>{eur(value)} €</div>
          <div style={{ fontSize:9, color:"#ccc", marginTop:4 }}>▼ détail</div>
        </div>
      ) : (
        <div>
          <div style={row}>
            <div style={cap}>Brut</div>
            <div style={{ fontSize:16, fontWeight:700, color:"#34c759" }}>
              +{eur(value)} €
            </div>
          </div>
          <div style={row}>
            <div style={cap}>Équipement</div>
            <div style={{ fontSize:16, fontWeight:700, color:"#ff3b30" }}>
              -{eur(amort)} €
            </div>
          </div>
          <div style={{ ...row, background:"#fafafa" }}>
            <div style={cap}>Net</div>
            <div style={{ fontSize:16, fontWeight:700,
              color: net >= 0 ? "#1d1d1f" : "#ff3b30" }}>{eur(net)} €</div>
          </div>
          <div style={{ padding:"8px 14px" }}>
            {footer}
            <div style={{ fontSize:9, color:"#ccc", textAlign:"right",
              marginTop:2 }}>▲ fermer</div>
          </div>
        </div>
      )}
    </div>
  );
}

function FioulDashboard() {
  const [sel,      setSel]      = useState(3);
  const [tempo,    setTempo]    = useState(false);
  const [progress, setProgress] = useState(0.6);
  const [showEuros, setShowEuros] = useState(false);
  const INVEST   = 3500;  // € coût total installation
  const LIFETIME = 15;    // ans durée de vie équipement

  const d = compute(houses[sel], tempo);

  const fCons    = Math.round(d.restL   * progress);
  const eCons    = Math.round(d.elecEqL * progress);
  const fRest    = d.restL   - fCons;
  const eRest    = d.elecEqL - eCons;
  const fioulPct = Math.round((d.restL / (d.restL + d.elecEqL)) * 100);
  const ecoPct   = 100 - fioulPct;
  const europ      = Math.round(d.ecoEuros * progress);
  const lp         = Math.round(d.ecoL * progress);
  const co2p       = Math.round(d.co2Evo  * progress);
  // Amortissement linéaire sur durée de vie
  const amortAnnuel  = INVEST / LIFETIME;                        // € / an
  const amortSoFar   = Math.round(amortAnnuel * progress);       // € cette saison
  const netSoFar     = europ - amortSoFar;                       // € net cette saison
  const paybackMois  = Math.round(INVEST / (d.ecoEuros / 12));   // mois retour invest
  const amortPct     = europ > 0 ? Math.min(Math.round(amortSoFar / europ * 100), 100) : 0;

  return (
    <div style={{
      background:"#f5f5f7",
      display:"flex", alignItems:"center", justifyContent:"center",
      fontFamily:"-apple-system,'SF Pro Display','Helvetica Neue',sans-serif",
    }}>
      <div className="pageInner" style={{ width:"100%", maxWidth:420 }}>

        {/* Header */}
        <div style={{ display:"flex", justifyContent:"space-between",
          alignItems:"flex-start", marginBottom:20 }}>
          <div>
            <div style={{ fontSize:10, color:"#aaa", letterSpacing:2,
              textTransform:"uppercase", marginBottom:2 }}>Arkhesys</div>
            <div style={{ fontSize:20, fontWeight:600, color:"#1d1d1f",
              letterSpacing:-0.3 }}>Cuve virtuelle</div>
            <div style={{ fontSize:12, color:"#86868b", marginTop:1 }}>
              PAC R290 · Fioul</div>
          </div>
          <button onClick={() => setTempo(t => !t)} style={{
            background: tempo ? "#1d1d1f" : "#fff",
            color: tempo ? "#fff" : "#666",
            border:"none", borderRadius:20, padding:"8px 16px",
            fontSize:12, fontWeight:500, cursor:"pointer",
            transition:"all 0.2s", boxShadow:"0 1px 4px rgba(0,0,0,0.1)",
          }}>Tempo {tempo ? "ON" : "OFF"}</button>
        </div>

        {/* House selector */}
        <div style={{ display:"flex", gap:4, marginBottom:12,
          background:"#e8e8ed", borderRadius:12, padding:3 }}>
          {houses.map((h,i) => (
            <button key={i} onClick={() => setSel(i)} style={{
              flex:1, background: sel===i ? "#fff" : "transparent",
              border:"none", borderRadius:9, padding:"7px 2px",
              fontSize:10, fontWeight: sel===i ? 600 : 400,
              color: sel===i ? "#1d1d1f" : "#86868b",
              cursor:"pointer", transition:"all 0.2s",
              boxShadow: sel===i ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
            }}>{h.label}</button>
          ))}
        </div>

        {/* Slider niveau cuve */}
        <div style={{ background:"#e8e8ed", borderRadius:14,
          padding:"12px 16px", marginBottom:16,
          boxShadow:"none" }}>
          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
            <span style={{ fontSize:11, color:"#aaa" }}>Pleine</span>
            <span style={{ fontSize:11, color:"#86868b", fontWeight:500 }}>
              {Math.round(progress * 100)}% consommé
            </span>
            <span style={{ fontSize:11, color:"#aaa" }}>Vide</span>
          </div>
          <input type="range" min={0} max={1} step={0.01}
            value={progress}
            onChange={e => setProgress(parseFloat(e.target.value))}
            style={{ width:"100%", accentColor:"#1d1d1f", cursor:"pointer" }}/>
        </div>

        {/* Tank card */}
        <div style={{ background:"#fff", borderRadius:22,
          padding:"16px 16px 14px",
          boxShadow:"0 2px 8px rgba(0,0,0,0.06)", marginBottom:12 }}>

          <div className="tankRow" style={{ display:"flex", gap:30, alignItems:"flex-start" }}>
            {/* Cuve */}
            <div className="tankWrap" style={{ marginTop: -26 }}>
              <Tank restL={d.restL} elecEqL={d.elecEqL}
                totalRef={d.restL + d.elecEqL} progress={progress}/>
            </div>

            {/* Légende */}
            <div className="tankLegend" style={{ flex:1, paddingTop:36, minWidth:0, marginLeft: 16 }}>
              <LegRow dot="#a3f0bf"  label="Eco fioul restant"  qty={eRest}/>
              <LegRow dot="#333"     label="Fioul restant"         qty={fRest}/>
              <LegRow dot="#15803d"  label="Eco fioul consommé" qty={eCons}/>
              <LegRow dot="#111"     label="Fioul consommé"        qty={fCons}/>
            </div>
          </div>

          {/* Proportion fioul / eco fioul */}
          <div style={{ marginTop:18 }}>
            <div style={{ height:5, borderRadius:3,
              background:"#f0f0f0", overflow:"hidden", display:"flex" }}>
              <div style={{ width:`${fioulPct}%`, background:"#1a1a1a",
                transition:"width 0.5s ease" }} />
              <div style={{ flex:1, background:"#34c759" }} />
            </div>
            <div style={{ display:"flex", justifyContent:"space-between", marginTop:5 }}>
              <span style={{ fontSize:9, color:"#555" }}>Fioul {fioulPct}%</span>
              <span style={{ fontSize:9, color:"#16a34a", fontWeight:600 }}>
                Eco fioul {ecoPct}%
              </span>
            </div>
          </div>
        </div>

        {/* Économies */}
        <div style={{ fontSize:10, color:"#aaa", letterSpacing:1.5,
          textTransform:"uppercase", marginBottom:8, paddingLeft:4 }}>
          Économies réalisées
        </div>
        <div style={{ display:"flex", gap:8, marginBottom:16 }}>

          <EurosCard
            value={europ} amort={amortSoFar} net={netSoFar}
            open={showEuros} onToggle={() => setShowEuros(s => !s)}
            footer={
              <>
                <div style={{ fontSize:9, color:"#aaa", marginBottom:4 }}>
                  Retour invest. {paybackMois} mois · amort. sur {LIFETIME} ans
                </div>
                <div style={{ height:4, borderRadius:2, background:"#f0f0f0",
                  display:"flex", overflow:"hidden" }}>
                  <div style={{ height:"100%", background:"#ff3b30",
                    width:`${amortPct}%`,
                    transition:"width 0.5s ease" }} />
                  <div style={{ height:"100%", background:"#34c759",
                    flex:1 }} />
                </div>
                <div style={{ display:"flex", justifyContent:"space-between", marginTop:3 }}>
                  <span style={{ fontSize:8, color:"#ff3b30" }}>amort.</span>
                  <span style={{ fontSize:8, color:"#34c759" }}>net</span>
                </div>
              </>
            }
          />

          <StatCard label="Fioul" value={`${lp} L`} color="#555"/>
          <StatCard label="CO₂"  value={`${co2p} kg`} color="#34c759"/>
        </div>

        <div style={{ textAlign:"center", fontSize:10, color:"#ccc", letterSpacing:1.5 }}>
          ARKHESYS · PAC R290 BIVALENTE · FIOUL
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
//  GAZ COMPTEUR
// ─────────────────────────────────────────────
const PCS        = 10.55;
const ECS_M3     = 285;
const PRICE_GAZ  = 0.113;
// GAZ constants
const GAZ_INVEST = 3500;
const GAZ_LIFETIME = 15;

const gazHouses = [
  { label: "800 m³",   m3: 800  },
  { label: "1 200 m³", m3: 1200 },
  { label: "1 500 m³", m3: 1500 },
  { label: "2 000 m³", m3: 2000 },
  { label: "2 609 m³", m3: 2609 },
];

function computeGaz(h) {
  const chauffM3 = h.m3 - ECS_M3;
  const ecoM3    = Math.round(chauffM3 * 0.80) + ECS_M3;
  const gazM3    = h.m3 - ecoM3;
  const kwhPac   = Math.round(ecoM3 * PCS * ETA / SCOP);
  const gainBrut = Math.round(ecoM3 * PCS * PRICE_GAZ);
  const coutElec = Math.round(kwhPac * PRICE_ELEC);
  const ecoEuros = gainBrut - coutElec;
  const paybackMois = Math.round(GAZ_INVEST / (ecoEuros / 12));
  const co2Evo = Math.round(ecoM3 * PCS * 0.227 - kwhPac * 0.052); // kg CO2 économisé
  return { ...h, gazM3, ecoM3, kwhPac, ecoEuros, paybackMois, co2Evo };
}

// Single odometer digit
function Digit({ char, color }) {
  return (
    <div style={{
      width: 28, height: 40,
      background: "#fff",
      borderRadius: 5,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "'Courier New', monospace",
      fontSize: 24, fontWeight: 700,
      color,
      boxShadow: "0 1px 3px rgba(0,0,0,0.15)",
      border: "1px solid #e5e5e5",
    }}>{char}</div>
  );
}

function OdoRow({ label, value, color, labelColor = "#999" }) {
  const aVal = useAnimVal(value, 600);
  const intPart = Math.floor(aVal);
  const dec     = Math.round((aVal - intPart) * 10);
  const intStr  = String(intPart).padStart(5, "0");

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 10, color: labelColor, letterSpacing: 1.5,
        textTransform: "uppercase", marginBottom: 6, fontWeight: 600 }}>{label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
        {intStr.split("").map((d, i) => (
          <Digit key={i} char={d} color={color} />
        ))}
        <div style={{ width: 10, textAlign: "center",
          fontFamily: "'Courier New', monospace",
          fontSize: 20, fontWeight: 700, color: "#999", alignSelf: "flex-end",
          paddingBottom: 3 }}>,</div>
        {/* decimal — slightly dimmed */}
        <div style={{
          width: 28, height: 40,
          background: "#fff",
          borderRadius: 5,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontFamily: "'Courier New', monospace",
          fontSize: 24, fontWeight: 700,
          color: color + "88",
          boxShadow: "0 1px 3px rgba(0,0,0,0.10)",
          border: "1px solid #ececec",
        }}>{dec}</div>
        <span style={{ fontSize: 12, color: "#aaa",
          fontFamily: "'Courier New', monospace", marginLeft: 4 }}>m³</span>
      </div>
    </div>
  );
}

function GazCompteur() {
  const [sel,       setSel]       = useState(4);
  const [tab,       setTab]       = useState("annee");
  const [years,       setYears]       = useState(2);   // années avec PAC
  const [yearsBefore, setYearsBefore] = useState(5);   // années avant PAC
  const [showEuros,   setShowEuros]   = useState(false);

  const d     = computeGaz(gazHouses[sel]);
  const scale = tab === "mois" ? 1/12 : tab === "annee" ? 1 : years;
  // Gaz fossile cumulé = avant PAC (100% gaz) + avec PAC (appoint seulement)
  // Eco gaz cumulé = seulement depuis l'installation de la PAC
  const gaz = tab === "cumul"
    ? d.m3 * yearsBefore + d.gazM3 * years
    : d.gazM3 * scale;
  const eco = tab === "cumul"
    ? d.ecoM3 * years
    : d.ecoM3 * scale;
  const total = gaz + eco;
  const euros       = Math.round(d.ecoEuros * scale);
  const co2         = Math.round(d.co2Evo * scale);
  const ecoM3scaled = Math.round(d.ecoM3 * scale);
  const amortAnnuel = GAZ_INVEST / GAZ_LIFETIME;
  const amortSoFar  = Math.round(amortAnnuel * scale);
  const netSoFar    = euros - amortSoFar;
  const ecoPct      = Math.round((d.ecoM3 / (d.gazM3 + d.ecoM3)) * 100);
  const paybackYears = GAZ_INVEST / d.ecoEuros;                    // années pour ROI
  const amortPct     = Math.min(Math.round((scale / paybackYears) * 100), 100); // % invest remboursé

  const TABS = [
    { key:"mois",  label:"Mois"   },
    { key:"annee", label:"Année"  },
    { key:"cumul", label:"Cumulé" },
  ];

  return (
    <div style={{
      background: "#f5f5f7",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontFamily: "-apple-system,'SF Pro Display','Helvetica Neue',sans-serif",
    }}>
      <div className="pageInner" style={{ width: "100%", maxWidth: 400 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between",
          alignItems: "flex-start", marginBottom: 28 }}>
          <div>
            <div style={{ fontSize: 10, color: "#aaa", letterSpacing: 2,
              textTransform: "uppercase", marginBottom: 2 }}>Arkhesys</div>
            <div style={{ fontSize: 20, fontWeight: 600, color: "#1d1d1f",
              letterSpacing: -0.3 }}>Compteur virtuel</div>
            <div style={{ fontSize: 12, color: "#86868b", marginTop: 1 }}>PAC R290 · Gaz</div>
          </div>
          <div style={{ background: "#f59e0b", borderRadius: 8,
            padding: "5px 12px", fontSize: 11, fontWeight: 700,
            color: "#000", letterSpacing: 1 }}>GRDF</div>
        </div>

        {/* House selector */}
        <div style={{ display: "flex", gap: 4, marginBottom: 16,
          background: "#e8e8ed", borderRadius: 12, padding: 3 }}>
          {gazHouses.map((h, i) => (
            <button key={i} onClick={() => setSel(i)} style={{
              flex: 1, background: sel===i ? "#fff" : "transparent",
              border: "none", borderRadius: 9, padding: "7px 2px",
              fontSize: 10, fontWeight: sel===i ? 600 : 400,
              color: sel===i ? "#1d1d1f" : "#86868b",
              cursor: "pointer", transition: "all 0.2s",
              boxShadow: sel===i ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
            }}>{h.label}</button>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 4, marginBottom: 20,
          background: "#e8e8ed", borderRadius: 12, padding: 3 }}>
          {TABS.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)} style={{
              flex: 1, background: tab===t.key ? "#fff" : "transparent",
              border: "none", borderRadius: 9, padding: "8px",
              fontSize: 12, fontWeight: tab===t.key ? 600 : 400,
              color: tab===t.key ? "#1d1d1f" : "#86868b",
              cursor: "pointer", transition: "all 0.2s",
              boxShadow: tab===t.key ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
            }}>{t.label}</button>
          ))}
        </div>

        {/* Sliders cumulé */}
        {tab === "cumul" && (
          <div style={{ background: "#fff", borderRadius: 16, padding: "14px 18px",
            marginBottom: 16, boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
            <div style={{ marginBottom: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 12, color: "#86868b" }}>Avant PAC</span>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#1d1d1f" }}>
                  {yearsBefore} an{yearsBefore > 1 ? "s" : ""}
                </span>
              </div>
              <input type="range" min={0} max={20} step={1} value={yearsBefore}
                onChange={e => setYearsBefore(+e.target.value)}
                style={{ width: "100%", accentColor: "#555", cursor: "pointer" }} />
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 12, color: "#86868b" }}>Avec PAC</span>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#16a34a" }}>
                  {years} an{years > 1 ? "s" : ""}
                </span>
              </div>
              <input type="range" min={1} max={15} step={1} value={years}
                onChange={e => setYears(+e.target.value)}
                style={{ width: "100%", accentColor: "#16a34a", cursor: "pointer" }} />
            </div>
          </div>
        )}

        {/* METER — yellow body */}
        <div style={{
          background: "#f59e0b",
          borderRadius: 20,
          padding: "20px 20px 16px",
          boxShadow: "0 4px 20px rgba(245,158,11,0.25), 0 2px 8px rgba(0,0,0,0.1)",
          marginBottom: 12,
          position: "relative",
        }}>
          {/* Meter top label */}
          <div style={{ display: "flex", justifyContent: "space-between",
            alignItems: "center", marginBottom: 16 }}>
            <div style={{ fontSize: 10, fontWeight: 600, color: "#92400e",
              letterSpacing: 1 }}>GNM G4 J</div>
            <div style={{ fontSize: 10, color: "#92400e", letterSpacing: 0.5 }}>
              {tab === "mois" ? "Vue mensuelle"
               : tab === "annee" ? "Vue annuelle"
               : `${yearsBefore} ans avant + ${years} ans PAC`}
            </div>
          </div>

          {/* Three odometer rows */}
          <OdoRow label="Total équivalent gaz cumulé" value={total} color="#374151" labelColor="#374151" />
          <OdoRow label="Gaz fossile · chaudière"      value={gaz}   color="#111111" labelColor="#374151" />
          <OdoRow label="Eco gaz · PAC R290"            value={eco}   color="#16a34a" labelColor="#374151" />

          {/* Progress bar — énergie en mois/année, ROI en cumulé */}
          <div style={{ marginTop: 8 }}>
            {tab !== "cumul" ? (
              <>
                <div style={{ height: 5, borderRadius: 3,
                  background: "rgba(0,0,0,0.15)", overflow: "hidden", display: "flex" }}>
                  <div style={{ width: `${100-ecoPct}%`, background: "#1a1a1a", opacity: 0.7 }} />
                  <div style={{ flex: 1, background: "#16a34a" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                  <span style={{ fontSize: 9, color: "#92400e" }}>Gaz {100-ecoPct}%</span>
                  <span style={{ fontSize: 9, color: "#166534", fontWeight: 600 }}>Eco gaz {ecoPct}%</span>
                </div>
              </>
            ) : (
              <>
                <div style={{ height: 5, borderRadius: 3,
                  background: "rgba(0,0,0,0.15)", overflow: "hidden", display: "flex" }}>
                  <div style={{ width: `${amortPct}%`, background: "#92400e",
                    transition: "width 0.4s ease" }} />
                  <div style={{ flex: 1, background: "#16a34a",
                    transition: "flex 0.4s ease" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                  <span style={{ fontSize: 9, color: "#92400e" }}>
                    Invest. remboursé {amortPct}%
                  </span>
                  <span style={{ fontSize: 9, color: "#166534", fontWeight: 600 }}>
                    {amortPct >= 100 ? "✓ ROI atteint" : `ROI dans ${Math.round((paybackYears - scale) * 12)} mois`}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Stats */}
        <div style={{ fontSize:10, color:"#aaa", letterSpacing:1.5,
          textTransform:"uppercase", marginBottom:8, paddingLeft:4 }}>
          Économies réalisées
        </div>
        <div style={{ display:"flex", gap:8, marginBottom:16 }}>
          <EurosCard
            value={euros} amort={amortSoFar} net={netSoFar}
            open={showEuros} onToggle={() => setShowEuros(s => !s)}
          />

          <StatCard label="Gaz" value={`${ecoM3scaled} m³`} color="#555"/>
          <StatCard label="CO₂" value={`${co2.toLocaleString("fr-FR")} kg`} color="#34c759"/>
        </div>

        <div style={{ textAlign:"center", marginTop:20, fontSize:10, color:"#ccc", letterSpacing:1.5 }}>
          ARKHESYS · PAC R290 BIVALENTE · GAZ
        </div>
      </div>
    </div>
  );
}

function App() {
  const [mode, setMode] = useState("fioul");

  return (
    <div style={{ minHeight: "100vh", background: "#f5f5f7",
      fontFamily: "-apple-system,'SF Pro Display','Helvetica Neue',sans-serif" }}>

      {/* Mode switcher */}
      <div style={{ position: "sticky", top: 0, zIndex: 100,
        display: "flex", justifyContent: "center", padding: "12px 16px",
        background: "rgba(245,245,247,0.85)",
        backdropFilter: "blur(12px)",
        borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <div style={{ display: "flex", gap: 4,
          background: "#e8e8ed", borderRadius: 12, padding: 3 }}>
          {[
            { key: "fioul", label: "Fioul" },
            { key: "gaz",   label: "Gaz"   },
          ].map(t => (
            <button key={t.key} onClick={() => setMode(t.key)} style={{
              background: mode === t.key ? "#fff" : "transparent",
              border: "none", borderRadius: 9, padding: "8px 28px",
              fontSize: 13, fontWeight: mode === t.key ? 600 : 400,
              color: mode === t.key ? "#1d1d1f" : "#86868b",
              cursor: "pointer", transition: "all 0.2s",
              boxShadow: mode === t.key ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
            }}>{t.label}</button>
          ))}
        </div>
      </div>

      {mode === "fioul" ? <FioulDashboard /> : <GazCompteur />}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
