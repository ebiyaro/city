export const service = "https://ebiyaro.github.io/city/moshi/";
export function description(concept, amount, target = service) {
  const budget = amount
    ? "作者の想定事業費 " + Number(amount).toLocaleString("ja-JP") + "億円"
    : "";
  const text = [
    concept || "私なら、山下ふ頭をこう変える。",
    budget,
    target === service
      ? "あなたならどんな街にする？"
      : "この案、あなたならどう変える？",
    "もしマチ｜非公式の個人構想",
    "#もしマチ #山下ふ頭",
  ]
    .filter(Boolean)
    .join("\n");
  const intent = new URL("https://x.com/intent/post");
  intent.searchParams.set("text", text);
  intent.searchParams.set("url", target);
  return { budget, caption: text + "\n" + target, href: intent.href };
}
function drawCard(ctx, base, concept, budget, logo) {
  const { width: w, height: h } = base;
  ctx.drawImage(base, 0, 0);
  const u = Math.min(w / 1080, h / 840);
  const pad = 48 * u;
  const font = (n, weight = 700) => {
    ctx.font = weight + " " + n * u + "px system-ui, sans-serif";
  };
  const gradient = ctx.createLinearGradient(
    0,
    h - ((concept ? 195 : 70) + (budget ? 80 : 0)) * u,
    0,
    h,
  );
  gradient.addColorStop(0, "rgba(5,18,36,0)");
  gradient.addColorStop(1, "rgba(5,18,36,.96)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  if (logo) {
    ctx.fillStyle = "rgba(255,255,255,.96)";
    ctx.beginPath();
    ctx.roundRect(pad, pad, 248 * u, 80 * u, 40 * u);
    ctx.fill();
    font(46, 950);
    ctx.fillStyle = "#112e44";
    ctx.fillText("もし", pad + 31 * u, pad + 56 * u);
    ctx.fillStyle = "#f66731";
    ctx.fillText("マチ", pad + 121 * u, pad + 56 * u);
  }
  ctx.fillStyle = "white";
  font(24, 600);
  ctx.fillText("山下ふ頭｜非公式・個人の構想", pad, h - 28 * u);
  font(17, 500);
  ctx.textAlign = "right";
  ctx.fillText(
    "© OpenStreetMap contributors  ·  国土交通省 PLATEAU・国土数値情報を加工",
    w - pad,
    h - 28 * u,
    w - 2 * pad - 390 * u,
  );
  ctx.textAlign = "left";
  let y = h - 81 * u;
  if (budget) {
    font(32);
    ctx.fillStyle = "#ffe1ae";
    ctx.fillText(budget, pad, y);
    y -= 58 * u;
  }
  if (concept) {
    ctx.fillStyle = "white";
    for (let size = 64; size >= 34; size -= 2) {
      font(size, 850);
      if (ctx.measureText(concept).width <= w - 2 * pad) break;
    }
    ctx.fillText(concept, pad, y, w - 2 * pad);
  }
}
export function installShare(capture, encode, suggest) {
  const $ = (s) => document.querySelector(s);
  const modal = $("#photo"),
    picture = $("#photo img"),
    status = $("#result"),
    concept = $("#concept"),
    amount = $("#amount");
  const out = document.createElement("canvas");
  const context = out.getContext("2d");
  let target,
    generation = 0,
    base,
    file,
    url,
    seq = 0,
    timer,
    caption,
    screen;
  const native = $("#native"),
    link = $("#xpost"),
    download = $("#download");
  native.hidden = !(navigator.share && navigator.canShare);
  function ready(value) {
    native.disabled = download.disabled = !value;
  }
  function render(reframe = false) {
    clearTimeout(timer);
    const id = ++seq;
    ready(false);
    if (reframe) {
      const [w, h] = { portrait: [1080, 1350], wide: [1600, 900], screen }[
        $("#format").value
      ];
      base = capture(w, h, $("#composition").value);
      out.width = w;
      out.height = h;
    }
    const title = $("#useTitle").checked
      ? concept.value.trim() || concept.placeholder
      : "";
    const data = description(title, amount.value, target);
    caption = data.caption;
    $("#postText").value = caption;
    link.href = data.href;
    drawCard(context, base, title, data.budget, $("#logo").checked);
    status.textContent = "画像を作成中…";
    timer = setTimeout(
      () =>
        out.toBlob((blob) => {
          if (id !== seq) return;
          if (!blob) {
            status.textContent =
              "画像を作成できませんでした。比率を変更してください。";
            return;
          }
          if (url) URL.revokeObjectURL(url);
          file = new File([blob], "moshimachi-yokohama.png", {
            type: "image/png",
          });
          url = URL.createObjectURL(file);
          picture.src = url;
          native.hidden = !(
            navigator.share && navigator.canShare?.({ files: [file] })
          );
          ready(true);
          status.textContent = out.width + " × " + out.height + " px  ·  PNG";
        }, "image/png"),
      90,
    );
  }
  $("#shoot").onclick = async () => {
    const id = ++generation;
    ready(false);
    $("#shoot").disabled = true;
    try {
      target = service + "?v=13#p=" + (await encode());
    } catch {
      target = service;
    } finally {
      $("#shoot").disabled = false;
    }
    if (id !== generation) return;
    concept.placeholder = suggest();
    $("#copyPlan").hidden = target === service;
    $("#linkNote").textContent =
      target === service
        ? "案が大きいか、圧縮に対応していません。投稿にはサイトURLのみ入ります。"
        : "URLで施設・道・緑地を復元できます。題名と金額は含みません。";

    const ratio = innerWidth / innerHeight;
    screen =
      ratio >= 1
        ? [1800, Math.round(1800 / ratio)]
        : [Math.round(1800 * ratio), 1800];
    modal.showModal();
    modal.scrollTop = 0;
    render(true);
  };
  modal.onclose = () => {
    seq++;
    clearTimeout(timer);
    if (url) URL.revokeObjectURL(url);
    picture.removeAttribute("src");
    url = file = base = null;
    out.width = out.height = 1;
  };
  $("#copyPlan").onclick = async () => {
    try {
      await navigator.clipboard.writeText(target);
      $("#linkNote").textContent = "案のURLをコピーしました";
    } catch {
      window.prompt("案のURLをコピーしてください", target);
    }
  };
  $("#composition").onchange = $("#format").onchange = () => render(true);
  $("#useTitle").onchange =
    concept.oninput =
    $("#logo").onchange =
      () => render();
  amount.oninput = () => {
    amount.value = amount.value
      .normalize("NFKC")
      .replace(/[^0-9]/g, "")
      .slice(0, 9);
    render();
  };
  native.onclick = async () => {
    const payload = { files: [file], text: caption };
    try {
      if (!navigator.canShare(payload)) {
        status.textContent = "本文をコピーしてから、画像を共有してください。";
        await navigator.share({ files: [file] });
      } else await navigator.share(payload);
    } catch (e) {
      if (e.name !== "AbortError")
        status.textContent = "画像を保存し、下のX投稿ボタンをご利用ください。";
    }
  };
  download.onclick = () => {
    const a = document.createElement("a");
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    status.textContent = "iPhoneでは画像の長押しでも保存できます。";
  };
  $("#copyText").onclick = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      status.textContent = "投稿文とURLをコピーしました";
    } catch {
      $("#postText").focus();
      $("#postText").select();
      status.textContent = "選択した投稿文をコピーしてください";
    }
  };
}
