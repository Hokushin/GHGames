/** Side-view dinosaurs facing right, drawn in a circle of radius 1 around the origin with y pointing down. */

type Pen = CanvasRenderingContext2D;
type Point = readonly [x: number, y: number];

interface Colors {
  skin: string;
  belly: string;
  accent: string;
}

const INK = "#2b2a33";

function oval(pen: Pen, color: string, x: number, y: number, rx: number, ry: number, turn = 0): void {
  pen.fillStyle = color;
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
  pen.fill();
}

function shape(pen: Pen, color: string, ...points: Point[]): void {
  pen.fillStyle = color;
  pen.strokeStyle = color;
  pen.lineJoin = "round";
  pen.lineWidth = 0.04;
  pen.beginPath();
  points.forEach(([x, y]) => pen.lineTo(x, y));
  pen.closePath();
  pen.fill();
  pen.stroke();
}

/** A curved, tapering limb: a neck, tail or leg. */
function tube(pen: Pen, color: string, from: Point, bend: Point, to: Point, startWidth: number, endWidth: number): void {
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const along = (axis: 0 | 1): number => (1 - t) ** 2 * from[axis] + 2 * t * (1 - t) * bend[axis] + t * t * to[axis];
    const radius = (startWidth + (endWidth - startWidth) * t) / 2;
    oval(pen, color, along(0), along(1), radius, radius);
  }
}

function eye(pen: Pen, x: number, y: number, size = 0.07): void {
  oval(pen, "#ffffff", x, y, size, size);
  oval(pen, INK, x + size * 0.25, y, size * 0.62, size * 0.62);
  oval(pen, "#ffffff", x + size * 0.42, y - size * 0.25, size * 0.2, size * 0.2);
}

function smile(pen: Pen, x: number, y: number, width: number): void {
  pen.strokeStyle = INK;
  pen.lineWidth = 0.03;
  pen.lineCap = "round";
  pen.beginPath();
  pen.moveTo(x - width, y);
  pen.quadraticCurveTo(x, y + 0.07, x + width, y - 0.02);
  pen.stroke();
}

function twoLegged(pen: Pen, { skin, belly, accent }: Colors, bulk = 1): void {
  tube(pen, skin, [-0.2, 0.12], [-0.5, 0.2], [-0.82, -0.08], 0.36 * bulk, 0.05);
  tube(pen, accent, [0.02, 0.22], [0.16, 0.4], [0.1, 0.62], 0.2 * bulk, 0.11);
  oval(pen, accent, 0.16, 0.64, 0.12, 0.06);
  oval(pen, skin, -0.04, 0.08, 0.36, 0.27 * bulk, -0.4);
  oval(pen, belly, 0.08, 0.14, 0.24, 0.16 * bulk, -0.6);
  tube(pen, skin, [0.14, -0.04], [0.32, -0.12], [0.3, -0.36], 0.32 * bulk, 0.24);
  tube(pen, skin, [-0.14, 0.2], [-0.02, 0.42], [-0.12, 0.64], 0.27 * bulk, 0.13);
  oval(pen, skin, -0.05, 0.66, 0.13, 0.065);
  tube(pen, accent, [0.25, 0.04], [0.36, 0.14], [0.43, 0.08], 0.09, 0.055);
}

function fourLegged(pen: Pen, { skin, belly, accent }: Colors): void {
  for (const x of [-0.16, 0.32]) tube(pen, accent, [x, 0.2], [x, 0.4], [x, 0.58], 0.2, 0.16);
  tube(pen, skin, [-0.3, 0.1], [-0.58, 0.06], [-0.84, 0.26], 0.36, 0.06);
  oval(pen, skin, 0, 0.1, 0.46, 0.29);
  oval(pen, belly, 0.04, 0.24, 0.32, 0.13);
  for (const x of [-0.3, 0.18]) {
    tube(pen, skin, [x, 0.18], [x, 0.4], [x, 0.6], 0.23, 0.18);
    oval(pen, belly, x + 0.03, 0.66, 0.1, 0.035);
  }
}

interface Dinosaur {
  name: string;
  /** Ball colors, light then dark. */
  ball: readonly [string, string];
  draw: (pen: Pen) => void;
}

/** Smallest to largest. */
export const DINOSAURS: readonly Dinosaur[] = [
  {
    name: "Hatchling",
    ball: ["#fff6d8", "#f3cf7a"],
    draw(pen) {
      oval(pen, "#62b86a", 0, -0.12, 0.5, 0.46);
      for (const x of [-0.2, 0, 0.2]) shape(pen, "#2f8a4b", [x - 0.08, -0.54], [x, -0.74], [x + 0.08, -0.54]);
      eye(pen, -0.18, -0.16, 0.14);
      eye(pen, 0.2, -0.16, 0.14);
      smile(pen, 0.01, 0.04, 0.1);
      const shell: Point[] = [[-0.62, 0.12], [-0.4, 0.28], [-0.2, 0.1], [0, 0.28], [0.2, 0.1], [0.4, 0.28], [0.62, 0.12]];
      shape(pen, "#fffdf4", ...shell, [0.5, 0.56], [0.24, 0.76], [-0.24, 0.76], [-0.5, 0.56]);
      oval(pen, "#8fcf96", -0.24, 0.5, 0.09, 0.07);
      oval(pen, "#8fcf96", 0.22, 0.42, 0.07, 0.06);
    },
  },
  {
    name: "Compsognathus",
    ball: ["#e4f7b5", "#a5cf4c"],
    draw(pen) {
      const colors = { skin: "#3f8f5b", belly: "#d9efb0", accent: "#2c6e45" };
      twoLegged(pen, colors, 0.72);
      oval(pen, colors.skin, 0.4, -0.42, 0.27, 0.17, 0.1);
      eye(pen, 0.36, -0.47, 0.095);
      smile(pen, 0.53, -0.36, 0.1);
    },
  },
  {
    name: "Velociraptor",
    ball: ["#ffdcae", "#f0a04b"],
    draw(pen) {
      const colors = { skin: "#b5532d", belly: "#ffe0b8", accent: "#7a3219" };
      twoLegged(pen, colors, 0.85);
      // Feathers on the head, arm and tail
      for (const [x, y] of [[0.12, -0.5], [0.16, -0.62], [0.28, -0.68]] as const) shape(pen, "#2f9aa0", [0.3, -0.5], [x, y], [0.24, -0.38]);
      shape(pen, "#2f9aa0", [-0.62, 0.04], [-0.9, -0.28], [-0.74, 0.12]);
      shape(pen, "#2f9aa0", [0.24, 0.02], [0.2, 0.3], [0.42, 0.1]);
      oval(pen, colors.skin, 0.4, -0.44, 0.2, 0.15);
      oval(pen, colors.skin, 0.56, -0.39, 0.19, 0.09, 0.1);
      eye(pen, 0.4, -0.48, 0.08);
      smile(pen, 0.58, -0.36, 0.12);
    },
  },
  {
    name: "Pachycephalosaurus",
    ball: ["#e6d5ff", "#a987e0"],
    draw(pen) {
      const colors = { skin: "#6d4bb0", belly: "#ebdcff", accent: "#4d3286" };
      twoLegged(pen, colors);
      oval(pen, "#ffc766", 0.32, -0.55, 0.23, 0.2);
      oval(pen, colors.skin, 0.4, -0.38, 0.27, 0.16, 0.1);
      for (const [x, y] of [[0.12, -0.44], [0.16, -0.36], [0.2, -0.28]] as const) oval(pen, "#ffe2a8", x, y, 0.045, 0.045);
      eye(pen, 0.4, -0.42, 0.075);
      smile(pen, 0.54, -0.3, 0.09);
    },
  },
  {
    name: "Parasaurolophus",
    ball: ["#c9f2f5", "#55bccb"],
    draw(pen) {
      const colors = { skin: "#1f7f95", belly: "#d3f4f2", accent: "#145a70" };
      twoLegged(pen, colors);
      tube(pen, "#f2683c", [0.34, -0.46], [0.1, -0.74], [-0.2, -0.68], 0.2, 0.1); // the long crest
      oval(pen, colors.skin, 0.38, -0.42, 0.21, 0.16);
      oval(pen, colors.skin, 0.55, -0.35, 0.17, 0.09, 0.2);
      oval(pen, colors.belly, 0.63, -0.32, 0.09, 0.06, 0.2);
      eye(pen, 0.38, -0.45, 0.075);
      smile(pen, 0.52, -0.28, 0.08);
    },
  },
  {
    name: "Ankylosaurus",
    ball: ["#f4dfc0", "#c99a62"],
    draw(pen) {
      const colors = { skin: "#8a5a34", belly: "#f1d9b3", accent: "#643d20" };
      fourLegged(pen, colors);
      oval(pen, colors.accent, -0.82, 0.24, 0.13, 0.12); // tail club
      shape(pen, colors.accent, [-0.48, 0.1], [-0.38, -0.14], [-0.14, -0.26], [0.16, -0.26], [0.38, -0.12], [0.46, 0.08]);
      for (const [x, y] of [[-0.34, -0.1], [-0.12, -0.2], [0.12, -0.21], [0.32, -0.1]] as const) {
        shape(pen, "#ffe3a6", [x - 0.08, y], [x, y - 0.2], [x + 0.08, y]);
      }
      for (const [x, y] of [[-0.24, 0], [0, -0.06], [0.24, 0]] as const) oval(pen, "#b98350", x, y, 0.07, 0.05);
      shape(pen, "#ffe3a6", [0.42, -0.04], [0.36, -0.24], [0.54, -0.08]);
      oval(pen, colors.skin, 0.58, 0.08, 0.22, 0.17);
      eye(pen, 0.62, 0.03, 0.07);
      smile(pen, 0.68, 0.14, 0.08);
    },
  },
  {
    name: "Stegosaurus",
    ball: ["#d3f3c4", "#76c05f"],
    draw(pen) {
      const colors = { skin: "#2f7d46", belly: "#d5efb9", accent: "#1f5a31" };
      // Alternating colors keep the overlapping plates apart.
      const plates = [[-0.46, -0.02, 0.15], [-0.26, -0.16, 0.2], [0, -0.23, 0.25], [0.25, -0.15, 0.19], [0.43, -0.02, 0.14]] as const;
      for (const i of [0, 2, 4, 1, 3]) {
        const [x, y, size] = plates[i];
        shape(
          pen,
          i % 2 ? "#ffb04a" : "#ee6a2c",
          [x - size * 0.35, y + 0.12],
          [x - size * 0.6, y - size * 0.75],
          [x, y - size * 1.75],
          [x + size * 0.6, y - size * 0.75],
          [x + size * 0.35, y + 0.12],
        );
      }
      fourLegged(pen, colors);
      shape(pen, "#fff0cf", [-0.68, 0.14], [-0.8, -0.1], [-0.6, 0.1]);
      shape(pen, "#fff0cf", [-0.78, 0.2], [-0.93, 0.0], [-0.72, 0.16]);
      tube(pen, colors.skin, [0.36, 0.1], [0.48, 0.18], [0.58, 0.18], 0.26, 0.18);
      oval(pen, colors.skin, 0.64, 0.18, 0.18, 0.12, 0.15);
      eye(pen, 0.63, 0.14, 0.06);
      smile(pen, 0.72, 0.22, 0.07);
    },
  },
  {
    name: "Triceratops",
    ball: ["#ffd3cd", "#ec7f77"],
    draw(pen) {
      const colors = { skin: "#4a6fb5", belly: "#d6e4ff", accent: "#33508a" };
      fourLegged(pen, colors);
      oval(pen, "#f7b53c", 0.34, -0.14, 0.3, 0.38, -0.35); // frill
      oval(pen, "#d9573f", 0.35, -0.12, 0.21, 0.28, -0.35);
      for (const [x, y] of [[0.08, -0.32], [0.18, -0.48], [0.34, -0.53]] as const) oval(pen, "#fff0cf", x, y, 0.05, 0.05);
      shape(pen, "#fffaf0", [0.42, -0.14], [0.66, -0.56], [0.54, -0.08]);
      shape(pen, "#fffaf0", [0.5, -0.1], [0.82, -0.4], [0.62, -0.02]);
      oval(pen, colors.skin, 0.52, 0.06, 0.26, 0.2, 0.2);
      shape(pen, "#fffaf0", [0.66, 0.0], [0.84, -0.16], [0.77, 0.08]);
      shape(pen, "#fff0cf", [0.7, 0.08], [0.84, 0.24], [0.66, 0.23]);
      eye(pen, 0.52, 0.01, 0.08);
      smile(pen, 0.6, 0.18, 0.07);
    },
  },
  {
    name: "Spinosaurus",
    ball: ["#cfe0ff", "#6f97e6"],
    draw(pen) {
      const colors = { skin: "#37508f", belly: "#dfe8ff", accent: "#25386b" };
      const sail: Point[] = [[-0.46, 0.02], [-0.46, -0.3], [-0.34, -0.54], [-0.14, -0.68], [0.06, -0.62], [0.16, -0.4], [0.18, -0.1]];
      shape(pen, "#ef5b6b", ...sail);
      pen.strokeStyle = "#ffb35c";
      pen.lineWidth = 0.045;
      pen.beginPath();
      for (const [x, y] of sail.slice(1, 6)) {
        pen.moveTo(x * 0.5 - 0.08, 0);
        pen.lineTo(x * 0.92, y * 0.9);
      }
      pen.stroke();
      twoLegged(pen, colors, 1.05);
      oval(pen, colors.skin, 0.36, -0.4, 0.19, 0.15);
      oval(pen, colors.skin, 0.58, -0.33, 0.25, 0.085, 0.12); // long crocodile snout
      for (const x of [0.52, 0.62, 0.72]) shape(pen, "#ffffff", [x - 0.025, -0.27 + (x - 0.52) * 0.12], [x, -0.2 + (x - 0.52) * 0.12], [x + 0.025, -0.27 + (x - 0.52) * 0.12]);
      eye(pen, 0.36, -0.44, 0.075);
    },
  },
  {
    name: "Tyrannosaurus",
    ball: ["#e2efa6", "#96b52e"],
    draw(pen) {
      const colors = { skin: "#56792a", belly: "#eef3bf", accent: "#3a5519" };
      twoLegged(pen, colors, 1.2);
      for (const [x, y] of [[-0.46, 0.0], [-0.3, -0.1], [-0.14, -0.18], [0.02, -0.24]] as const) oval(pen, colors.accent, x, y, 0.07, 0.035, -0.5);
      shape(pen, colors.skin, [0.2, -0.24], [0.62, -0.22], [0.66, -0.14], [0.36, -0.08]); // open lower jaw
      shape(pen, "#c93c4b", [0.32, -0.32], [0.68, -0.32], [0.6, -0.22], [0.32, -0.2]);
      oval(pen, colors.skin, 0.32, -0.46, 0.27, 0.23);
      shape(pen, colors.skin, [0.3, -0.64], [0.6, -0.6], [0.72, -0.5], [0.72, -0.36], [0.3, -0.32]);
      for (const x of [0.42, 0.52, 0.62]) shape(pen, "#ffffff", [x - 0.03, -0.33], [x, -0.25], [x + 0.03, -0.33]);
      oval(pen, colors.accent, 0.66, -0.52, 0.025, 0.02);
      eye(pen, 0.36, -0.52, 0.085);
      pen.strokeStyle = colors.accent;
      pen.lineWidth = 0.05;
      pen.beginPath();
      pen.moveTo(0.27, -0.65);
      pen.lineTo(0.47, -0.59);
      pen.stroke();
    },
  },
  {
    name: "Brachiosaurus",
    ball: ["#ffe0f0", "#e58abb"],
    draw(pen) {
      const colors = { skin: "#7c4a9e", belly: "#f3dcfa", accent: "#5b3278" };
      fourLegged(pen, colors);
      tube(pen, colors.skin, [0.26, 0.06], [0.52, -0.12], [0.36, -0.62], 0.38, 0.17); // the long neck
      for (const [x, y] of [[-0.24, -0.06], [-0.04, -0.1], [0.14, -0.02], [-0.12, 0.06]] as const) oval(pen, "#a878c8", x, y, 0.06, 0.045);
      oval(pen, colors.skin, 0.42, -0.68, 0.2, 0.13, 0.1);
      oval(pen, colors.skin, 0.38, -0.79, 0.09, 0.06);
      eye(pen, 0.4, -0.7, 0.065);
      smile(pen, 0.52, -0.62, 0.07);
    },
  },
];
