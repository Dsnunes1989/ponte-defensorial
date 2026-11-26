// Suíte de navegador offline. Os documentos são entregues em memória.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {chromium, devices} = require("playwright");
const root = __dirname;
const html = fs.readFileSync(path.join(root, "site/index.html"), "utf8");
const headers = Object.fromEntries(fs.readFileSync(path.join(root, "site/_headers"), "utf8").trim().split(/\r?\n/).slice(1).map(line => {
  const i = line.indexOf(":");
  return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
}));
const states = JSON.parse(fs.readFileSync(path.join(root, "contatos-publicos.json"), "utf8"));
const templates = JSON.parse(fs.readFileSync(path.join(root, "modelos.json"), "utf8"));
const url = "https://ponte.test/";
const publicDirectory = "https://www.condege.org.br/portal/servicos/1027/peticionamento-integrado/";
async function main() {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_PATH || undefined});
  try {
    const ctx = await browser.newContext({viewport:{width:1440,height:1000}, permissions:["clipboard-read","clipboard-write"], serviceWorkers:"block"});
    const outbound = [], errors = [];
    await ctx.route("**/*", async route => {
      if (route.request().url() === url) return route.fulfill({status:200, contentType:"text/html; charset=utf-8", headers, body:html});
      outbound.push(route.request().url());
      return route.abort();
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(4500);
    page.on("pageerror", e => errors.push(String(e)));
    page.on("console", m => { if (m.type()==="error") errors.push(m.text()); });
    const loc = id => page.locator("#" + id);
    const setPurpose = key => loc("purpose").selectOption(key);
    const checks = page.locator("#contacts input");
    const providerIds = ["open-mail","open-gmail","open-outlook"];
    const links = () => Promise.all(providerIds.map(id => loc(id).getAttribute("href")));
    await page.goto(url);
    assert.equal(await loc("purpose").inputValue(),"copia");
    assert.equal(await loc("dest").locator("option").count(),28);
    assert.equal(await loc("copy-all").isDisabled(),true);
    for (const s of states) {
      await loc("dest").selectOption(s.uf);
      for (const p of Object.keys(templates)) {
        await setPurpose(p);
        const direct = s.contacts.filter(c => c.purposes.includes(p));
        const allEmails = [...s.contacts.map(c=>c.email), ...s.integrated.emails];
        const cards = loc("contacts").locator(".candidate");
        assert.equal(await checks.count(),allEmails.length);
        const shown = await cards.locator(".contact-mail").allTextContents();
        assert.deepEqual([...shown].sort(),[...allEmails].sort());
        const sources = await cards.locator(".source").evaluateAll(links=>links.map(a=>a.href));
        shown.forEach((mail,index)=>{
          assert.equal(sources[index],s.contacts.find(c=>c.email===mail)?.source || s.integrated.source || publicDirectory);
        });
        const rec = direct.length === 1 ? direct : direct.filter(c=>c.recommend.includes(p));
        const expected = direct.length ? (rec.length === 1 ? rec[0].email : "") :
          (s.orientationEmail || (s.integrated.emails.length === 1 ? s.integrated.emails[0] : ""));
        const marked = await loc("contacts").locator("input:checked").count();
        assert.equal(marked,expected ? 1 : 0,s.uf + " " + p);
        const body = await loc("body").textContent();
        const sub = await loc("subject").textContent();
        if (expected && !direct.length) {
          assert(body.includes(templates[p].orientation));
          assert(!/número do processo|nome da pessoa assistida/.test(body));
          assert(await loc("recipient-warning").isVisible());
        } else assert.equal(body,templates[p].body);
        for(const href of await links()) {
          const target = new URL(href);
          const to = target.protocol === "mailto:" ? decodeURIComponent(target.pathname) : target.searchParams.get("to") || "";
          assert.equal(to,expected);
          assert.equal(target.searchParams.get("body").replace(/\r\n/g,"\n"),body);
          assert.equal(target.searchParams.get("su") || target.searchParams.get("subject"),sub);
        }
        assert.deepEqual(await loc("body").locator("mark").allTextContents(),body.match(/\[[^\]]+\]/g));
      }
    }
    console.log("PASS: 27 UFs × 6 finalidades, fontes, seleção manual e regra de recomendação.");
    await loc("dest").selectOption("PE");
    await setPurpose("processo");
    for (const c of states.find(s=>s.uf==="PE").contacts) await loc("contacts").getByRole("checkbox",{name:new RegExp(c.email)}).check();
    const mails = states.find(s=>s.uf==="PE").contacts.map(c=>c.email);
    for (const href of await links()) {
      assert(mails.every(email => decodeURIComponent(href).includes(email)));
      assert(new URL(href).searchParams.get("body").includes("Prezadas"));
    }
    assert.equal(await page.locator("#contacts :checked").count(),2);
    assert.equal(await page.locator('#gerador input:not([type=radio]):not([type=checkbox]), #gerador textarea:not([readonly]), #gerador [contenteditable=true]').count(),0);
    const body = templates.processo.body;
    assert(body.includes("[número do processo]"));
    for (const href of await links()) {
      const query = new URL(href).searchParams;
      assert.equal(query.get("body").replace(/\r\n/g,"\n"),body);
      assert.equal(query.get("subject") || query.get("su"), templates.processo.subject);
    }
    await page.locator("nav a[href='#diretorio']").click();
    for (const s of states) {
      const row = page.locator(".dir-row").filter({has:page.locator(".uf",{hasText:s.uf})});
      await row.locator("summary").click();
      for (const c of s.contacts) {
        const card = row.locator(".catalog-entry").filter({has:page.getByText(c.email,{exact:true})});
        assert(await card.isVisible(),s.uf + " " + c.title);
        assert.equal(await card.locator("a").getAttribute("href"),c.source);
        assert((await card.innerText()).includes(c.note));
      }
      for (const email of s.integrated.emails) assert(await row.getByText(email,{exact:true}).isVisible());
      assert(await row.locator('a[href="' + (s.integrated.source || publicDirectory) + '"]').count());
      await row.locator("summary").click();
    }
    await loc("search").fill("cesp@");
    assert.equal(await page.locator(".dir-row").count(),1);
    assert(await page.getByText("cesp@defensoria.mg.def.br",{exact:true}).isVisible());
    await loc("search").fill("sao paulo");
    assert.equal(await page.locator(".dir-row").count(),1);
    await page.locator("nav a[href='#sobre']").click();
    await page.goBack();
    assert.equal(await loc("search").inputValue(),"sao paulo");
    await page.locator("#diretorio a.back").click();
    assert.equal(await loc("body").textContent(),body);
    assert.equal(await page.locator("#contacts :checked").count(),2);
    assert.equal(await loc("subject").textContent(),templates.processo.subject);
    await setPurpose("execucao");
    assert.equal(await page.locator("#contacts :checked").count(),1);
    await checks.first().uncheck();
    assert.equal(new URL(await loc("open-mail").getAttribute("href")).pathname,"");
    await setPurpose("processo");
    assert.equal(await loc("body").textContent(),body);
    await loc("copy-body").click();
    await loc("feedback").filter({hasText:"Copiado"}).waitFor();
    // Paste through the browser. The app's headers prohibit programmatic clipboard reads.
    const pasteTarget = await ctx.newPage();
    await pasteTarget.setContent('<textarea aria-label="Verificação da cópia"></textarea>');
    const receipt = pasteTarget.getByRole("textbox");
    await receipt.focus();
    await receipt.press("ControlOrMeta+V");
    assert.equal(await receipt.inputValue(),body);
    await pasteTarget.close();
    await page.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("Cópia negada")}}}));
    await loc("copy-all").click();
    assert((await loc("manual").inputValue()).includes(body));
    await loc("reset").click();
    for (const id of ["dest","manual","search"]) assert.equal(await loc(id).inputValue(),"");
    assert(!(await checks.count()));
    assert.deepEqual(await links(),[null,null,null]);
    assert(!await page.evaluate(()=>document.cookie || localStorage.length || sessionStorage.length));
    assert.equal((await ctx.cookies()).length,0);
    console.log("PASS: multisseleção, modelos em branco, atalhos com texto fixo, navegação, clipboard real, cópia manual e limpeza.");
    for (const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:width<600 ? 844 : 1000});
      await loc("dest").selectOption("PE");
      for (const section of ["diretorio","sobre","gerador"]) {
        await page.locator('nav a[href="#' + section + '"]').click();
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width + " " + section);
      }
      if (process.env.PONTE_SCREENSHOTS) {
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:path.join(process.env.PONTE_SCREENSHOTS, "ponte-" + width + ".png")});
      }
    }
    await loc("dest").selectOption("PE");
    await setPurpose("execucao");
    const special = loc("contacts").getByRole("checkbox",{name:/peticionamento integrado/i});
    await special.check();
    const indirectBody = await loc("body").textContent();
    assert(indirectBody.includes("orientação"));
    assert.equal(await loc("contacts").locator("input:checked").count(),2);
    assert((await loc("recipient-warning").textContent()).includes("mesma mensagem"));
    await loc("copy-body").click();
    assert.equal(await loc("manual").inputValue(),indirectBody);
    for (const href of await links()) {
      assert.equal(new URL(href).searchParams.get("body").replace(/\r\n/g,"\n"),indirectBody);
      assert(decodeURIComponent(href).includes("peticionamentointegradodppe@"));
    }
    await special.uncheck();
    assert.equal(await loc("body").textContent(),templates.execucao.body);
    await loc("dest").selectOption("AM");
    assert.equal(await loc("contacts").locator("input:checked").count(),1);
    assert.equal(await loc("recipient").textContent(),"faleconosco@defensoria.am.def.br");
    assert(await loc("guidance").locator('a[href="https://defensoria.am.def.br/"]').count());
    await loc("dest").selectOption("RO");
    assert.equal(await loc("contacts").locator("input:checked").count(),0);
    await page.reload();
    assert.equal(await loc("dest").inputValue(),"");
    assert.equal(await loc("copy-body").isDisabled(),true);
    await page.locator("nav a[href='#sobre']").click();
    const correctionsLink = loc("contact-feedback").getByRole("link", {name:"ponte@farolexecucaopenal.com.br", exact:true});
    await correctionsLink.waitFor({state:"visible"});
    const correctionsUrl = new URL(await correctionsLink.getAttribute("href"));
    assert.equal(correctionsUrl.protocol, "mailto:");
    assert.equal(correctionsUrl.pathname, "ponte@farolexecucaopenal.com.br");
    assert.equal(correctionsUrl.searchParams.get("subject"), "Correção do diretório da Ponte");
    assert.equal(correctionsUrl.searchParams.get("body"), "UF e órgão:\nFonte pública da correção:\n\nSomente informações do diretório.");
    await page.locator("#sobre a.back").click();
    assert.equal(await page.locator("form").count(),0);
    assert.deepEqual(outbound,[]);
    assert.deepEqual(errors,[]);
    await loc("dest").selectOption("SP");
    assert.equal(await loc("purpose").inputValue(),"copia");
    assert.equal(await checks.count(),3);
    assert.equal(await loc("recipient").textContent(),"assessoria_criminal@defensoria.sp.def.br");
    const request = (await loc("body").textContent());
    assert(!/nome da pessoa|número do processo/i.test(request));
    for (const href of await links()) assert.equal(new URL(href).searchParams.get("body").replace(/\r\n/g,"\n"),request);
    const types = await loc("body").evaluate(el => {
      const range = document.createRange(); range.selectNodeContents(el);
      const selection = getSelection(); selection.removeAllRanges(); selection.addRange(range);
      const clipboardData = new DataTransfer();
      el.dispatchEvent(new ClipboardEvent("copy",{clipboardData,bubbles:true,cancelable:true}));
      selection.removeAllRanges();
      return [Array.from(clipboardData.types),clipboardData.getData("text/plain")];
    });
    assert.deepEqual(types,[["text/plain"],request]);
    console.log("PASS: 320, 390, 768 e 1440 px, recarga, CSP, zero requisições externas durante o fluxo.");
    const mobile = await browser.newContext({...devices["Pixel 5"],serviceWorkers:"block"});
    await mobile.route("**/*", route => {
      assert.equal(route.request().url(),url);
      return route.fulfill({status:200, contentType:"text/html; charset=utf-8", headers, body:html});
    });
    const touch = await mobile.newPage();
    await touch.goto(url);
    await touch.locator("nav a[href='#diretorio']").tap();
    await touch.locator("#search").fill("cesp@");
    assert(await touch.locator("#rows details[open]").isVisible());
    assert(await touch.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await touch.locator("#diretorio a.back").tap();
    await touch.locator("#dest").selectOption("ES");
    await touch.locator("#purpose").selectOption("execucao");
    assert((await touch.locator("#recipient").innerText()).includes("coordenacaoep@"));
    await touch.locator("#jump-draft").tap();
    assert(await touch.locator("#draft-title").evaluate(el => document.activeElement === el));
    await touch.locator("nav a[href='#sobre']").tap();
    await touch.locator("#sobre a.back").tap();
    assert.equal(await touch.locator("#body").textContent(), templates.execucao.body);
    assert((await touch.locator("#recipient").innerText()).includes("coordenacaoep@"));
    assert(await touch.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(new URL(touch.url()).hash,"#gerador");
    console.log("PASS: emulação de celular com toque, atalho para a minuta e retorno preservando a seleção.");
  } finally { await browser.close(); }
}
main().catch(e=>{ console.error(e); process.exitCode=1; });
