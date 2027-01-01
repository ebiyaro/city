import * as T from "./lib.js";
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
controls.enableDamping = true;
controls.screenSpacePanning = false;
controls.maxTargetRadius = 1500;
const sun = new T.DirectionalLight(),
  hemi = new T.HemisphereLight();
scene.add(sun, hemi);
const sky = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  new T.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: { dusk: { value: 0 }, pitch: { value: 0 }, scale: { value: 1 } },
    vertexShader:
      "varying vec2 st;void main(){st=position.xy;gl_Position=vec4(st,1.,1.);}",
    fragmentShader: `varying vec2 st;uniform float dusk,pitch,scale;
 void main(){
 float y=clamp(st.y*scale+pitch,0.,1.);
 vec3 c=mix(mix(vec3(.93,.96,.99),vec3(.15,.59,.94),sqrt(y)),mix(vec3(1.,.79,.59),vec3(.44,.46,.76),sqrt(y)),dusk);
 gl_FragColor=vec4(c,1.);}`,
  }),
);
sky.frustumCulled = false;
sky.renderOrder = -100;
scene.add(sky);
const water = new T.Mesh(
  new T.PlaneGeometry(32000, 32000),
  new T.ShaderMaterial({
    uniforms: { dusk: { value: 0 }, time: { value: 0 } },
    vertexShader: `varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 p;uniform float dusk,time;
 float hash(vec2 v){vec3 a=fract(v.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
 float wave(vec2 v){vec2 i=floor(v),u=fract(v);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 void main(){
 vec3 v=cameraPosition-p;float d=length(v);v/=d;
 vec2 q=p.xz*vec2(.06,.42);
 float n=wave(q+time*.25)*.65+wave(q*2.6-time*.31)*.35;
 float sun=pow(max(0.,dot(normalize(v.xz),vec2(.72,.694))),25.);
 vec3 base=mix(vec3(.04,.38,.57),vec3(.115,.65,.725),wave(p.xz*.002));
 base=mix(base,vec3(.23,.4,.58),dusk*.85);
 base+=.13*(n-.5)+sun*vec3(.13,.105,.05);
 base+=smoothstep(.865-.11*sun,.98-.08*sun,n)*.67*vec3(1.,.92,.76);
 gl_FragColor=vec4(mix(base,mix(vec3(.93,.96,.99),vec3(1.,.79,.59),dusk),smoothstep(800.,11200.,d)),1.);}`,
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
const ground = slab(site, 0xe4d7bb, 4, 1.1);
// A fine aggregate texture follows the ground in world units.
ground.material.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec2 worldXY;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n worldXY=position.xy;",
    );
  shader.fragmentShader =
    "varying vec2 worldXY;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 vec2 xy=worldXY;
 float grain=fract(sin(dot(floor(xy*.8),vec2(7.32,28.13)))*465.6);
 diffuseColor.rgb*=.95+.035*grain+.026*sin(xy.x*.06)*sin(xy.y*.058)+.022*sin(xy.x*.016+xy.y*.017);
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
function tree(x, z, y = 3) {
  const size = 6 + rand() * 6;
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
for (let i = 0; i < 65; i++) {
  let x = -1200 + i * 9,
    z = -234 + i * 6.1;
  line(x, z, x + 10, z + 7, 3.1, 77, 0.45, 0x97bf65);
  for (let j of [-27, 20]) tree(x - j * 0.55, z + j, 3.6);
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
ship(-825, -29, 160, -0.58, 0x172a38);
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
for (let s of [-1, 1]) {
  let x = 1280 + s * 230,
    z = -965 + s * 100;
  for (let k of [-1, 1]) box(x, z + 18 * k, 0, 12, 10, 176, 0xfafcff);
  for (let y of [56, 144, 167]) box(x, z - 1, y, 12, 48, 9, 0xf8fbff);
  for (let i = -9; i <= 9; i++)
    if (i) {
      let dx = i * 23,
        dz = i * 10,
        h = 103 - Math.abs(i) * 4;
      box(
        x + dx / 2,
        z + dz / 2,
        59 + h / 2 - 0.7,
        Math.hypot(dx, dz, h),
        1.4,
        1.4,
        0xffffff,
        -0.41,
        Math.atan2(-h, i * 25),
      );
    }
}
line(360, -1365, 2430, -465, 53, 35, 9, 0xf3f8ff);
for (let i of [-8, -7, -6, -5, 5, 6, 7, 8, 9, 10, 11])
  box(1280 + i * 100, -965 + i * 43.48, 0, 10, 22, 54, 0xccd9da);
function batch(g, list) {
  const o = new T.InstancedMesh(g, mat(0xffffff), list.length);
  list.forEach(([m, c], i) => {
    o.setMatrixAt(i, m);
    o.setColorAt(i, c);
  });
  scene.add(o);
}
batch(new T.BoxGeometry(), boxes);
batch(new T.IcosahedronGeometry(0.55, 0), leaves);
let dusk = false;
function lighting() {
  sun.position.set(800, dusk ? 360 : 1050, -700);
  sun.color.set(dusk ? 0xffad70 : 0xffebc9);
  sun.intensity = dusk ? 2 : 2.2;
  hemi.color.set(dusk ? 0xffdfdc : 0xd9eeff);
  hemi.groundColor.set(dusk ? 0x74639c : 0xa4bdcf);
  hemi.intensity = dusk ? 1.25 : 1.55;
  scene.fog = new T.FogExp2(dusk ? 0xffc69b : 0xc3e2ff, 0.00019);
  document.body.style.background = dusk ? "#ffb887" : "#b9ddff";
  for (let o of [sky, water]) o.material.uniforms.dusk.value = +dusk;
}
lighting();
$("#light").onclick = () => {
  dusk = !dusk;
  lighting();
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
  const dist = Math.max(1.16, 0.73 / cam.aspect);
  let [x, y, z, a, b, h] = [
    [765 * dist, 1160 * dist, 550 * dist, -68, -144, 5],
    [580, 217, 195, -290, -220, 57],
    [-830, 200, 290, 0, -241, 94],
  ][i];
  controls.target.set(a, h, b);
  cam.position.set(a + x, y, b + z);
  controls.update();
  document
    .querySelectorAll("nav button")
    .forEach((el, n) => el.classList.toggle("on", i === n));
}
preset(1);
document
  .querySelectorAll("nav button")
  .forEach((el, i) => (el.onclick = () => preset(i)));
$("#home").onclick = () => preset(0);
$("#about").onclick = () => $("#info").showModal();
function draw() {
  sky.material.uniforms.pitch.value = cam.getWorldDirection(new V()).y;
  sky.material.uniforms.scale.value = Math.tan((cam.fov * pi) / 360);
  renderer.render(scene, cam);
}
let dirty = true;
controls.addEventListener("change", () => (dirty = true));
addEventListener("resize", () => (dirty = true));
function frame(t) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const moved = controls.update();
  if (!moved && !dirty) return;
  dirty = false;
  draw();
}
draw();
$("#loading").remove();
requestAnimationFrame(frame);
$("#shoot").onclick = () => {
  draw();
  const output = document.createElement("canvas");
  output.width = renderer.domElement.width;
  output.height = renderer.domElement.height;
  const ctx = output.getContext("2d");
  ctx.drawImage(renderer.domElement, 0, 0);
  const unit = Math.max(10, output.width * 0.012);
  ctx.fillStyle = "#102f47bf";
  ctx.fillRect(0, output.height - 2.4 * unit, output.width, 2.4 * unit);
  ctx.font = unit + "px sans-serif";
  ctx.fillStyle = "white";
  ctx.fillText(
    "もしマチ   /   © OpenStreetMap contributors  ·  国土交通省 PLATEAU・国土数値情報",
    unit,
    output.height - 0.8 * unit,
    output.width - 2 * unit,
  );
  output.toBlob((blob) => {
    if (!blob) return;
    const file = new File([blob], "moshimachi.png", { type: "image/png" });
    const url = URL.createObjectURL(file);
    $("img").src = url;
    $("#photo").onclose = () => URL.revokeObjectURL(url);
    $("#photo").showModal();
    $("#save").onclick = async () => {
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: "もしマチ 横浜・山下ふ頭",
          });
          return;
        } catch (e) {
          if (e.name === "AbortError") return;
        }
      }
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
    };
  });
};
