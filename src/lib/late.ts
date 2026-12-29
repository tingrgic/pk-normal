/**
 * Parts of the site that load later. Every new version of the site removes the files of the one before, so a page
 * that has been open since then asks for something that is gone. The line can be down as well.
 */

/** Marks, in this tab, a version that has already been replaced: a stubborn cache must not send us in circles. */
const REPLACED = "pk-normal-replaced";
/** What has already failed on this page. Some browsers go on failing then, without asking the server again. */
const failed = new Set<string>();

/** The page as the server has it now, or nothing when there is no answer. */
async function served() {
  try {
    const answer = await Promise.race([
      fetch(location.pathname, { cache: "no-store" }),
      new Promise<undefined>((resolve) => setTimeout(resolve, 8000)),
    ]);
    return answer?.ok ? await answer.text() : "";
  } catch {
    return "";
  }
}

async function outdated() {
  const site = document.getElementById("root")?.dataset.site;
  const page = site ? await served() : "";
  if (!site || !page.includes("data-site=") || page.includes(site)) return false;
  try {
    if (sessionStorage.getItem(REPLACED) === site) return false;
    sessionStorage.setItem(REPLACED, site);
    return true;
  } catch {
    // Without storage a game in progress lives only on this page, so the page must stay.
    return false;
  }
}

function reload() {
  location.reload();
  return new Promise<never>(() => {});
}

/** Takes a fresh page, but only when the server answers: offline that would take away the one that is still here. */
export async function startOver() {
  if (await served()) await reload();
}

/**
 * Loads a part. When it is gone because a newer version is out, the visitor moves to that version, #part included.
 * What fails a second time needs a fresh page. So does a part with a stylesheet of its own from the first failure on:
 * the stylesheet is asked for only once, and without it the part would come out bare.
 */
export async function late<T>(name: string, load: () => Promise<T>, styled = false): Promise<T> {
  const again = failed.has(name);
  try {
    if (again && styled) throw Error(name + " needs a fresh page");
    return await load();
  } catch (error) {
    failed.add(name);
    if (again) await startOver();
    else if (await outdated()) await reload();
    throw error;
  }
}
