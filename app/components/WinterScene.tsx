// A snowy meadow along the bottom of the page at Christmas: reindeer (Rudolph
// included), a decorated tree, a snowman in a race bib and a signpost to
// Wilmslow. The middle 400 units hold the main characters, so they stay in
// view on a phone; wider screens see more of the hills and trees.

/** A pine tree with its base centred on (x, y). */
function Pine({
  x,
  y,
  h,
  far = false,
  decorated = false,
}: {
  x: number;
  y: number;
  h: number;
  far?: boolean;
  decorated?: boolean;
}) {
  const tiers = [
    { base: 0.16, top: 0.6, half: 0.42 },
    { base: 0.38, top: 0.82, half: 0.34 },
    { base: 0.6, top: 1, half: 0.25 },
  ];
  const leaves = far ? "tree-far" : "tree";
  const tree = (
    <g>
      {!far && (
        <rect
          x={x - h * 0.05}
          y={y - h * 0.2}
          width={h * 0.1}
          height={h * 0.2}
          className="tree-trunk"
        />
      )}
      {tiers.map((t, i) => {
        const baseY = y - h * t.base;
        const apexY = y - h * t.top;
        const half = h * t.half;
        const snowY = apexY + (baseY - apexY) * 0.42;
        const snowHalf = half * 0.42;
        const wave = h * 0.035;
        return (
          <g key={i}>
            <path
              d={`M${x - half} ${baseY} L${x} ${apexY} L${x + half} ${baseY} Z`}
              className={leaves}
            />
            {!far && (
              <path
                d={`M${x} ${apexY} L${x + snowHalf} ${snowY} Q${x + snowHalf * 0.5} ${snowY + wave * 1.6} ${x} ${snowY + wave * 0.4} Q${x - snowHalf * 0.5} ${snowY + wave * 1.6} ${x - snowHalf} ${snowY} Z`}
                className="tree-snow"
              />
            )}
          </g>
        );
      })}
      {decorated && (
        <g>
          <path
            d={`M${x - h * 0.3} ${y - h * 0.3} Q${x} ${y - h * 0.22} ${x + h * 0.33} ${y - h * 0.36}`}
            className="tinsel"
          />
          <path
            d={`M${x - h * 0.22} ${y - h * 0.55} Q${x} ${y - h * 0.47} ${x + h * 0.24} ${y - h * 0.6}`}
            className="tinsel"
          />
          {[
            [-0.24, 0.24, "bauble-red"],
            [0.06, 0.25, "bauble-gold"],
            [0.27, 0.3, "bauble-blue"],
            [-0.12, 0.44, "bauble-gold"],
            [0.16, 0.47, "bauble-red"],
            [-0.04, 0.66, "bauble-blue"],
            [0.12, 0.7, "bauble-gold"],
          ].map(([dx, dy, colour]) => (
            <circle
              key={`${dx}-${dy}`}
              cx={x + h * (dx as number)}
              cy={y - h * (dy as number)}
              r={h * 0.035}
              className={colour as string}
            />
          ))}
          <path
            d={`M${x} ${y - h - 9} L${x + 2.6} ${y - h - 2.8} L${x + 9} ${y - h - 2.4} L${x + 4} ${y - h + 1.6} L${x + 5.6} ${y - h + 8} L${x} ${y - h + 4.4} L${x - 5.6} ${y - h + 8} L${x - 4} ${y - h + 1.6} L${x - 9} ${y - h - 2.4} L${x - 2.6} ${y - h - 2.8} Z`}
            className="tree-star"
          />
        </g>
      )}
    </g>
  );
  return tree;
}

/** A reindeer standing on (x, y), facing right unless `flip`. */
function Reindeer({
  x,
  y,
  scale = 1,
  flip = false,
  grazing = false,
  rudolph = false,
}: {
  x: number;
  y: number;
  scale?: number;
  flip?: boolean;
  grazing?: boolean;
  rudolph?: boolean;
}) {
  const facing = flip ? -1 : 1;
  const head = grazing ? "rotate(88 8 -31)" : "rotate(-4 8 -31)";
  const deer = (
    <g transform={`translate(${x} ${y}) scale(${facing * scale} ${scale})`}>
      {/* far legs */}
      <path d="M-9 -24 L-9.5 -2" className="deer-leg-far" />
      <path d="M12 -24 L13.5 -2" className="deer-leg-far" />
      {/* tail and body */}
      <ellipse cx="-17.6" cy="-31.5" rx="3.2" ry="2.3" className="deer-light" />
      <ellipse cx="0" cy="-28.5" rx="18.5" ry="9.6" className="deer-body" />
      <ellipse cx="2" cy="-22.8" rx="12" ry="3.6" className="deer-belly" />
      {/* near legs and hooves */}
      <path d="M-13 -25 L-14 -2" className="deer-leg" />
      <path d="M8.5 -25 L9.5 -2" className="deer-leg" />
      <g className="deer-hoof">
        <ellipse cx="-14" cy="-1.2" rx="2.4" ry="1.4" />
        <ellipse cx="9.6" cy="-1.2" rx="2.4" ry="1.4" />
        <ellipse cx="-9.5" cy="-1.2" rx="2.2" ry="1.3" />
        <ellipse cx="13.6" cy="-1.2" rx="2.2" ry="1.3" />
      </g>
      {/* neck and head */}
      <g transform={head}>
        <path
          d="M4 -33 C6.5 -42 11 -48 16 -51.5 L21.6 -47.4 C18 -43 16.4 -36 16.2 -26 Z"
          className="deer-body"
        />
        <path
          d="M14.6 -41 C17.4 -37 17.8 -31.5 16.2 -26.5 C13.4 -29.4 12.6 -35.6 14.6 -41 Z"
          className="deer-light"
        />
        {rudolph && (
          <g>
            <path d="M8.6 -44.2 Q13.6 -39.6 19.8 -43.4" className="deer-collar" />
            <circle cx="14.4" cy="-40.6" r="1.9" className="deer-bell" />
          </g>
        )}
        <path
          d="M18.4 -54 L16 -61 L11.6 -65 M16 -61 L17 -67.4 M14.2 -63.2 L10.4 -61.2 M21.6 -55 L22.6 -62 L26.4 -66.4 M22.6 -62 L20.8 -67.8 M24.4 -64.2 L28.4 -63.4"
          className="deer-antler"
        />
        <ellipse
          cx="15.4"
          cy="-53.2"
          rx="3.6"
          ry="1.6"
          transform="rotate(-28 15.4 -53.2)"
          className="deer-dark"
        />
        <ellipse
          cx="21"
          cy="-50"
          rx="6.6"
          ry="4.9"
          transform="rotate(22 21 -50)"
          className="deer-body"
        />
        <ellipse cx="26.4" cy="-46.4" rx="3.9" ry="3.1" className="deer-muzzle" />
        <circle cx="21.2" cy="-51.8" r="1.1" className="deer-eye" />
        <circle cx="21.6" cy="-52.2" r="0.35" fill="#fff" />
        {rudolph ? (
          <g>
            <circle cx="30.2" cy="-46.6" r="8" className="rudolph-glow" />
            <circle cx="30.2" cy="-46.6" r="2.5" className="rudolph-nose" />
            <circle cx="29.5" cy="-47.4" r="0.7" fill="#fff" opacity="0.7" />
          </g>
        ) : (
          <circle cx="29.8" cy="-46.4" r="1.6" className="deer-nose" />
        )}
      </g>
    </g>
  );
  return deer;
}

/** A snowman in a race bib, standing on (x, y). */
function Snowman({ x, y }: { x: number; y: number }) {
  const snowman = (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-9 -40 L-24 -52 M-19 -48 L-22 -55" className="snowman-arm" />
      <path d="M9 -40 L22 -36 M18 -37.4 L23 -42" className="snowman-arm" />
      <circle cx="0" cy="-15" r="15.5" className="snowman" />
      <circle cx="0" cy="-38.5" r="11.2" className="snowman" />
      <circle cx="0" cy="-56" r="8.4" className="snowman" />
      {/* race bib */}
      <rect x="-6.8" y="-43" width="13.6" height="10" rx="1.4" className="bib" />
      <text x="0" y="-35.4" textAnchor="middle" className="bib-number">
        21
      </text>
      {/* scarf */}
      <path d="M-7.6 -49.6 Q0 -46 7.6 -49.6" className="scarf" />
      <path d="M4.6 -48.6 L7.4 -40.6" className="scarf" />
      {/* face */}
      <circle cx="-2.8" cy="-58" r="1.1" className="coal" />
      <circle cx="2.8" cy="-58" r="1.1" className="coal" />
      <path d="M0 -55.6 L8.6 -54.4 L0 -53.4 Z" className="carrot" />
      {/* bobble hat */}
      <path d="M-8.2 -61 C-7.6 -70 7.6 -70 8.2 -61 Z" className="snowman-hat" />
      <rect
        x="-9"
        y="-62.6"
        width="18"
        height="3.6"
        rx="1.8"
        className="snowman-hat-band"
      />
      <circle cx="0" cy="-69.6" r="2.8" className="snowman-bobble" />
    </g>
  );
  return snowman;
}

/** A wooden signpost pointing the way to Wilmslow. */
function Signpost({ x, y }: { x: number; y: number }) {
  const sign = (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-2" y="-44" width="4" height="44" rx="1" className="post" />
      <path d="M-34 -47 H25 L32 -40 L25 -33 H-34 Z" className="sign" />
      <path d="M-34 -47 H25 L32 -40" className="sign-snow" />
      <text x="-4.5" y="-37.3" textAnchor="middle" className="sign-text">
        Wilmslow 21.1
      </text>
    </g>
  );
  return sign;
}

/** The meadow along the foot of the page. Decorative only. */
export default function WinterScene() {
  const ground = 150;
  const scene = (
    <div className="winter-scene" aria-hidden="true">
      <svg viewBox="0 0 1200 180" preserveAspectRatio="xMidYMax slice">
        <defs>
          <radialGradient id="nose-glow">
            <stop offset="0" stopColor="#ff4d4d" stopOpacity="0.75" />
            <stop offset="1" stopColor="#ff4d4d" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* far hills and trees */}
        <path
          d="M0 118 C120 96 230 108 340 102 C470 94 560 112 690 104 C820 96 900 84 1020 96 C1110 104 1160 98 1200 94 V180 H0 Z"
          className="hill-far"
        />
        {[
          [60, 112, 34],
          [92, 110, 26],
          [250, 104, 30],
          [292, 104, 40],
          [360, 102, 24],
          [870, 92, 36],
          [905, 90, 28],
          [1050, 98, 42],
          [1090, 100, 30],
          [1160, 96, 36],
        ].map(([x, y, h]) => (
          <Pine key={`far-${x}`} x={x} y={y} h={h} far />
        ))}
        <path
          d="M0 136 C160 122 300 132 420 128 C560 124 640 134 760 130 C880 126 980 118 1100 126 C1150 129 1180 128 1200 126 V180 H0 Z"
          className="hill"
        />

        {/* outer trees, seen on wider screens */}
        <Pine x={150} y={138} h={70} />
        <Pine x={196} y={140} h={52} />
        <Pine x={330} y={136} h={60} />
        <Pine x={880} y={134} h={58} />
        <Pine x={1000} y={132} h={78} />
        <Pine x={1046} y={134} h={50} />
        <Reindeer x={262} y={146} scale={0.62} grazing />
        <Reindeer x={952} y={144} scale={0.7} flip />

        {/* front snow */}
        <path
          d="M0 150 C140 140 300 148 440 146 C580 144 700 152 840 147 C960 143 1080 140 1200 146 V180 H0 Z"
          className="snow"
        />
        <path
          d="M0 150 C140 140 300 148 440 146 C580 144 700 152 840 147 C960 143 1080 140 1200 146"
          className="snow-edge"
        />

        {/* the main group, in view on a phone */}
        <Pine x={446} y={ground - 2} h={94} decorated />
        <Reindeer x={524} y={ground + 2} grazing />
        <Snowman x={602} y={ground + 2} />
        <Reindeer x={684} y={ground + 2} flip rudolph />
        <Signpost x={752} y={ground + 1} />

        {/* a little sparkle on the snow */}
        <g className="snow-sparkle">
          <circle cx="480" cy="160" r="0.9" />
          <circle cx="560" cy="166" r="0.7" />
          <circle cx="648" cy="162" r="0.9" />
          <circle cx="732" cy="168" r="0.7" />
          <circle cx="380" cy="164" r="0.8" />
          <circle cx="820" cy="160" r="0.8" />
        </g>
      </svg>
    </div>
  );
  return scene;
}
