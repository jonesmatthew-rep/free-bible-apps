// The welcome email for news sign-ups (Davar's course-complete screen).
// It thanks the person and gives a free sample lesson from what comes next: Genesis 1:6.
// Every Hebrew line below matches Davar's lessons, which were checked against the Westminster Leningrad Codex.
// To change the wording, edit WELCOME below; the HTML and plain-text versions are both built from it.

const DAVAR = "https://davarhebrew.app";
const SITE = "https://wordandlamp.app";

export const WELCOME = {
  subject: "Kol hakavod! Your free next lesson: Genesis 1:6",
  preheader: "You can read Genesis 1:1–5 in Hebrew. Three new words unlock verse 6.",
  greeting: "כָּל הַכָּבוֹד",
  greetingSub: "kol hakavod · well done",
  intro: [
    "Thank you for signing up. You finished Davar, which means you can read the first five verses of the Bible in Hebrew. Most people who start never get that far.",
    "As a thank-you, here's a free sample lesson from what comes next: Genesis 1:6, the second day of creation."
  ],
  words: [
    { h: "רָקִיעַ", t: "rakia", en: "expanse, the dome of the sky" },
    { h: "בְּתוֹךְ", t: "betokh", en: "in the middle of" },
    { h: "מַבְדִּיל", t: "mavdil", en: "separating (you know its cousin וַיַּבְדֵּל, “and he separated,” from verse 4)" }
  ],
  helpers: [
    { h: "וִיהִי", t: "vihi", en: "“and let it be”: וְ “and” joined to יְהִי, which you met in “Let there be light”" },
    { h: "לָמָיִם", t: "lamayim", en: "“and water”: in בֵּין … לְ, “between … and …,” the little לְ does the work of “and”" }
  ],
  verse: {
    h: "וַיֹּאמֶר אֱלֹהִים יְהִי רָקִיעַ בְּתוֹךְ הַמָּיִם וִיהִי מַבְדִּיל בֵּין מַיִם לָמָיִם",
    t: "vayomer elohim yehi rakia betokh hamayim, vihi mavdil bein mayim lamayim",
    en: "And God said, “Let there be an expanse in the midst of the waters, and let it separate the waters from the waters.”",
    ref: "Genesis 1:6"
  },
  known: "You already know וַיֹּאמֶר אֱלֹהִים (and God said), יְהִי (let there be), הַמָּיִם (the waters), and בֵּין (between). Two small helpers cover the rest:",
  next: "Davar's next lessons walk through the rest of Genesis 1 and the seventh day (Genesis 2:1–3). You'll get one short email when they're ready. Until then, a few minutes of Review a day keeps every word you've learned.",
  button: { label: "Open Davar", href: DAVAR + "/#review" },
  more: { lead: "One more free app, if you teach:", name: "Bible Lesson Manager", href: "https://biblelesson.app", text: "plans Bible studies and weekly lessons, with a Teach Mode your class follows on their phones." },
  signoff: "Reply any time. A real person reads every reply.",
  from: "Word and Lamp",
  why: "You're getting this because you asked for news on Davar's course-complete screen. We send an email only when there's something new.",
};

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Hebrew inside an English sentence: wrap each run so it shows right-to-left in a bigger serif.
const heb = s => esc(s).replace(/([֐-׿][֐-׿\s־]*[֐-׿]|[֐-׿])/g,
  '<span dir="rtl" lang="he" style="font-family:\'Times New Roman\',serif;font-size:1.15em">$1</span>');

export function welcomeEmail(unsubUrl) {
  const W = WELCOME;
  const text = [
    `${W.greeting} (${W.greetingSub})`, "",
    ...W.intro.flatMap(p => [p, ""]),
    "THREE NEW WORDS",
    ...W.words.map(w => `${w.h}  ${w.t}: ${w.en}`), "",
    "NOW READ IT",
    `Try reading this aloud before you look at the English:`, "",
    W.verse.h, W.verse.t, "",
    W.known,
    ...W.helpers.map(w => `${w.h}  ${w.t}: ${w.en}`), "",
    `${W.verse.en} (${W.verse.ref})`, "",
    W.next, "",
    `${W.button.label}: ${W.button.href}`, "",
    `${W.more.lead} ${W.more.name} (${W.more.href}) ${W.more.text}`, "",
    W.signoff, "",
    `${W.from} · free Bible apps · ${SITE}`,
    W.why,
    `Unsubscribe: ${unsubUrl}`
  ].join("\n");

  const wordRow = w => `<tr>
    <td dir="rtl" lang="he" style="padding:10px 12px;border-top:1px solid #D3DBE6;font-family:'Times New Roman',serif;font-size:28px;line-height:1.3;color:#1F6F66;white-space:nowrap;text-align:right">${esc(w.h)}</td>
    <td style="padding:10px 12px;border-top:1px solid #D3DBE6;font-size:16px;line-height:1.45"><b>${esc(w.t)}</b><br><span style="color:#536079">${heb(w.en)}</span></td></tr>`;
  const p = s => `<p style="margin:0 0 16px">${heb(s)}</p>`;
  const h2 = s => `<h2 style="margin:28px 0 10px;font-family:Georgia,serif;font-weight:normal;font-size:21px;color:#14213A">${esc(s)}</h2>`;

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(W.subject)}</title></head>
<body style="margin:0;padding:0;background:#EDF1F6">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(W.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EDF1F6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #D3DBE6;border-radius:14px">
<tr><td style="padding:28px 28px 8px;font-family:Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;color:#14213A">
  <p style="margin:0 0 18px"><img src="${DAVAR}/icons/icon-192.png" width="48" height="48" alt="Davar" style="border-radius:12px;vertical-align:middle"> <span style="vertical-align:middle;color:#536079;font-size:15px">&nbsp;Davar · from ${esc(W.from)}</span></p>
  <p dir="rtl" lang="he" style="margin:0;text-align:center;font-family:'Times New Roman',serif;font-size:40px;line-height:1.3;color:#14213A">${esc(W.greeting)}</p>
  <p style="margin:0 0 22px;text-align:center;color:#536079;font-style:italic">${esc(W.greetingSub)}</p>
  ${W.intro.map(p).join("")}
  ${h2("Three new words")}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${W.words.map(wordRow).join("")}</table>
  ${h2("Now read it")}
  ${p("Try reading it aloud before you look at the English.")}
  <div style="background:#DCEBE7;border-radius:12px;padding:18px 16px;margin:0 0 16px">
    <p dir="rtl" lang="he" style="margin:0 0 10px;font-family:'Times New Roman',serif;font-size:27px;line-height:1.7;color:#14213A;text-align:right">${esc(W.verse.h)}</p>
    <p style="margin:0;color:#1F6F66;font-style:italic">${esc(W.verse.t)}</p>
  </div>
  ${p(W.known)}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px">${W.helpers.map(wordRow).join("")}</table>
  <p style="margin:0 0 16px;padding:12px 16px;border-left:4px solid #F2B632;background:#FBF6E8"><b>The English:</b> ${esc(W.verse.en)} <span style="color:#536079">(${esc(W.verse.ref)})</span></p>
  ${h2("What's next")}
  ${p(W.next)}
  <p style="margin:22px 0 26px;text-align:center"><a href="${W.button.href}" style="display:inline-block;background:#F2B632;color:#231A02;text-decoration:none;font-weight:bold;padding:13px 26px;border-radius:10px">${esc(W.button.label)}</a></p>
  <p style="margin:0 0 16px">${esc(W.more.lead)} <a href="${W.more.href}" style="color:#1B4F9C">${esc(W.more.name)}</a> ${esc(W.more.text)}</p>
  <p style="margin:0 0 4px">${esc(W.signoff)}</p>
  <p style="margin:0 0 24px;font-family:Georgia,serif;font-size:18px">${esc(W.from)}</p>
</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px"><tr><td style="padding:16px 28px;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.5;color:#536079;text-align:center">
  <a href="${SITE}" style="color:#536079">${esc(W.from)}</a> · free Bible apps<br>${esc(W.why)}<br><a href="${esc(unsubUrl)}" style="color:#536079">Unsubscribe</a>
</td></tr></table>
</td></tr></table></body></html>`;
  return { subject: W.subject, text, html };
}
