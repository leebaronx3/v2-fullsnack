import type { ProjectCard } from '@shared/api';
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  SRGBColorSpace,
} from 'three';
import { fileUrl } from '../lib/api';
import { type Flavour, flavourOf, motifImage, pipsOf } from '../lib/packArt';

export const BAG = { width: 1, height: 1.28 };
const SEAM = 0.085; // share of the height taken by each crimped strip
const TEX = { w: 640, h: 820 };

/** A sealed pillow: flat at the seams, puffed in the middle, with creases running out of the seams. */
function pillow(side: 1 | -1): BufferGeometry {
  const [cols, rows] = [36, 46];
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const y = v * 2 - 1;
    const body = Math.max(0, 1 - (Math.abs(y) / (1 - SEAM * 2)) ** 2.4);
    for (let c = 0; c <= cols; c++) {
      const u = c / cols;
      const x = u * 2 - 1;
      const round = Math.max(0, 1 - Math.abs(x) ** 2.2) ** 0.7;
      const nearSeam = body * (1 - body) * 4;
      const crease = Math.sin(x * 17 + Math.sign(y) * 1.3) * 0.5 + Math.sin(x * 31 + y * 2) * 0.3;
      const z = 0.2 * round * body ** 0.6 + crease * nearSeam * round * 0.016;
      position.push((x * BAG.width * (1 - 0.045 * body)) / 2, (y * BAG.height) / 2, side * z);
      uv.push(side === 1 ? u : 1 - u, v);
      if (r < rows && c < cols) {
        const a = r * (cols + 1) + c;
        const b = a + cols + 1;
        if (side === 1) index.push(a, a + 1, b, b, a + 1, b + 1);
        else index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
let shared: { front: BufferGeometry; back: BufferGeometry } | undefined;
const geometries = () => {
  shared ??= { front: pillow(1), back: pillow(-1) };
  return shared;
};

const DISPLAY = '"Anybody Variable", "Rubik Variable", sans-serif';
const BODY = '"Rubik Variable", sans-serif';

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });

function sheet({ pack }: Flavour) {
  const canvas = document.createElement('canvas');
  canvas.width = TEX.w;
  canvas.height = TEX.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  // Zigzag cut at both ends.
  const [teeth, depth] = [18, 15];
  ctx.beginPath();
  ctx.moveTo(0, depth);
  for (let i = 0; i < teeth; i++) {
    ctx.lineTo(((i + 0.5) * TEX.w) / teeth, 0);
    ctx.lineTo(((i + 1) * TEX.w) / teeth, depth);
  }
  ctx.lineTo(TEX.w, TEX.h - depth);
  for (let i = teeth; i > 0; i--) {
    ctx.lineTo(((i - 0.5) * TEX.w) / teeth, TEX.h);
    ctx.lineTo(((i - 1) * TEX.w) / teeth, TEX.h - depth);
  }
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = pack;
  ctx.fillRect(0, 0, TEX.w, TEX.h);
  // The crimp marks of the sealing machine.
  ctx.fillStyle = 'rgb(0 0 0 / .13)';
  const strip = TEX.h * SEAM;
  for (let x = 0; x < TEX.w; x += 11) {
    ctx.fillRect(x, 0, 4, strip);
    ctx.fillRect(x, TEX.h - strip, 4, strip);
  }
  return { canvas, ctx };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.slice(0, maxLines);
}

const isRtl = (text: string) => /[\u0590-\u08ff]/.test(text);

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

async function frontTexture(project: ProjectCard) {
  const flavour = flavourOf(project.id);
  const picture =
    (project.cover && (await loadImage(fileUrl(project.cover)))) || (await loadImage(motifImage(project.id)));
  const { canvas, ctx } = sheet(flavour);
  const margin = 62;
  const inner = TEX.w - margin * 2;

  let size = 88;
  let lines: string[] = [];
  do {
    ctx.font = `900 ${size}px ${DISPLAY}`;
    lines = wrap(ctx, project.name, inner, 3);
    size -= 4;
  } while (size > 40 && lines.some((l) => ctx.measureText(l).width > inner));
  const rtl = isRtl(project.name);
  ctx.direction = rtl ? 'rtl' : 'ltr';
  ctx.textAlign = 'start';
  ctx.textBaseline = 'top';
  ctx.fillStyle = flavour.print;
  const lineHeight = (size + 4) * 0.98;
  lines.forEach((line, i) => {
    ctx.fillText(line, rtl ? TEX.w - margin : margin, 112 + i * lineHeight, inner);
  });

  const top = 112 + lines.length * lineHeight + 26;
  const bottom = TEX.h - 178;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(margin, top, inner, bottom - top, 54);
  ctx.clip();
  ctx.fillStyle = flavour.inside;
  ctx.fillRect(margin, top, inner, bottom - top);
  if (picture) {
    const scale = Math.max(inner / picture.width, (bottom - top) / picture.height);
    const [w, h] = [picture.width * scale, picture.height * scale];
    ctx.drawImage(picture, margin + (inner - w) / 2, top + (bottom - top - h) / 2, w, h);
  }
  ctx.restore();

  ctx.direction = 'ltr';
  ctx.strokeStyle = flavour.print;
  ctx.fillStyle = flavour.print;
  ctx.lineWidth = 4;
  const pips = pipsOf(project.level.name);
  for (let i = 0; i < 3 && pips; i++) {
    ctx.beginPath();
    ctx.arc(margin + 14 + i * 36, TEX.h - 134, 12, 0, Math.PI * 2);
    ctx.stroke();
    if (i < pips) ctx.fill();
  }
  ctx.font = `600 36px ${BODY}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(project.level.name, margin + (pips ? 118 : 0), TEX.h - 132);
  if (project.estimatedHours) {
    ctx.textAlign = 'end';
    ctx.fillText(`${project.estimatedHours} h`, TEX.w - margin, TEX.h - 132);
  }
  return toTexture(canvas);
}

function backTexture(project: ProjectCard) {
  const flavour = flavourOf(project.id);
  const { canvas, ctx } = sheet(flavour);
  const [x, y, w, h] = [82, 116, TEX.w - 164, TEX.h - 232];
  ctx.fillStyle = '#fff';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#000';
  ctx.textBaseline = 'alphabetic';
  const left = x + 24;
  const right = x + w - 24;
  ctx.font = `900 58px ${BODY}`;
  ctx.fillText('Project facts', left, y + 66, w - 48);
  ctx.font = `400 27px ${BODY}`;
  ctx.fillText('Makes 1 full stack project', left, y + 104);
  ctx.fillRect(left, y + 122, w - 48, 14);
  const facts: [string, string][] = [
    ['Time to build', project.estimatedHours ? `${project.estimatedHours} h` : 'Up to you'],
    ['Level', project.level.name],
    ['Steps', String(project.steps)],
    ['Builds', String(project.builds)],
    ['Likes', String(project.likes)],
  ];
  facts.forEach(([name, value], i) => {
    const line = y + 180 + i * 52;
    ctx.font = `700 31px ${BODY}`;
    ctx.textAlign = 'left';
    ctx.fillText(name, left, line);
    ctx.font = `400 31px ${BODY}`;
    ctx.textAlign = 'right';
    ctx.fillText(value, right, line);
    ctx.fillRect(left, line + 14, w - 48, i === facts.length - 1 ? 14 : 2);
  });
  ctx.textAlign = 'left';
  ctx.font = `500 27px ${BODY}`;
  wrap(ctx, `Ingredients: ${project.techs.map((t) => t.name).join(', ')}.`, w - 48, 4).forEach((line, i) => {
    ctx.fillText(line, left, y + 462 + i * 34);
  });
  return toTexture(canvas);
}

/** A 3D bag for a project. The group is centred on the middle of the bag. */
export async function createBag(project: ProjectCard, { back }: { back: boolean }): Promise<Group> {
  // The names are drawn on a canvas, which does not wait for web fonts by itself.
  await Promise.all([
    document.fonts.load(`900 40px ${DISPLAY}`, project.name),
    document.fonts.load(`600 20px ${BODY}`),
  ]);
  const { front: frontShape, back: backShape } = geometries();
  const foil = {
    roughness: 0.5,
    metalness: 0.05,
    clearcoat: 0.28,
    clearcoatRoughness: 0.28,
    alphaTest: 0.5,
  };
  const front = new Mesh(frontShape, new MeshPhysicalMaterial({ ...foil, map: await frontTexture(project) }));
  const rear = new Mesh(
    backShape,
    new MeshPhysicalMaterial(
      back ? { ...foil, map: backTexture(project) } : { ...foil, color: flavourOf(project.id).pack },
    ),
  );
  const group = new Group();
  for (const mesh of [front, rear]) {
    mesh.castShadow = true;
    group.add(mesh);
  }
  return group;
}

/** Frees what a bag holds on the graphics card. The shapes are shared by all bags and stay. */
export function disposeBag(bag: Group): void {
  bag.traverse((child) => {
    if (child instanceof Mesh && child.material instanceof MeshPhysicalMaterial) {
      child.material.map?.dispose();
      child.material.dispose();
    }
  });
}
