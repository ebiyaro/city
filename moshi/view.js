import * as T from "./lib.js?v=3";
const $ = (s) => document.querySelector(s),
  V = T.Vector3,
  pi = Math.PI;
const [[land, site], blocks, near] = await Promise.all(
  ["shore.json", "blocks.json", "near.bin"].map(async (name) => {
    const res = await fetch(name);
    if (!res.ok) throw Error(name);
    return name.endsWith("bin")
      ? new Int16Array(await res.arrayBuffer())
      : res.json();
  }),
);
const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
document.body.prepend(renderer.domElement);
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(46, 1, 2, 23000);
const controls = new T.OrbitControls(cam, renderer.domElement);
controls.minDistance = 90;
controls.maxDistance = 3300;
controls.maxPolarAngle = 1.53;
controls.touches.ONE = 1; // PAN
controls.touches.TWO = -1; // Handled below to anchor zoom to the ground.
controls.zoomToCursor = true;
controls.rotateSpeed = 0.68;
controls.panSpeed = 0.86;
controls.enableDamping = true;
controls.dampingFactor = 0.2;
controls.screenSpacePanning = false;
controls.maxTargetRadius = 1500;
const sun = new T.DirectionalLight(),
  hemi = new T.HemisphereLight();
scene.add(sun, hemi);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, {
  left: -900,
  right: 900,
  top: 900,
  bottom: -900,
  near: 10,
  far: 4200,
});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = 0.6;
sun.shadow.bias = -0.00016;
const sky = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: {
      night: { value: 0 },
      dusk: { value: 0 },
      pitch: { value: 0 },
      scale: { value: 1 },
    },
    vertexShader:
      "varying vec2 st;void main(){st=position.xy;gl_Position=vec4(st,1.,1.);}",
    fragmentShader: `varying vec2 st;uniform float night,dusk;uniform mat4 projectionMatrix;
 void main(){
 vec3 ray=normalize(vec3(st/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix));
 float y=clamp(ray.y,0.,1.);
 float dist=length(ray-normalize(vec3(-1.,.049,-.35)));
 vec3 evening=mix(vec3(1.,.63,.38),vec3(.48,.36,.59),smoothstep(0.,.18,y));
 evening=mix(evening,vec3(.12,.18,.4),smoothstep(.10,.44,y));
 evening+=vec3(.42,.34,.11)*exp(-dist*6.)+vec3(.5,.63,.7)*(1.-smoothstep(.016,.019,dist));
 vec3 c=mix(mix(vec3(.93,.96,.99),vec3(.15,.59,.94),sqrt(y)),evening,dusk);
  vec3 dark=mix(vec3(.17,.245,.425),vec3(.021,.045,.136),smoothstep(0.,.43,y));
 vec2 cell=floor(vec2(atan(ray.z,ray.x),ray.y)*880.);
 float star=step(.9986,fract(sin(dot(cell,vec2(53.6,71.23)))*4712.));
 dark+=star*.4*smoothstep(.14,.5,y);
 gl_FragColor=vec4(mix(c,dark,night),1.);}`,
  }),
);
sky.frustumCulled = false;
sky.renderOrder = -100;
scene.add(sky);
// Distant, purely illustrative western hill profiles fade into the harbour haze.
const hills = [];
for (let i = 0; i < 2; i++) {
  const vertices = [];
  function ridge(j, h) {
    const a = -1.3 + j * 0.01;
    const height =
      165 +
      55 * Math.sin(8 * a + i) +
      16 * Math.sin(49 * a) +
      9 * Math.cos(85 * a) +
      i * 109 +
      20 * Math.sin(21 * a + i) +
      8 * Math.sin(118 * a + 2 * i);
    return [
      -Math.cos(a) * (6100 + 1300 * i),
      h ? height : -50,
      Math.sin(a) * (6100 + 1300 * i),
    ];
  }
  for (let j = 0; j < 245; j++)
    vertices.push(
      ...ridge(j, 0),
      ...ridge(j, 1),
      ...ridge(j + 1, 1),
      ...ridge(j, 0),
      ...ridge(j + 1, 0),
      ...ridge(j + 1, 1),
    );
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  hills.push(
    mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false })),
  );
}
const water = new T.Mesh(
  new T.PlaneGeometry(32000, 32000),
  new T.ShaderMaterial({
    uniforms: { night: { value: 0 }, dusk: { value: 0 }, time: { value: 0 } },
    vertexShader: `varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;uniform float night,dusk,time;
 float hash(vec2 v){vec3 a=fract(v.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float wave(vec2 v){vec2 i=floor(v),u=fract(v);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 void main(){
 vec3 v=cameraPosition-p;float d=length(v);v/=d;
 vec2 q=p.xz*vec2(.06,.42);
 float n=wave(q+time*.25)*.65+wave(q*2.6-time*.31)*.35;
 float sun=pow(max(0.,dot(normalize(v.xz),vec2(.72,.694))),25.);
 vec3 base=mix(vec3(.04,.38,.57),vec3(.115,.65,.725),wave(p.xz*.002));
 float path=pow(max(0.,dot(normalize(v.xz),normalize(vec2(1.,.35)))),120.);
 vec3 sunset=mix(vec3(.085,.16,.30),vec3(.78,.44,.47),pow(1.-v.y,4.));
 sunset+=vec3(1.,.59,.21)*path*(.22+smoothstep(.44,.76,n))*(1.-v.y);
 base=mix(base,sunset,dusk);
 base+=.13*(n-.5)+(1.-dusk)*sun*vec3(.13,.105,.05);
 base+=smoothstep(.865-.11*sun,.98-.08*sun,n)*.67*vec3(1.,.92,.76);
 if(night>.5){
 // Broad swells under short ripples. Fade fine detail in the distance.
 vec2 sea=p.xz;
 float swell=wave(sea*.009+time*.04);
 float ripple=wave(vec2(dot(sea,vec2(.112,.049)),dot(sea,vec2(-.14,.33)))+swell*2.+time*.16);
 float chop=mix(ripple,n,.32*(1.-smoothstep(250.,1600.,d)));
 float grazing=pow(1.-clamp(v.y,0.,1.),3.);
 base=mix(vec3(.024,.085,.158),vec3(.09,.215,.326),.42*swell+.32*chop);
 base+=vec3(.055,.069,.11)*grazing;
 // Localized, broken highlights in the direction of the waterfront.
 vec2 city=vec2(-2109.,-1040.)-sea;
 float alignment=max(0.,dot(-v.xz,normalize(city)));
 float glow=pow(alignment,10.)*grazing;
 base+=vec3(.14,.105,.075)*glow*(.22+smoothstep(.51,.86,chop));
 base+=vec3(.046,.071,.096)*smoothstep(.64,.92,chop)*(.45+grazing);
 }
 vec3 horizon=mix(mix(vec3(.93,.96,.99),vec3(.91,.59,.47),dusk),vec3(.17,.245,.425),night);
 gl_FragColor=vec4(mix(base,horizon,smoothstep(800.,11200.,d)),1.);}`,
  }),
);
water.rotation.x = -pi / 2;
scene.add(water);
const mat = (c) => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide });
function mesh(g, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  scene.add(o);
  return o;
}
function slab(points, c, top, depth) {
  const sh = new T.Shape(points.map(([x, z]) => new T.Vector3(x, -z, 0)));
  const o = mesh(
    new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false }),
    mat(c),
    0,
    top - depth,
  );
  o.rotation.x = -pi / 2;
  return o;
}
for (const ring of land) slab(ring, 0xaab6ab, 3, 6);
const ground = slab(site, 0xcccac2, 4, 1.1);
ground.receiveShadow = true;
import { createGarden } from "./garden.js?v=16";
import { example, encode, decode, themes } from "./plans.js?v=16";
const params = new URLSearchParams(location.search);
const snapshotParams = new URLSearchParams(location.hash.slice(1));
const shared = location.hash.startsWith("#p=");
let source;
try {
  if (shared) source = await decode(snapshotParams.get("p"), site);
  else if (params.has("sample"))
    source = example(Number(params.get("sample")), site);
} catch {
  $("#invalid").hidden = false;
}
addEventListener("hashchange", () => location.reload());
let draft = params.get("draft");
if (!/^[0-9a-f-]{36}$/.test(draft)) draft = null;
let reading = !!source && !draft;
const prefix = () => (source ? "moshi." + (draft || "preview") + "." : "");
let revision = 0;
async function syncDraft() {
  if (!draft || !source) return;
  const id = ++revision;
  try {
    const code = await encode(plan, garden.snapshot(), site);
    if (id !== revision) return;
    const url = new URL(location.href);
    url.hash =
      "p=" + code + "&time=" + timeOfDay + "&view=" + $("#composition").value;
    window.history.replaceState(null, "", url);
  } catch {
    if (id === revision)
      $("#draft").textContent = "タブ内のみ保存。アドレスは更新できません";
  }
}
const store = {
  getItem(key) {
    return source
      ? draft
        ? sessionStorage.getItem(prefix() + key)
        : null
      : localStorage.getItem(key);
  },
  setItem(key, value) {
    if (source) {
      if (!draft) throw Error();
      sessionStorage.setItem(prefix() + key, value);
    } else localStorage.setItem(key, value);
  },
};
function updateMode() {
  document.body.classList.toggle("reading", reading);
  $("#shared").hidden = !source;
  $("#remix").hidden = !reading;
  $("#draft").hidden = reading;
}
$("#remix").onclick = () => {
  draft = crypto.randomUUID();
  const url = new URL(location.href);
  url.searchParams.set("draft", draft);
  window.history.replaceState(null, "", url);
  reading = false;
  updateMode();
};
updateMode();
const garden = createGarden(site, ground, inside, scene, store, source?.layers);
const streetAreas = [];
// A fine aggregate texture follows the ground in world units.
const gridVisible = { value: false };
ground.material.onBeforeCompile = (shader) => {
  shader.uniforms.showGrid = gridVisible;
  shader.vertexShader =
    "varying vec2 worldXY;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n worldXY=position.xy;",
    );
  shader.fragmentShader =
    "uniform bool showGrid; varying vec2 worldXY;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 vec2 xy=worldXY;
 float lawn=smoothstep(.04,.15,diffuseColor.g-diffuseColor.r);
 vec2 along=mat2(${Math.cos(axis)},-${Math.sin(axis)},${Math.sin(axis)},${Math.cos(axis)})*vec2(xy.x,-xy.y);
 float footprint=length(fwidth(xy));
 float closeUp=1.-smoothstep(.6,3.,footprint);
 float variation=sin(xy.x*.21+sin(xy.y*.2))*cos(xy.y*.36)+.45*sin(xy.x*.57+xy.y*.29);
 float stripe=sin(along.x*.86+sin(along.y*.03)*.5);
 diffuseColor.rgb*=1.+lawn*(.034*stripe+.07*variation);
 vec2 tile=along/vec2(2.4,1.2);
 tile.x+=.5*mod(floor(tile.y),2.);
 vec2 joint=min(fract(tile),1.-fract(tile));
 float gap=1.-smoothstep(.005,.06,min(joint.x,joint.y));
 float stone=fract(sin(dot(floor(tile),vec2(27.1,53.7)))*943.);
 diffuseColor.rgb*=1.+(1.-lawn)*closeUp*((stone-.5)*.2-gap*.17);

 float grain=fract(sin(dot(floor(xy*.8),vec2(7.32,28.13)))*465.6);
 diffuseColor.rgb*=.94+.105*grain+.026*sin(xy.x*.06)*sin(xy.y*.058)+.022*sin(xy.x*.016+xy.y*.017);
 if(showGrid){
   vec2 pixel=max(fwidth(along),vec2(.01));
   vec2 fine=abs(fract(along/20.+.5)-.5)*20./pixel;
   vec2 major=abs(fract(along/100.+.5)-.5)*100./pixel;
   float minorLine=(1.-smoothstep(.2,.85,min(fine.x,fine.y)))*(1.-smoothstep(4.,10.,footprint));
   float majorLine=1.-smoothstep(.4,1.25,min(major.x,major.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.015,.105,.14),minorLine*.48);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,1.,.98),majorLine*.75);
 }
 `,
    );
};
let seed = 42;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const boxes = [],
  leaves = [],
  dummy = new T.Object3D();
function box(x, z, y, w, d, h, c, r = 0, roll = 0, list = boxes) {
  dummy.position.set(x, y + h / 2, z);
  dummy.scale.set(w, h, d);
  dummy.rotation.set(0, r, roll, "YXZ");
  dummy.updateMatrix();
  list.push([dummy.matrix.clone(), new T.Color(c)]);
}
function line(x, z, X, Z, y, w, h, c) {
  box(
    (x + X) / 2,
    (z + Z) / 2,
    y,
    Math.hypot(X - x, Z - z),
    w,
    h,
    c,
    Math.atan2(z - Z, X - x),
  );
}
function tree(x, z, y = 3, scale = 1) {
  const size = (6 + rand() * 6) * scale;
  box(x, z, y, 1, 1, 5, 0x664f3e);
  box(
    x,
    z,
    y + 2,
    size,
    size,
    size * 1.3,
    [0x328663, 0x77a74e, 0x519553, 0xa4bd58][Math.floor(rand() * 4)],
    rand() * 4,
    0,
    leaves,
  );
  box(x + 2, z + 2, y + 0.1, size, size, 0.12, 0x688450);
}
for (let i = 0; i < site.length; i++) {
  const [x, z] = site[i],
    [X, Z] = site[(i + 1) % site.length];
  line(x, z, X, Z, 3, 5, 1.6, 0xfff4da);
  if (i === site.length - 1) continue;
  line(x, z, X, Z, 0, 5.5, 3, 0x687e8b);
  for (let j = 0; j < Math.hypot(X - x, Z - z); j += 26) {
    const f = j / Math.hypot(X - x, Z - z);
    box(x + (X - x) * f, z + (Z - z) * f, 0.3, 4, 6, 3, 0x344752);
  }
}
for (const [x, z, w, d, h, r] of blocks) {
  if (
    (x === -794 && z === -75) ||
    (x > -926 && x < 225 && z > 25 && z < 465 && h < 12) ||
    Math.hypot(x + 2109, z + 1040) < 10 ||
    h > 290 ||
    Math.hypot(x + 2046, z + 1286) < 65
  )
    continue;
  const glass = h > 46;
  box(
    x,
    z,
    3,
    w,
    d,
    h,
    glass
      ? [0x407897, 0x619cbb, 0x668198][Math.floor(rand() * 3)]
      : [0xe5dccd, 0xcdd3cf, 0xb7c0c6, 0xe8e4dc][Math.floor(rand() * 4)],
    r / 100,
  );
  if (glass) {
    for (let j = 6; j < h; j += 6)
      box(x, z, j + 3, w + 1, d + 1, 1.3, 0xe5e6df, r / 100);
    box(x, z, h + 3, w + 1, d + 1, 2, 0xfffaf0, r / 100);
  }
}
let geo = new T.BufferGeometry();
geo.setAttribute("position", new T.Float32BufferAttribute(near, 3));
geo.computeVertexNormals();
mesh(geo, mat(0xe1ddd2), 0, 1);
for (let i = 0; i < 4; i++) {
  const w = 72 - i * 8;
  box(-2589, -954, 3 + i * 73, w, w, 73, 0x557a92, 0.55);
  for (let j = 0; j < 73; j += 5)
    box(-2589, -954, 3 + i * 73 + j, w + 1, w + 1, 1, 0xfaf4df, 0.55);
  for (let u of [-1, 1])
    for (let v of [-1, 1])
      box(
        -2589 + w * 0.45 * (u * 0.85 + v * 0.52),
        -954 + w * 0.45 * (v * 0.85 - u * 0.52),
        3 + i * 73,
        11,
        11,
        73,
        0xe4e0cc,
        0.55,
      );
}
for (let i = 0; i < 34; i++)
  box(
    -2046,
    -1286 + i,
    3 + i * 4,
    42,
    125 * Math.sqrt(1 - i / 34),
    4.1,
    0xfffbee,
    0.4,
  );
function wheel(x, z) {
  const angle = 1.18;
  const hoop = mesh(
    new T.TorusGeometry(51, 1.4, 6, 80),
    mat(0xd5463a),
    x,
    63,
    z,
  );
  hoop.rotation.y = angle;
  hoop.name = "wheel";
  for (let i = 0; i < 40; i++) {
    const a = (i * pi) / 20;
    box(x, z, 62, 102, 1, 0.6, 0xd56448, angle, a);
    box(
      x + 51 * Math.cos(a) * Math.cos(angle),
      z - 51 * Math.cos(a) * Math.sin(angle),
      61 + 51 * Math.sin(a),
      4,
      4,
      4,
      0xf64223,
    );
  }
  for (let s of [-1, 1])
    box(x + 9 * s, z - 16 * s, 0, 5, 5, 70, 0xffffff, angle, -s * 0.55);
}
wheel(-2109, -1040);
for (let i = 0; i < 2; i++) {
  const x = -1590 + 64 * i,
    z = -738 - 70 * i;
  box(x, z, 3, 155, 27, 14, 0xb2553d, -0.58);
  box(x, z, 17, 158, 29, 3, 0x694946, -0.58);
}
for (let i = 0; i < 5; i++) {
  box(-665, 218, 4 + 18 * i, 23 - i * 4, 23 - i * 4, 18, 0xd7e2e7);
}
box(-665, 218, 94, 14, 14, 10, 0x9aaebf);
// Local coordinates along the waterfront and inland, in metres.
function waterfront(u, v) {
  return [-1208 + 0.825 * u - 0.565 * v, -235 + 0.565 * u + 0.825 * v];
}
function strip(a, b, v, width, y, color) {
  line(...waterfront(a, v), ...waterfront(b, v), y, width, 0.14, color);
}
strip(0, 591, 54, 92, 3.15, 0x90bd61);
strip(0, 597, 106, 35, 3.17, 0xe4ded0);
strip(0, 597, 108, 19, 3.35, 0x6a7681);
strip(0, 597, 108, 0.7, 3.51, 0xffdda0);
for (let u = 5; u < 585; u += 10) {
  for (let v of [103, 113]) strip(u, u + 5, v, 0.45, 3.52, 0xffffff);
  for (let v of [94, 121]) tree(...waterfront(u, v), 3.5);
  if (u % 40 === 5) tree(...waterfront(u, 21), 3.4);
}
for (const v of [13, 45, 80])
  strip(0, 585, v, v === 13 ? 11 : 5, 3.36, 0xffe8c3);
for (let u = 12; u < 585; u += 72) {
  line(
    ...waterfront(u, 14),
    ...waterfront(u + 14, 96),
    3.54,
    5,
    0.12,
    0xffe8c3,
  );
  for (let i = 0; i < 7; i++) {
    const [x, z] = waterfront(u + rand() * 55, 55 + rand() * 17);
    tree(x, z, 3.4);
  }
}
for (let u of [134, 275, 417]) {
  const [x, z] = waterfront(u, 48);
  mesh(new T.CylinderGeometry(16, 16, 0.6, 24), mat(0xfff0d5), x, 3.9, z);
  mesh(new T.CylinderGeometry(12, 12, 0.6, 24), mat(0x4ebcd1), x, 4, z);
}
for (let i = 0; i < 17; i++) {
  const u = rand() * 560,
    v = rand() > 0.5 ? 104 : 112;
  const [x, z] = waterfront(u, v);
  box(x, z, 3.55, 4.8, 2, 1.6, [0xe8eef3, 0x254364, 0xc74d34][i % 3], -0.6);
}
// Shore walk at the entrance
line(-740, 111, -282, 199, 3, 24, 1, 0x8baf5b);
line(-740, 127, -282, 215, 3, 9, 1.1, 0xeee8d1);
for (let i = 0; i < 55; i++)
  tree(-740 + i * 8.4, 111 + i * 1.61 + rand() * 7, 4);
for (let i = 0; i < 120; i++) {
  const x = -945 + rand() * 510,
    z = 250 + rand() * 190;
  tree(x, z, 3);
}
// Waterfront planting and quay detail outside the development area
for (const [x, z, X, Z] of [
  [-1240, -255, -1430, -388],
  [-1450, -435, -1660, -555],
  [-1690, -620, -1850, -905],
  [-1780, -780, -1610, -990],
  [-2030, -1060, -2210, -1190],
]) {
  for (let i = 0; i < 60; i++) {
    const f = rand(),
      a = x + (X - x) * f + rand() * 30,
      b = z + (Z - z) * f + rand() * 30;
    if (land.some((ring) => inside(ring, a, b))) tree(a, b);
  }
}
function inside(ring, x, z) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j];
    if (b > z != d > z && x < ((c - a) * (z - b)) / (d - b) + a) hit = !hit;
  }
  return hit;
}
function ship(x, z, len, r, c) {
  const a = len / 100;
  function deck(dx, y, w, d, h, col) {
    box(
      x + dx * a * Math.cos(r),
      z - dx * a * Math.sin(r),
      a * y,
      w * a,
      d * a,
      h * a,
      col,
      r,
    );
  }
  deck(0, 0, 94, 17, 6, c);
  deck(0, 6, 100, 18, 2, 0xfffbec);
  for (let i = 0; i < 3; i++) {
    deck(-3, 8 + i * 3, 70 - i * 9, 15, 3, 0xffffff);
    deck(-3, 9 + i * 3, 70 - i * 9, 15.3, 1, 0x386477);
  }
  deck(-14, 17, 7, 8, 7, 0xd04b2d);
  deck(22, 16, 1, 1, 14, 0xffffff);
}
// Hikawa Maru. Align the hull with the mapped footprint and taper both ends.
const heading = 0.96;
function liner(x, z, y, w, d, h, color) {
  box(
    -794 + x * Math.cos(heading) + z * Math.sin(heading),
    -75 - x * Math.sin(heading) + z * Math.cos(heading),
    y,
    w,
    d,
    h,
    color,
    heading,
  );
}
const hull = [
  [-81, 0],
  [-77, -7],
  [-64, -10],
  [53, -10],
  [70, -7],
  [82, 0],
  [70, 7],
  [53, 10],
  [-64, 10],
  [-77, 7],
].map(([x, z]) => [
  -794 + x * Math.cos(heading) + z * Math.sin(heading),
  -75 - x * Math.sin(heading) + z * Math.cos(heading),
]);
slab(hull, 0x172837, 7, 8);
slab(hull, 0xe6bc76, 7.7, 0.7);
for (let i = 0; i < 3; i++) {
  liner(-5, 0, 7.7 + 3 * i, 93 - 12 * i, 18 - i, 3, 0xfffaf0);
  liner(-5, 0, 9 + 3 * i, 92 - 12 * i, 18.3 - i, 0.85, 0x364f64);
}
for (let side of [-1, 1]) {
  liner(side * 54, 0, 7, 1, 1, 26, 0xe2aa60);
  for (let i = 0; i < 4; i++)
    liner(-30 + i * 12, side * 8, 16, 8, 2, 1.4, 0xfff8dd);
}
liner(-8, 0, 16, 7, 6, 10, 0x202832);
liner(-8, 0, 20, 7.2, 6.2, 3, 0xc73329);
liner(19, 0, 16, 9, 15, 3, 0xfff6e7);

ship(-1115, -640, 220, 1, 0xffffff);
ship(-55, -794, 51, 0.27, 0x275887);
ship(724, -1060, 78, -0.55, 0x295c77);
ship(620, 87, 38, 0.45, 0xf58031);
for (let i = 0; i < 10; i++)
  ship(
    -1210 + rand() * 1900,
    -1300 - rand() * 650,
    18 + rand() * 28,
    rand() * 5,
    0xffffff,
  );
// Simplified Honmoku–Daikoku alignment between the two shoreline polygons.
// A common local axis keeps the deck, cables and night markers together.
const bridgeBearing = Math.atan2(2835, 700);
function bridgePoint(u, v = 0) {
  const [x, z] = rotate(u, v, -bridgeBearing);
  return [1300 + x, -1125 + z];
}
for (const u of [-230, 230]) {
  for (const v of [-18, 18]) {
    box(...bridgePoint(u, v), 0, 12, 10, 176, 0xfafcff, bridgeBearing);
    for (let i = -9; i <= 9; i++)
      if (i) {
        const dx = i * 23,
          h = 103 - Math.abs(i) * 4;
        box(
          ...bridgePoint(u + dx / 2, v),
          59 + h / 2 - 0.7,
          Math.hypot(dx, h),
          1.4,
          1.4,
          0xffffff,
          bridgeBearing,
          Math.atan2(-h, dx),
        );
      }
  }
  for (const y of [56, 144, 167])
    box(...bridgePoint(u), y, 12, 48, 9, 0xf8fbff, bridgeBearing);
}
const deck = (u) =>
  53 * (1 - Math.max(0, u - 500, -u - 500) / (u > 0 ? 1600 : 400));
for (let u = -900; u < 2100; u += 100) {
  const y = deck(u),
    dy = deck(u + 100) - y;
  box(
    ...bridgePoint(u + 50),
    y + dy / 2,
    101,
    35,
    9,
    0xf3f8ff,
    bridgeBearing,
    Math.atan2(dy, 100),
  );
  if (Math.abs(u) >= 500 && y > 0)
    box(...bridgePoint(u), 0, 10, 22, y + 1, 0xccd9da, bridgeBearing);
}
function batch(g, list) {
  const o = new T.InstancedMesh(g, mat(0xffffff), list.length);
  list.forEach(([m, c], i) => {
    o.setMatrixAt(i, m);
    o.setColorAt(i, c);
  });
  scene.add(o);
  return o;
}
// Light a subset of distant windows without creating individual meshes.
const skyline = batch(new T.BoxGeometry(), boxes);
const nightLights = { value: 0 };
skyline.material.onBeforeCompile = (shader) => {
  shader.uniforms.nightLights = nightLights;
  shader.vertexShader =
    "varying vec3 facade;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
 vec3 spans=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
 facade=vec3((position.x*spans.x+position.z*spans.z)/4.,(position.y+.5)*spans.y/4.,float(spans.y>18.&&abs(normal.y)<.1&&spans.x>15.));`,
    );
  shader.fragmentShader =
    "varying vec3 facade;uniform float nightLights;\n" +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
 if(facade.z>.5){
 vec2 cell=fract(facade.xy);
 float on=step(.74,fract(sin(dot(floor(facade.xy),vec2(12.98,78.23)))*4312.));
 float pane=step(.18,cell.x)*step(.2,cell.y)*step(cell.y,.79);
 outgoingLight=mix(outgoingLight,outgoingLight*.76+nightLights*on*vec3(.66,.33,.10),pane);
 }
 #include <opaque_fragment>`,
    );
};
batch(new T.IcosahedronGeometry(0.55, 0), leaves);
// A single instanced layer keeps the quay and bridge readable from across the bay.
const bulbs = [];
for (let i = 0; i < site.length; i++) {
  const [x, z] = site[i],
    [a, b] = site[(i + 1) % site.length];
  const steps = Math.ceil(Math.hypot(x - a, z - b) / 27);
  for (let j = 0; j < steps; j++)
    box(
      x + ((a - x) * j) / steps,
      z + ((b - z) * j) / steps,
      4.5,
      1.6,
      1.6,
      1.8,
      0xffd88c,
      0,
      0,
      bulbs,
    );
}
for (let u = -880; u < 2100; u += 28)
  box(
    ...bridgePoint(u),
    deck(u) + 9,
    4,
    5,
    2,
    0x9beaff,
    bridgeBearing,
    0,
    bulbs,
  );
for (const u of [-230, 230])
  for (const v of [-18, 18])
    for (let y = 64; y < 176; y += 6)
      box(
        ...bridgePoint(u, v),
        y,
        13,
        11,
        2,
        0xe4faff,
        bridgeBearing,
        0,
        bulbs,
      );
for (let i = 0; i < 48; i++) {
  const a = (i * pi) / 24;
  box(
    -2109 + 51 * Math.cos(a) * Math.cos(1.18),
    -1040 - 51 * Math.cos(a) * Math.sin(1.18),
    61 + 51 * Math.sin(a),
    5,
    5,
    4,
    [0xfa769b, 0x76d2fc, 0xffde96][Math.floor(i / 16)],
    0,
    0,
    bulbs,
  );
}
const portLights = batch(new T.BoxGeometry(), bulbs);
portLights.material.dispose();
portLights.material = new T.MeshBasicMaterial();
let timeOfDay = 0,
  dusk = false,
  night = false;
function lighting() {
  nightLights.value = +dusk;
  hills.forEach((h, i) =>
    h.material.color.set(
      (dusk ? [0xa17886, 0xd89186] : [0xa4bfd4, 0xb9d0e0])[i],
    ),
  );
  if (dusk) sun.position.set(-1750, 545, -385);
  else sun.position.set(800, 1050, -700);
  renderer.shadowMap.needsUpdate = true;
  sun.color.set(dusk ? 0xff9951 : 0xffebc9);
  sun.intensity = dusk ? 2 : 2.2;
  hemi.color.set(dusk ? 0x969ed2 : 0xd9eeff);
  hemi.groundColor.set(dusk ? 0x74639c : 0xa4bdcf);
  hemi.intensity = dusk ? 1.08 : 1.55;
  scene.fog = new T.FogExp2(dusk ? 0xd89080 : 0xc3e2ff, 0.00019);
  document.body.style.background = dusk ? "#ffb887" : "#b9ddff";
  if (night) {
    hills.forEach((h, i) => h.material.color.set([0x16203a, 0x263459][i]));
    sun.position.set(800, 1200, 600);
    sun.color.set(0x8ea9ff);
    sun.intensity = 0.44;
    hemi.color.set(0xa3c2ff);
    hemi.groundColor.set(0x516697);
    hemi.intensity = 0.82;
    scene.fog = new T.FogExp2(0x203559, 0.00017);
    document.body.style.background = "#10233e";
  }
  portLights.visible = dusk;
  scene.getObjectByName("wheel").material.emissive.set(night ? 0xff608e : 0);
  for (const o of [sky, water]) {
    o.material.uniforms.dusk.value = +dusk;
    o.material.uniforms.night.value = +night;
  }
}
lighting();
const dayIcon = $("#light svg").innerHTML;
$("#light").onclick = () => {
  timeOfDay = (timeOfDay + 1) % 3;
  dusk = timeOfDay > 0;
  night = timeOfDay === 2;
  $("#light span").textContent = ["昼間", "夕方", "夜景"][timeOfDay];
  $("#light svg").innerHTML = night
    ? '<path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/>'
    : dusk
      ? '<path d="M2 17h20M5 21h14M6 17a6 6 0 0 1 12 0M12 3v4m-9 2 2 2m14 0 2-2"/>'
      : dayIcon;

  lighting();
  updateWindows();
  garden.setEvening(dusk);
  draw();
};
function size() {
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  cam.aspect = innerWidth / innerHeight;
  cam.fov = cam.aspect < 0.8 ? 62 : 44;
  cam.updateProjectionMatrix();
}
size();
addEventListener("resize", size);
function preset(i) {
  if ($("#composition").value === "current") $("#composition").value = "city";
  let [x, y, z, a, b, h] = [
    [0, 0, 0, 0, 0, 4],
    [580, 217, 195, -290, -220, 57],
    [-830, 200, 290, 0, -241, 94],
    [0, 0, 0, -106, -204, 5],
  ][i];
  if (i === 0) {
    // In pier coordinates u is parallel to the quay, +v faces the mainland.
    // Equal horizontal and vertical camera offsets give a 45 degree depression.
    const u = -212,
      v =
        cam.aspect < 0.8
          ? Math.min(425, 160 + Math.max(0, 800 - innerHeight) * 1.85)
          : 55;
    const f = Math.tan((cam.fov * pi) / 360);
    const distance = Math.max(
      ...site.map(([sx, sz]) => {
        const [du, dv] = rotate(sx, sz, -axis);
        const side = Math.abs(du - u) / (Math.SQRT2 * f * cam.aspect * 0.89);
        const vertical = Math.abs(dv - v) / (2 * f * (dv > v ? 0.54 : 0.77));
        return Math.max(side, vertical) + (dv - v) / 2;
      }),
    );
    [a, b] = rotate(u, v, axis);
    [x, z] = rotate(0, distance, axis);
    y = h + distance;
  }
  if (i === 3) {
    // Leave space for the tools below the site in a portrait web view.
    const vertical = cam.aspect < 1;
    const inset = vertical ? Math.min(190, innerHeight * 0.31) : 0;
    const metresPerPixel = Math.max(
      (vertical ? 860 : 1340) / innerWidth,
      (vertical ? 1320 : 830) / Math.max(235, innerHeight - inset - 150),
    );
    y =
      h + (metresPerPixel * innerHeight) / (2 * Math.tan((cam.fov * pi) / 360));
    // A tiny offset keeps OrbitControls' bearing stable at the pole.
    if (vertical) {
      x = 0.002;
      a += (inset * metresPerPixel) / 2;
    } else z = 0.002;
  }
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;
  controls.target.set(a, h, b);
  cam.position.set(a + x, y, b + z);
  controls.update();
  document
    .querySelectorAll("nav button")
    .forEach((el, n) => el.classList.toggle("on", i === n));
}
preset(0);
document.querySelectorAll("nav button").forEach(
  (el, i) =>
    (el.onclick = () => {
      preset(i);
      panel(null);
    }),
);
let streetIndex = 0;
$("#street").onclick = () => {
  const choices = garden.streetViews;
  if (!choices.length) return;
  const { x, z, u, v } = choices[streetIndex++ % choices.length];
  controls.enableDamping = false;
  controls.update();
  cam.position.set(x, 25, z);
  controls.target.set(x + 90 * u, 6, z + 90 * v);
  controls.update();
  controls.enableDamping = true;
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.remove("on"));
  $("#composition").value = "current";
  panel(null);
  dirty = true;
};
$("#home").onclick = () => {
  preset(0);
  if (!$("#views").hidden) panel(null);
};
$("#about").onclick = () => $("#info").showModal();
function setMapHeading(angle) {
  controls.enableDamping = false;
  controls.update();
  controls.enableDamping = true;
  const offset = cam.position.clone().sub(controls.target);
  const r = Math.hypot(offset.x, offset.z);
  offset.x = r * Math.sin(angle);
  offset.z = r * Math.cos(angle);
  // In an overhead overview, refit the whole pier after changing its bearing.
  // At street scale keep the current point and zoom instead.
  if (r < offset.y * 0.001 && offset.y > 1200) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const u = site.map(([x, z]) => x * c - z * s),
      v = site.map(([x, z]) => x * s + z * c);
    const span = (a) => Math.max(...a) - Math.min(...a);
    const mid = (a) => (Math.max(...a) + Math.min(...a)) / 2;
    const margin = Math.min(190, innerHeight * 0.3);
    const mpp = Math.max(
      span(u) / (innerWidth - 42),
      span(v) / Math.max(230, innerHeight - margin - 140),
    );
    const down = mid(v) + (margin * mpp) / 2;
    controls.target.set(mid(u) * c + down * s, 5, down * c - mid(u) * s);
    offset.y = (mpp * innerHeight) / (2 * Math.tan((cam.fov * pi) / 360));
  }
  cam.position.copy(controls.target).add(offset);
  controls.update();
  document
    .querySelectorAll("nav button")
    .forEach((b) => b.classList.remove("on"));
  dirty = true;
}
$("#north").onclick = () => setMapHeading(0);
$("#shoreAxis").onclick = () => {
  setMapHeading(-axis);
  panel(null);
};
$("#grid").onclick = () => {
  gridVisible.value = !gridVisible.value;
  $("#grid").setAttribute("aria-pressed", gridVisible.value);
  $("#grid span").textContent = gridVisible.value ? "ON" : "OFF";
  dirty = true;
};
function draw() {
  $("#needle").style.transform =
    "rotate(" + controls.getAzimuthalAngle() + "rad)";
  sky.material.uniforms.pitch.value = cam.getWorldDirection(new V()).y;
  sky.material.uniforms.scale.value = Math.tan((cam.fov * pi) / 360);
  renderer.render(scene, cam);
}
let dirty = true;
controls.addEventListener("change", () => (dirty = true));
addEventListener("resize", () => (dirty = true));
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let lastLife = 0,
  lifeTime = 0;
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const moved = controls.update();
  if (
    t - lastLife >= 100 &&
    !moved &&
    !dirty &&
    !reduceMotion.matches &&
    controls.getDistance() < 690 &&
    !document.querySelector("dialog[open]") &&
    !document.body.matches(".editing,.painting")
  ) {
    lifeTime += Math.min(150, t - lastLife) / 1000;
    lastLife = t;
    dirty = garden.tick(lifeTime);
  }
  if (!moved && !dirty) return;
  dirty = false;
  draw();
}
draw();
$("#loading").remove();
requestAnimationFrame(frame);
import { installShare } from "./share.js?v=16";
// Project parcel corners onto both camera axes, including depth in the fit.
function compose(view, compare = false) {
  if (view === "current") return;
  const subject = /^lot-[0-9]+$/.test(view)
    ? plan[Number(view.slice(4))]
    : null;
  const corners = [];
  const heights = [
    86, 14, 24, 134, 32, 94, 32, 30, 18, 155, 52, 114, 40, 20, 24, 115, 52, 156,
    46, 48, 14, 16, 19, 52, 14,
  ];
  for (const p of subject ? [subject] : plan) {
    const [w, d] = dims(p);
    for (const a of [-w / 2, w / 2])
      for (const b of [-d / 2, d / 2]) {
        const [x, z] = rotate(a, b, axis);
        for (const y of [4, heights[p.k] * parcelScale(p)])
          corners.push(new V(x + p.x, y, z + p.z));
      }
  }
  if (!corners.length || view === "all") {
    corners.push(...site.map(([x, z]) => new V(x, 4, z)));
  }
  const low = corners[0].clone(),
    high = low.clone();
  for (const c of corners) {
    low.min(c);
    high.max(c);
  }
  const center = low.add(high).multiplyScalar(0.5);
  const dir = (
    view === "bridge"
      ? new V(-0.83, 0.24, 0.53)
      : new V(0.87, view === "all" ? 0.65 : compare ? 0.228 : 0.3, 0.415)
  ).normalize();
  if (subject) {
    // Look across the entrance from the front corner, following the parcel rotation.
    const [x, z] = rotate(0.32, 1, axis + (subject.q * pi) / 2);
    dir.set(x, subject.k === 22 ? 0.61 : 0.34, z).normalize();
  }
  cam.position.copy(center).add(dir);
  cam.lookAt(center);
  cam.fov = cam.aspect < 1 ? 52 : 39;
  const right = new V(1, 0, 0).applyQuaternion(cam.quaternion),
    up = new V(0, 1, 0).applyQuaternion(cam.quaternion);
  const t = Math.tan((cam.fov * pi) / 360);
  let distance = subject ? 90 : 135;
  for (const c of corners) {
    c.sub(center);
    distance = Math.max(
      distance,
      c.dot(dir) +
        Math.max(
          Math.abs(c.dot(right)) / (cam.aspect * 0.88),
          Math.abs(c.dot(up)) / 0.66,
        ) /
          t,
    );
  }
  cam.position.copy(center).addScaledVector(dir, distance);
  return center;
}
installShare(
  (w, h, view, compare) => {
    const pos = cam.position.clone(),
      rotation = cam.quaternion.clone();
    const panelHeight = compare ? h / 2 : h,
      ratio = renderer.getPixelRatio();
    const frame = document.createElement("canvas");
    frame.width = w;
    frame.height = h;
    const gridBefore = gridVisible.value;
    try {
      gridVisible.value = false;
      renderer.setPixelRatio(1);
      renderer.setSize(w, panelHeight, false);
      cam.aspect = w / panelHeight;
      compose(view, compare);
      cam.updateProjectionMatrix();
      const ctx = frame.getContext("2d");
      if (compare) {
        try {
          models.forEach((m) => (m.visible = false));
          garden.blank(true);
          renderer.shadowMap.needsUpdate = true;
          draw();
          ctx.drawImage(renderer.domElement, 0, 0);
        } finally {
          models.forEach((m) => (m.visible = true));
          garden.blank(false);
          renderer.shadowMap.needsUpdate = true;
        }
      }
      draw();
      ctx.drawImage(renderer.domElement, 0, h - panelHeight);
    } finally {
      cam.position.copy(pos);
      cam.quaternion.copy(rotation);
      gridVisible.value = gridBefore;
      renderer.setPixelRatio(ratio);
      size();
      draw();
    }
    return frame;
  },
  () => encode(plan, garden.snapshot(), site),
  () =>
    [...cam.position.toArray(), ...controls.target.toArray()]
      .map((n) => +n.toFixed(2))
      .join(","),
  () => {
    if (source && !shared && !draft)
      return themes[Number(params.get("sample"))];
    const names = [...new Set(plan.map((p) => labels[p.k]))];
    if (!names.length) return "私の山下ふ頭";
    if (names.length > 5) return "海にひらく、私の山下ふ頭";
    return names.slice(0, 2).join("と") + "のある港";
  },
);
import {
  axis,
  parcelScale,
  dims,
  rotate,
  snap,
  issue,
  local,
  sizes,
} from "./layout.js?v=16";
const storageKey = "moshimachi.yamashita.1";
import { waterfront as buildWaterfront } from "./waterfront.js?v=16";
import { landmark } from "./landmarks.js?v=14";
import { sculpt } from "./architecture.js?v=14";
const labels = [
  "ホテル",
  "公園",
  "商業施設",
  "オフィス",
  "スタジアム",
  "観覧車",
  "水族館",
  "美術館",
  "市場",
  "展望塔",
  "マンション",
  "IR",
  "アリーナ",
  "学校",
  "温室",
  "帆のホテル",
  "音楽堂",
  "旋回タワー",
  "段丘テラス",
  "星空ドーム",
  "海カフェ",
  "噴水広場",
  "野外劇場",
  "灯台",
  "港マルシェ",
];
const history = [],
  models = [];
let plan = source?.plan ?? [],
  selected = 0,
  edit = null,
  auto = true;
try {
  const data = JSON.parse(store.getItem(storageKey));
  if (Array.isArray(data))
    plan = data
      .filter(
        (p) =>
          p &&
          Number.isFinite(p.x) &&
          Number.isFinite(p.z) &&
          Number.isInteger(p.k) &&
          sizes[p.k] &&
          inside(site, p.x, p.z),
      )
      .map((p) => ({ ...p, q: Number.isInteger(p.q) ? p.q : 0 }));
} catch {}

// Build each parcel at its local origin, so moving a preview costs no rebuild.
function parcel(k) {
  seed = 319 + k * 147;
  const start = boxes.length,
    leafStart = leaves.length,
    lights = [];
  const [w, d] = sizes[k];
  const part = (y, a, b, h, c, x = 0, z = 0) => box(x, z, y, a, b, h, c);
  const green = k === 1;
  part(0.04, w, d, 0.38, green ? 0x81b956 : 0xd6cbb6);
  for (const sign of [-1, 1]) {
    part(0.43, w, 3, 0.1, 0xeadabe, 0, sign * (d / 2 - 2));
    part(0.43, 3, d, 0.1, 0xeadabe, sign * (w / 2 - 2));
    for (let j = -1; j <= 1; j += 2) {
      part(0.45, 7, d * 0.32, 0.26, 0x86af54, sign * (w / 2 - 6), j * d * 0.25);
      for (let i = -1; i <= 1; i++)
        tree(
          sign * (w / 2 - 6),
          j * d * 0.25 + i * 7,
          0.75,
          k >= 20 ? 0.66 : 1,
        );
    }
  }
  for (const side of [-1, 1]) {
    const z = side * (d / 2 - 2);
    for (let j = -1; j <= 1; j++) {
      const x = j * (w / 2 - 10);
      part(0.5, 0.36, 0.36, 4, 0x324458, x, z);
      box(x, z, 4.5, 1.6, 1.2, 1.1, 0xffda88, 0, 0, lights);
    }
    for (const sign of [-1, 1]) {
      box(
        sign * (w / 2 - 1),
        0,
        0.51,
        1.15,
        d - 8,
        0.26,
        0xffbe69,
        0,
        0,
        lights,
      );
      part(0.55, 5, 1.4, 0.7, 0xb18058, sign * 11, z);
    }
  }
  if (k >= 20) buildWaterfront(k, box, lights, tree);
  else if (k >= 5) landmark(k, box, lights, tree);
  else if (green) {
    part(0.5, 72, 5, 0.1, 0xffecd1);
    part(0.5, 6, 60, 0.1, 0xffecd1);
    part(0.62, 22, 18, 0.4, 0xfef5d6);
    part(1.04, 20, 16, 0.2, 0x38b9ce);
    for (let i = 0; i < 16; i++) {
      const a = (i * pi) / 8;
      tree(21 * Math.cos(a), 18 * Math.sin(a), 0.65);
    }
  } else if (k === 4) {
    part(0.6, 114, 73, 0.2, 0x4a9c53);
    for (let i = -5; i <= 5; i += 2) part(0.86, 9, 68, 0.1, 0x61b05d, i * 9);
    for (const j of [-1, 1]) {
      part(1.1, 105, 0.65, 0.1, 0xffffff, 0, 34 * j);
      part(1.1, 0.65, 68, 0.1, 0xffffff, 52 * j);
    }
    part(1.1, 0.6, 68, 0.1, 0xffffff);
    for (let i = 0; i < 48; i++) {
      const a = (i * pi) / 24,
        c = Math.cos(a),
        s = Math.sin(a),
        angle = -Math.atan2(s * 60, c * 75);
      for (let n = 0; n < 6; n++)
        box(
          (56 + n * 3) * c,
          (41 + n * 3) * s,
          1 + n * 3,
          5,
          11,
          3.5,
          n % 2 ? 0x3466a5 : 0x5fa4d8,
          angle,
        );
      box(75 * c, 60 * s, 0.6, 5, 11, 20, 0x407395, angle);
      box(78 * c, 63 * s, 0.6, 2, 3, 23, 0xffffff, angle);
      box(
        68 * c,
        53 * s,
        24 + 2 * s * s,
        23,
        2,
        1.2,
        i % 4 === 0 ? 0x63dbff : 0xffecbe,
        angle,
        0,
        lights,
      );
      box(68 * c, 53 * s, 22 + 2 * s * s, 24, 12, 2, 0xfff7ec, angle);
    }
  } else {
    const mall = k === 2,
      hotel = k === 0;
    part(0.6, 51, 39, 9, mall ? 0xbf684f : 0x345974);
    part(2, 52, 40, 5, 0x41758a);
    part(7, 54, 43, 0.8, 0xffecd2);
    part(9, 53, 42, 1.3, 0xfdf6df);
    part(10.4, 48, 39, 0.4, 0x78a353);
    part(4, 17, 7, 0.65, 0xfcdfae, 0, 21);
    for (let i = -4; i <= 4; i++) part(0.6, 0.55, 40, 7, 0xfaf3df, i * 6);
    const floors = mall ? 2 : hotel ? 17 : 29;
    for (let n = 0; n < floors; n++) {
      const w = mall ? 43 : hotel ? 44 - 6 * Math.floor(n / 5) : 32;
      const z = hotel ? -n * 0.32 : 0;
      part(
        11 + n * 4,
        w,
        28,
        4,
        hotel ? 0x5093ad : mall ? 0xbf6344 : 0x316888,
        0,
        z,
      );
      part(
        14 + n * 4,
        w + (hotel ? 3 : 1),
        hotel ? 31 : 29,
        hotel ? 1.18 : 0.57,
        hotel ? 0xfff5da : 0xa9cbd5,
        0,
        z,
      );
      for (let j = -3; j <= 3; j++)
        for (const side of [-1, 1]) {
          if (rand() < 0.29)
            box(
              side * (w / 2 + 0.1),
              z + j * 3.5,
              11.8 + n * 4,
              0.25,
              2,
              1.9,
              0xffcb81,
              0,
              0,
              lights,
            );
          if (rand() < 0.32)
            box(
              (j * w) / 8,
              z + side * 14.1,
              11.8 + n * 4,
              2.6,
              0.25,
              1.9,
              0xffc06c,
              0,
              0,
              lights,
            );
        }
    }
    part(11 + floors * 4, 20, 14, 3, 0xe5e1d6);
    part(14 + floors * 4, 14, 8, 1, 0x83999e);
  }
  const group = new T.Group();
  const solid = batch(new T.BoxGeometry(), boxes.splice(start));
  solid.castShadow = solid.receiveShadow = true;
  // Procedural glazing: mullions and a view-dependent sky tint on glazed stories.
  solid.material.onBeforeCompile = (shader) => {
    shader.uniforms.nightLights = nightLights;
    shader.vertexShader =
      "varying vec3 glazing;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
   vec3 scaleM=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
   glazing=vec3(dot(position.xz,scaleM.xz),instanceMatrix[3].y,float(scaleM.x>15. && scaleM.y==4. && abs(normal.y)<.1));`,
      );
    shader.fragmentShader =
      "varying vec3 glazing;uniform float nightLights;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
    float upright=1.-smoothstep(.05,.3,abs(normal.y));
    float band=1.-smoothstep(.14,.22,abs(fract(glazing.x/4.)-.5));
    outgoingLight+=nightLights*vec3(.27,.126,.035)*(.15+upright*(.32+band*.94));
    if(glazing.z>.5){
     float seam=abs(fract(glazing.x/3.4)-.5);
     float aa=min(fwidth(glazing.x)/3.4,.26);
     float border=1.-smoothstep(.04,.05+aa,seam);
     float slope=clamp(glazing.y/130.,0.,1.);
     float pane=fract(sin(floor(glazing.x/3.4)*8.4+glazing.y)*923.);
     vec3 skyTint=mix(vec3(.48,.76,.91),vec3(.82,.38,.27),nightLights);
     float gleam=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
     outgoingLight*=.72+.28*pane;
     outgoingLight+=skyTint*(.03+.23*slope+.19*gleam)*(1.-.8*nightLights);
     outgoingLight=mix(outgoingLight,vec3(.21,.28,.31),border*.68);
    }
    #include <opaque_fragment>`,
      );
  };
  group.add(
    solid,
    batch(new T.IcosahedronGeometry(0.55, 0), leaves.splice(leafStart)),
  );
  if (k >= 15 && k < 20) sculpt(group, k, dusk);
  if (lights.length) {
    const windows = batch(new T.BoxGeometry(), lights);
    windows.material.dispose();
    windows.material = new T.MeshBasicMaterial();
    windows.name = "lights";
    windows.visible = dusk;
    group.add(windows);
  }
  return group;
}
function orient(group, p) {
  group.position.set(p.x, 4, p.z);
  group.scale.setScalar(parcelScale(p));
  group.rotation.y = -axis - (p.q * pi) / 2;
  group.updateMatrixWorld();
}
function dispose(o) {
  if (!o) return;
  o.removeFromParent();
  o.traverse((m) => {
    if (m.isMesh) {
      m.dispose?.();
      m.geometry.dispose();
      m.material.dispose();
    }
  });
}
function updateWindows() {
  scene.traverse((o) => {
    if (o.name === "lights") o.visible = dusk;
  });
}
function refresh() {
  $("#starter").hidden = !!(
    source ||
    plan.length ||
    garden.count ||
    history.length
  );
  dirty = true;
  renderer.shadowMap.needsUpdate = true;
  const reset = history.at(-1)?.type === "clear";
  $("#undo").disabled = !history.length;
  $("#undo span").textContent = reset ? "クリアを取り消す" : "";
  $("#undo").setAttribute(
    "aria-label",
    reset ? "クリアを取り消す" : "ひとつ戻す",
  );
  $("#clearAll").disabled = !plan.length && !garden.count;
}
function rebuild() {
  const menu = $("#composition");
  const selectedLot = menu.selectedOptions[0]?.parcel;
  const group = $("#subjects");
  group.replaceChildren();
  const numbers = new Map();
  for (const [index, p] of plan.entries()) {
    const count = (numbers.get(p.k) || 0) + 1;
    numbers.set(p.k, count);
    const option = new Option(
      labels[p.k] + (count > 1 ? " " + count : "") + "に寄る",
      "lot-" + index,
    );
    option.parcel = p;
    group.append(option);
    if (p === selectedLot) option.selected = true;
  }
  group.hidden = !plan.length;
  const old = new Map(models.splice(0).map((g) => [g.userData.item, g]));
  for (const p of plan) {
    const group = old.get(p) ?? parcel(p.k);
    old.delete(p);
    group.userData.item = p;
    orient(group, p);
    models.push(group);
    scene.add(group);
  }
  old.forEach(dispose);
  roads();
  garden.rebuild(plan, streetAreas);
  $("#street").hidden = !garden.streetViews.length;
  refresh();
}
// Only lay a street in a shared 16 m gap, never around an isolated lot.
function roads() {
  streetAreas.length = 0;
  const lines = [],
    ends = [];
  for (let i = 0; i < plan.length; i++)
    for (let j = 0; j < i; j++) {
      const p = plan[i],
        o = plan[j];
      if (i === edit?.index || j === edit?.index) continue;
      const [w, d] = dims(p),
        [a, b] = dims(o),
        [u, v] = local(o, p);
      const side =
        Math.abs(v) < 0.1 && Math.abs(Math.abs(u) - (w + a) / 2 - 16) < 0.1;
      if (
        !side &&
        !(Math.abs(u) < 0.1 && Math.abs(Math.abs(v) - (d + b) / 2 - 16) < 0.1)
      )
        continue;
      const len = side ? Math.min(d, b) : Math.min(w, a);
      const [dx, dz] = rotate(
        side ? Math.sign(u) * (w / 2 + 8) : 0,
        side ? 0 : Math.sign(v) * (d / 2 + 8),
        axis,
      );
      const angle = axis + (side ? pi / 2 : 0);
      const x = p.x + dx,
        z = p.z + dz;
      const points = [];
      for (const sign of [-1, 1]) {
        const ux = sign * Math.cos(angle),
          uz = sign * Math.sin(angle);
        const point = [x + (ux * len) / 2, z + (uz * len) / 2];
        const join = [point[0] + ux * 8, point[1] + uz * 8];
        const other = ends.find(
          (e) => Math.hypot(e.join[0] - join[0], e.join[1] - join[1]) < 0.1,
        );
        if (other) {
          other.point.splice(0, 2, ...join);
          point.splice(0, 2, ...join);
          streetAreas.push({ x: join[0], z: join[1], w: 16, d: 16, angle });
        }
        ends.push({ join, point });
        points.push(point);
      }
      streetAreas.push({ x, z, w: len, d: 16, angle });
      lines.push({ type: "road", points });
    }
  garden.setRoads(lines, plan);
}
let brush = "wood",
  painting = null;
const guide = $("#guide");
let navigating = false;
function navigation(enabled) {
  navigating = enabled;
  $("#pan").setAttribute("aria-pressed", enabled);
  $("#pan").textContent = enabled ? "塗る" : "移動";
  controls.touches.ONE = enabled ? 1 : -1;
  controls.mouseButtons.LEFT = enabled ? 2 : -1;
  guide.textContent = enabled
    ? "地図を移動中 ・ 塗るボタンで再開"
    : "一本指で塗る ・ 二本指で拡大";
  $("#fill").disabled = enabled;
}
$("#pan").onclick = () => navigation(!navigating);
$("#radius").oninput = (e) => {
  guide.textContent = "ブラシの直径　" + +e.target.value * 2 + " m";
};
let routeMode = 0,
  bending = false;
function adjustArc() {
  const { radius, valid } = garden.bend(+$("#bend").value / 100);
  guide.textContent = valid
    ? (Number.isFinite(radius)
        ? "半径 R " + radius.toFixed(1) + " m"
        : "直線") + " ・ 左右に動かして調整"
    : "海にはみ出しています";
  $("#arcOk").disabled = !valid;
  dirty = true;
}
function closeArc(save = false) {
  if (!bending) return;
  bending = false;
  const result = garden.finishArc(save);
  document.body.classList.remove("bending");
  guide.textContent = roadHint();
  painted(result);
  dirty = true;
}
$("#bend").oninput = adjustArc;
$("#arcOk").onclick = () => closeArc(true);
$("#arcCancel").onclick = () => closeArc();

const isRoute = () => brush === "road" || brush === "walk";
function roadHint() {
  if (routeMode === 4) return "始点から終点まで引き、半径を調整";
  if (routeMode === 3) return "地図を移動中 ・ 直線か曲線で再開";
  return routeMode === 2
    ? "消したい道をタップ"
    : (brush === "road" ? "道路 16 m" : "遊歩道 8 m") +
        (routeMode ? " ・ 指でなぞる" : " ・ 始点から終点までドラッグ");
}
document.querySelectorAll("#routes button").forEach(
  (btn, i, list) =>
    (btn.onclick = () => {
      routeMode = [0, 1, 4, 2, 3][i];
      navigation(routeMode === 3);
      list.forEach((b, j) => b.setAttribute("aria-pressed", j === i));
      guide.textContent = roadHint();
    }),
);
function selectBrush(b) {
  if (navigating) navigation(false);
  brush = b.dataset.type;
  for (const item of document.querySelectorAll(".paints button")) {
    item.classList.toggle("active", b === item);
    item.setAttribute("aria-pressed", b === item);
  }
  $("#tools").hidden = isRoute();
  $("#routes").hidden = !isRoute();
  if (isRoute()) $("#routes button").click();
  else guide.textContent = b.textContent + "を指で塗る ・ 二本指で拡大";
}
document
  .querySelectorAll(".paints button")
  .forEach((b) => (b.onclick = () => selectBrush(b)));
selectBrush($("[data-type=wood]"));
function painted(saved, undo = false) {
  if (saved === null) return;
  if (!undo) history.push("garden");
  garden.rebuild(plan, streetAreas);
  $("#street").hidden = !garden.streetViews.length;
  refresh();
  syncDraft();
  guide.textContent = saved
    ? isRoute()
      ? roadHint()
      : "矢印でひとつ前の状態に戻せます"
    : "端末の空き容量が足りず保存できません";
}
$("#fill").onclick = () => painted(garden.fill(brush));
$("#landscape").onclick = () => {
  if ($("#garden").hidden) {
    if (cam.position.y < 240) preset(0);
    panel("garden");
  } else panel(null);
};
function paintEnd(cancel = false) {
  if (painting === null) return;
  painting = null;
  const result = garden.end(cancel);
  if (result === "bend") {
    bending = true;
    document.body.classList.add("bending");
    $("#bend").value = 35;
    adjustArc();
    return;
  }
  if (result === null && !cancel)
    guide.textContent = isRoute()
      ? routeMode === 2
        ? "自分で引いた道をタップ"
        : "敷地内で道をもう少し長く引いてください"
      : "山下ふ頭の内側をなぞってください";
  painted(result);
  dirty = true;
}
function panel(id) {
  closeArc();
  paintEnd(true);
  const paint = id === "garden";
  if (paint) {
    navigation(false);
    if (isRoute()) $("#routes button").click();
  }
  controls.touches.ONE = paint ? -1 : 1;
  controls.mouseButtons.LEFT = paint ? -1 : 0;
  document.body.classList.toggle("painting", paint);

  if (edit) cancel();
  for (const [btn, pane] of [
    ["build", "catalog"],
    ["angles", "views"],
    ["landscape", "garden"],
  ]) {
    const active = pane === id;
    $("#" + pane).hidden = !active;
    $("#" + btn).classList.toggle("on", active);
    $("#" + btn).setAttribute("aria-expanded", active);
  }
  document.body.classList.toggle("expanded", !!id);
}
$("#angles").onclick = () => panel($("#views").hidden ? "views" : null);
$("#build").onclick = () => {
  if ($("#catalog").hidden) {
    if (cam.position.y < 310) preset(0);
    panel("catalog");
  } else panel(null);
};
const categories = document.querySelectorAll("#categories button");
categories.forEach((button, j) => (button.onclick = () => choose(j * 5)));
function choose(i) {
  const category = Math.floor(i / 5);
  thumbnails(category);
  categories.forEach((button, j) =>
    button.setAttribute("aria-pressed", j === category),
  );
  document
    .querySelectorAll(".choices button")
    .forEach((button, j) => (button.hidden = Math.floor(j / 5) !== category));
  selected = i;
  document
    .querySelectorAll(".choices button")
    .forEach((b, j) => b.classList.toggle("on", j === i));
  $("#hint").textContent = labels[i] + "を置く場所をタップ";
}
// Generate only the five visible previews. Reuse them across tab switches.
const previewButtons = labels.map((name, k) => {
  const button = document.createElement("button");
  button.onclick = () => choose(k);
  $(".choices").append(button);
  return button;
});
const previewLights = [sun.clone(), hemi.clone()];
function thumbnails(category) {
  if (previewButtons[category * 5].firstChild) return;
  const preview = new T.Scene(),
    camera = new T.PerspectiveCamera(37, 1, 1, 1000);
  preview.add(...previewLights);
  renderer.setPixelRatio(1);
  renderer.setSize(144, 144, false);
  labels.forEach((name, k) => {
    if (Math.floor(k / 5) !== category) return;
    const obj = parcel(k);
    obj.traverse((m) => {
      if (m.name === "lights") m.visible = false;
    });
    preview.add(obj);
    const h = [
        82, 12, 22, 130, 26, 88, 27, 24, 15, 148, 48, 106, 33, 16, 20, 105, 44,
        145, 42, 40, 12, 14, 16, 50, 12,
      ][k],
      r = Math.max(sizes[k][0] * 1.85, h * 1.87);
    camera.position.set(r * 0.48, h * 0.46 + r * 0.59, r * 0.78);
    camera.lookAt(0, h * 0.46, 0);
    renderer.render(preview, camera);
    const button = previewButtons[k];
    button.innerHTML =
      '<img alt="" src="' +
      renderer.domElement.toDataURL() +
      '"><span>' +
      name +
      "</span>";
    dispose(obj);
  });
  size();
  dirty = true;
}
// Only recover the latest clear on reload, never overwrite a newer design.
const recoveryKey = () => prefix() + storageKey + ".lastClear";
try {
  const snapshot = JSON.parse(sessionStorage.getItem(recoveryKey()));
  if (plan.length || garden.count) sessionStorage.removeItem(recoveryKey());
  else if (
    snapshot?.type === "clear" &&
    Array.isArray(snapshot.layers) &&
    Array.isArray(snapshot.plan)
  )
    history.push(snapshot);
} catch {
  /* In-memory undo works even if browser storage is unavailable. */
}
choose(0);
rebuild();
if (source) {
  const view = shared ? snapshotParams.get("view") : params.get("focus");
  if (
    view !== "current" &&
    Array.from($("#composition").options).some((o) => o.value === view)
  )
    $("#composition").value = view;
  if (shared && snapshotParams.has("title")) {
    const title = snapshotParams.get("title").slice(0, 26);
    $("#concept").value = title;
    $("#useTitle").checked = !!title;
    $("#planTitle").textContent = title;
  } else if (!shared)
    $("#planTitle").textContent = themes[Number(params.get("sample"))];
  const period = shared
    ? Number(snapshotParams.get("time"))
    : [0, 1, 2, 0][Number(params.get("sample"))];
  if (period === 1 || period === 2)
    for (let i = 0; i < period; i++) $("#light").click();
  if (reading) {
    const fov = cam.fov;
    let target;
    const pose = (snapshotParams.get("pose") || "").split(",").map(Number);
    if (
      view === "current" &&
      pose.length === 6 &&
      pose.every((n) => Number.isFinite(n) && Math.abs(n) < 6000) &&
      pose[1] > pose[4] &&
      pose[4] >= 0 &&
      pose[4] < 500 &&
      Math.hypot(pose[3], pose[5]) < 1500
    ) {
      cam.position.fromArray(pose);
      target = new V().fromArray(pose, 3);
      $("#composition").value = "current";
    } else target = compose($("#composition").value);
    cam.fov = fov;
    controls.target.copy(target);
    controls.update();
    dirty = true;
  }
}
const canvas = renderer.domElement,
  picker = new T.Raycaster();
function point(e) {
  picker.setFromCamera(
    {
      x: (e.clientX / innerWidth) * 2 - 1,
      y: 1 - (e.clientY / innerHeight) * 2,
    },
    cam,
  );
  const ray = picker.ray;
  if (ray.direction.y >= -0.001) return null;
  const { x, z } = ray.at((4 - ray.origin.y) / ray.direction.y, new V());
  return { x, z };
}
function hit(groups) {
  const hit = picker.intersectObjects(groups, true)[0];
  return hit ? groups.indexOf(hit.object.parent) : -1;
}
$("#focus").onclick = () => {
  const { x, z, k } = edit.p;
  const factor =
    Math.max(1, sizes[k][0] / 108, k === 9 ? 1.4 : 1) * parcelScale(edit.p);
  controls.target.set(x, 5, z);
  cam.position.set(x - 155 * factor, 330 * factor, z + 226 * factor);
  controls.update();
};
const sizeButtons = document.querySelectorAll("#scales button");
for (const b of sizeButtons)
  b.onclick = () => {
    if (!edit) return;
    edit.p.size = b.dataset.scale;
    move(edit.p, false);
  };
function begin(p, index = -1) {
  const group = parcel(p.k);
  const [w, d] = sizes[p.k];
  const base = new T.Mesh(
    new T.BoxGeometry(w + 4, 0.28, d + 4),
    new T.MeshBasicMaterial(),
  );
  base.position.y = 0.25;
  group.add(base);
  group.children[0].castShadow = false;
  group.children[0].material.transparent = true;
  group.children[0].material.opacity = 0.77;
  edit = {
    p: { ...p },
    index,
    group,
    base,
    others: plan.filter((_, i) => i !== index),
  };
  if (index >= 0) models[index].visible = false;
  scene.add(group);
  $("#scales").hidden = p.k === 4;
  $("#delete").hidden = index < 0;
  $("#copy").hidden = index < 0;
  document.body.classList.add("editing");
  roads();
  refresh();
  move(p, index < 0);
}
function move(pos, align = true) {
  const raw = { ...edit.p, x: pos.x, z: pos.z };
  edit.raw = raw;
  let p = align && auto ? snap(raw, edit.others) : raw;
  if (
    p !== raw &&
    issue(p, edit.others, site) &&
    !issue(raw, edit.others, site)
  )
    p = raw;
  edit.p = p;
  for (const b of sizeButtons)
    b.setAttribute("aria-pressed", b.dataset.scale === (p.size || "medium"));
  $("#measure").textContent =
    dims(p)
      .map((v) => +v.toFixed(1))
      .join(" × ") + " m";
  garden.mask(p);
  const error = issue(p, edit.others, site);
  orient(edit.group, p);
  edit.base.material.color.set(error ? 0xff3625 : 0x12dc93);
  edit.group.children[0].material.color.set(error ? 0xff7660 : 0xc2ffe6);
  $("#confirm").disabled = !!error;
  $("#message").textContent =
    error ||
    (p !== raw
      ? "整列しました ・ 間に道路を追加"
      : labels[p.k] + " ・ ドラッグかタップで移動");
  dirty = true;
}
function cancel() {
  if (!edit) return;
  if (edit.index >= 0) models[edit.index].visible = true;
  garden.mask(null);
  dispose(edit.group);
  edit = null;
  document.body.classList.remove("editing");
  roads();
  refresh();
}
function save(next) {
  plan = next;
  rebuild();
  syncDraft();
  try {
    store.setItem(storageKey, JSON.stringify(plan));
  } catch {
    $("#hint").textContent = "この端末には保存できません";
  }
}
function commit(remove) {
  if (!remove && issue(edit.p, edit.others, site)) return;
  const { p, index } = edit,
    next = plan.slice();
  if (remove) next.splice(index, 1);
  else next[index < 0 ? next.length : index] = p;
  history.push(plan);
  cancel();
  save(next);
  choose(p.k);
}
$("#confirm").onclick = () => commit(false);
$("#delete").onclick = () => commit(true);
$("#cancel").onclick = cancel;
const resetDialog = $("#resetDialog");
$("#clearAll").onclick = () => {
  const items = [];
  if (plan.length) items.push("施設" + plan.length + "件と自動生成された道路");
  if (garden.count) items.push("緑地・舗装・手描きの道");
  $("#resetScope").textContent =
    items.join("、") + "を消して、初期の芝生に戻します。";
  resetDialog.showModal();
};
$("#keep").onclick = () => resetDialog.close();
$("#erase").onclick = () => {
  if (!resetDialog.open) return;
  resetDialog.close();
  panel(null);
  const snapshot = { type: "clear", plan, layers: garden.snapshot() };
  history.push(snapshot);
  try {
    sessionStorage.removeItem(recoveryKey());
    sessionStorage.setItem(recoveryKey(), JSON.stringify(snapshot));
  } catch {
    /* Storage quota may be exhausted. */
  }
  garden.replace([]);
  save([]);
};
$("#undo").onclick = () => {
  if (history.length) {
    const last = history.pop();
    if (last === "garden") painted(garden.undo(), true);
    else if (last.type === "clear") {
      garden.replace(last.layers);
      save(last.plan);
      try {
        sessionStorage.removeItem(recoveryKey());
      } catch {}
      choose(selected);
    } else save(last);
  }
};
$("#rotate").onclick = () => {
  edit.p.q = (edit.p.q + 1) % 4;
  move(edit.p, false);
};
$("#copy").onclick = () => {
  const p = edit.p,
    [w, d] = dims(p);
  cancel();
  for (const [u, v] of [
    [w + 16, 0],
    [-w - 16, 0],
    [0, d + 16],
    [0, -d - 16],
  ]) {
    const [x, z] = rotate(u, v, axis),
      copy = { ...p, x: p.x + x, z: p.z + z };
    if (!issue(copy, plan, site)) {
      begin(copy);
      return;
    }
  }
  begin(p);
};
$("#align").onclick = () => {
  auto = !auto;
  $("#align").textContent = auto ? "整列 ON" : "整列 OFF";
  move(edit.raw);
};
// Keep the ground under the gesture fixed even when looking across the bay.
function zoomAt(center, factor) {
  const before = point(center);
  const offset = cam.position.clone().sub(controls.target);
  const radius = offset.length();
  offset.setLength(
    Math.min(
      controls.maxDistance,
      Math.max(controls.minDistance, radius * factor),
    ),
  );
  cam.position.copy(controls.target).add(offset);
  cam.updateMatrixWorld();
  const after = point(center);
  if (
    before &&
    after &&
    Math.hypot(before.x - controls.target.x, before.z - controls.target.z) <
      radius * 2
  ) {
    const delta = new V(before.x - after.x, 0, before.z - after.z);
    controls.target.add(delta);
    cam.position.add(delta);
  }
  controls.update();
  dirty = true;
}
const fingers = new Map();
let pair, quick, lastTap, selectTimer;
// Give a second tap on a building time to start a zoom.
document.addEventListener("pointerdown", () => clearTimeout(selectTimer), true);
function measure() {
  const [a, b] = fingers.values();
  return {
    clientX: (a.clientX + b.clientX) / 2,
    clientY: (a.clientY + b.clientY) / 2,
    span: Math.max(
      12,
      Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
    ),
  };
}
canvas.addEventListener(
  "pointerdown",
  (e) => {
    if (e.pointerType !== "touch") return;
    fingers.set(e.pointerId, e);
    if (fingers.size === 2) {
      pair = { start: measure(), mode: null, moved: new Set() };
      quick = lastTap = null;
    } else if (
      fingers.size === 1 &&
      lastTap &&
      e.timeStamp - lastTap.timeStamp < 320 &&
      Math.hypot(e.clientX - lastTap.clientX, e.clientY - lastTap.clientY) <
        32 &&
      !edit &&
      $("#catalog").hidden &&
      $("#garden").hidden
    ) {
      quick = { origin: e, y: e.clientY, moved: false };
      lastTap = null;
      canvas.setPointerCapture(e.pointerId);
    }
  },
  true,
);
canvas.addEventListener(
  "pointermove",
  (e) => {
    if (!fingers.has(e.pointerId)) return;
    fingers.set(e.pointerId, e);
    if (!quick && !pair) return;
    e.stopImmediatePropagation();
    if (quick) {
      if (Math.abs(e.clientY - quick.origin.clientY) > 5) quick.moved = true;
      if (quick.moved) {
        zoomAt(quick.origin, Math.exp((quick.y - e.clientY) * 0.009));
        quick.y = e.clientY;
      }
      return;
    }
    if (fingers.size !== 2) return;
    const now = measure(),
      prev = pair.start;
    const dx = now.clientX - prev.clientX,
      dy = now.clientY - prev.clientY;
    const spread = Math.abs(now.span - prev.span);
    if (!pair.mode) {
      pair.moved.add(e.pointerId);
      if (pair.moved.size < 2 && spread < 42) return;
      if (Math.max(spread, Math.hypot(dx, dy)) < 8) return;
      pair.mode = spread > 1.4 * Math.hypot(dx, dy) ? "zoom" : "orbit";
    }
    if (pair.mode === "zoom")
      zoomAt((pair.anchor ??= prev), prev.span / now.span);
    else {
      const offset = cam.position.clone().sub(controls.target);
      const r = offset.length(),
        theta = Math.atan2(offset.x, offset.z) - dx * 0.006;
      const phi = Math.max(
        0.000002,
        Math.min(
          controls.maxPolarAngle,
          Math.acos(Math.min(1, offset.y / r)) -
            (dy * 1.95) / Math.min(innerHeight, 760),
        ),
      );
      cam.position.setFromSphericalCoords(r, phi, theta).add(controls.target);
      controls.update();
    }
    pair.start = now;
  },
  true,
);
for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(
    name,
    (e) => {
      if (!fingers.delete(e.pointerId)) return;
      if (quick && !quick.moved && name === "pointerup")
        zoomAt(quick.origin, 0.5);
      lastTap =
        name === "pointerup" &&
        tap &&
        !quick &&
        !pair &&
        e.timeStamp - tap.timeStamp < 300
          ? e
          : null;
      if (!fingers.size) pair = quick = null;
    },
    true,
  );
// Suppress the host web view's gesture recognizer on the map only.
for (const name of ["gesturestart", "gesturechange", "gestureend"])
  canvas.addEventListener(name, (e) => e.preventDefault(), { passive: false });
const pointers = new Set();
let tap, drag;
canvas.addEventListener(
  "pointerdown",
  (e) => {
    pointers.add(e.pointerId);
    if (quick) {
      tap = null;
      return;
    }
    if (!$("#garden").hidden) {
      tap = null;
      if (pointers.size > 1) {
        paintEnd(true);
        return;
      }
      if (!bending && !navigating && e.button === 0) {
        painting = e.pointerId;
        garden.begin(brush, +$("#radius").value, routeMode);
        canvas.setPointerCapture(e.pointerId);
        if (garden.paint(point(e))) dirty = true;
      }
      return;
    }
    tap = pointers.size === 1 && e.button === 0 ? e : null;
    if (!tap) {
      drag = null;
      controls.enabled = true;
      return;
    }
    const pos = point(e);
    if (edit && pos && hit([edit.group]) >= 0) {
      drag = { dx: edit.p.x - pos.x, dz: edit.p.z - pos.z };
      controls.enabled = false;
      canvas.setPointerCapture(e.pointerId);
    }
  },
  true,
);
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId === painting) {
    if (garden.paint(point(e))) dirty = true;
    return;
  }
  if (tap && Math.hypot(tap.clientX - e.clientX, tap.clientY - e.clientY) > 6)
    tap = null;
  if (drag && edit && !tap) {
    const p = point(e);
    if (p) move({ x: p.x + drag.dx, z: p.z + drag.dz });
  }
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(
    event,
    (e) => {
      pointers.delete(e.pointerId);
      if (e.pointerId === painting) {
        if (event === "pointerup" && isRoute() && routeMode !== 2)
          garden.paint(point(e));
        paintEnd(event !== "pointerup");
        return;
      }
      if (
        !reading &&
        event === "pointerup" &&
        tap &&
        tap.pointerId === e.pointerId
      ) {
        const p = point(e);
        if (edit) {
          if (!drag && p) move(p);
        } else {
          const i = hit(models);
          if (i >= 0) {
            const select = () => {
              panel("catalog");
              begin(plan[i], i);
            };
            if (
              e.pointerType === "touch" &&
              $("#catalog").hidden &&
              $("#garden").hidden
            )
              selectTimer = setTimeout(select, 320);
            else select();
          } else if (!$("#catalog").hidden && p && inside(site, p.x, p.z))
            begin({ ...p, k: selected, q: 0 });
          else if (!$("#catalog").hidden)
            $("#hint").textContent = "ふ頭の内側をタップ";
        }
      }
      tap = drag = null;
      controls.enabled = true;
    },
    true,
  );
