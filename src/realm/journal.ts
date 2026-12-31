import { favor } from "./favors";
import type { Journey } from "./journey";
import { routes } from "../game/routes";
import { names } from "./kingdom";
import {
  chapterTitle,
  jobTitle,
  pages,
  transmissions,
  objective,
  questLabel,
} from "./story";
import { REALISM_CONFIG as cfg } from "../realism";
export function journal(g: Journey, mode: string) {
  const b = g.data.story,
    q = pages[b.index],
    step = objective(g),
    r = routes[b.index];
  const offer = mode === "offer",
    depart = mode === "depart";
  const button = (cmd: string, text: string, chosen = false) =>
    `<button data-do="${cmd}" class="${chosen ? "chosen" : ""}">${text}</button>`;
  const archive = pages
    .slice(0, b.index)
    .map(
      (p, i) =>
        `<details><summary>${names[p.city]} &nbsp; / &nbsp; ${routes[i].name}</summary><p>${p.discovery}</p></details>`,
    )
    .reverse()
    .join("");
  const local = favor(g);
  const side = local
    ? `<p class="sideTask">Local request · ${local.description}. ${b.tracking && q ? "Use Free roam to follow this request." : ""}</p>`
    : g.data.delivery >= 0
      ? `<p class="sideTask">Letter · Deliver to the palace terrace in ${names[g.data.delivery]}.</p>`
      : "";
  const subtitle = step ? questLabel(g) : "The islands rise";
  return `<section class="panel chronicle">
 <div class="realmLabel">THE NINTH BELL &nbsp; / &nbsp; ${chapterTitle(b)}</div>
 <h1>${r?.name ?? "Homecoming"}</h1>
 ${
   q
     ? `<h3>${jobTitle(g, q)} &nbsp; / &nbsp; ${names[q.city]}</h3>
 <blockquote>${depart || b.away || step?.kind === "depart" ? transmissions[b.index] : b.taken || offer ? q.line : b.index ? pages[b.index - 1].discovery : "Every dawn, the Nine Isles ring their bells to keep the sky engines in time. This morning only eight answered. The keeper of the ninth bell is missing."}</blockquote>
 <div class="nextTask"><b>◇</b> ${depart ? r.brief : offer ? { guardian: "Defeat the court Guardian", beasts: "Clear the marked creatures", patrol: "Stop the patrol drone", drone: "Disable the rooftop drone", sentinel: "Defeat the rooftop sentinel", seal: "Recover the sky seal", relay: "Reach the palace terrace" }[q.task] : subtitle}</div>
 <p>${depart ? "Tap Grapple to attach or release here. Pause to return to the city. The journal keeps your last checkpoint." : b.away ? "Your expedition checkpoint is saved." : "Expedition reward &nbsp; +" + cfg.life.reward + " XP &nbsp; · &nbsp; " + (b.index ? r.focus : "Restore flight beyond the city")}</p>`
     : `<blockquote>${pages.at(-1)!.discovery}</blockquote><p>Explore the isles, deliver letters and help residents with their remaining requests.</p>`
 }
 ${side}
 <div class="twins">${offer ? button("accept", "Accept request", true) : depart ? button("embark", b.away ? "Resume expedition" : "Begin expedition", true) : q ? button("toggleQuest", b.tracking ? "Free roam" : "Track story", true) : ""}${mode === "journal" && b.away ? button("embark", "Resume expedition") : ""}${!offer && !depart ? button("pause", "City map") : ""}${button("roam", offer ? "Later" : "Back")}</div>
 ${mode === "journal" && archive ? '<div class="past"><h3>Recovered signals</h3>' + archive + "</div>" : ""}</section>`;
}
